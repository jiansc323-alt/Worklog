import type Database from '@tauri-apps/plugin-sql';
import type { Ticket, CreateTicketInput, UpdateTicketInput, BriefItem } from '$lib/components/app/types';
import { generateId } from '$lib/utils';

function parseBriefItems(value: any): BriefItem[] {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
}

// SQLite stores labels/comments/briefs as JSON strings — deserialize on read
function deserialize(row: any): Ticket {
    return {
        ...row,
        priority: row.priority ?? 'p2',
        ticket_type: row.ticket_type ?? 'feature',
        due_date: row.due_date ?? null,
        start_date: row.start_date ?? null,
        labels: typeof row.labels === 'string' ? JSON.parse(row.labels) : row.labels,
        comments: typeof row.comments === 'string' ? JSON.parse(row.comments) : row.comments,
        brief_items: parseBriefItems(row.brief_items),
        brief_state: row.brief_state ?? 'none',
        brief_updated_at: row.brief_updated_at ?? null,
    };
}

export async function listTickets(
    db: Database,
    board_id: string,
    options: { limit?: number; offset?: number; status?: string } = {}
): Promise<Ticket[]> {
    let query = `SELECT * FROM tickets WHERE board_id = ?`;
    const params: any[] = [board_id];

    if (options.status) {
        query += ` AND status = ?`;
        params.push(options.status);
    }

    query += ` ORDER BY position ASC, created_at ASC`;

    if (options.limit !== undefined) {
        query += ` LIMIT ?`;
        params.push(options.limit);
    }
    if (options.offset !== undefined) {
        query += ` OFFSET ?`;
        params.push(options.offset);
    }

    const rows = await db.select<any[]>(query, params);
    return rows.map(deserialize);
}

export async function listAllTickets(
    db: Database
): Promise<Ticket[]> {
    const query = `SELECT * FROM tickets ORDER BY created_at ASC`;
    const rows = await db.select<any[]>(query);
    return rows.map(deserialize);
}

export async function countTicketsByStatus(
    db: Database,
    board_id: string,
    status: string
): Promise<number> {
    const rows = await db.select<{ count: number }[]>(
        `SELECT COUNT(*) as count FROM tickets WHERE board_id = ? AND status = ?`,
        [board_id, status]
    );
    return rows[0]?.count ?? 0;
}

export async function getTicketById(db: Database, id: string): Promise<Ticket | null> {
    const rows = await db.select<any[]>(
        `SELECT * FROM tickets WHERE id = ?`, [id]
    );
    return rows[0] ? deserialize(rows[0]) : null;
}

export async function createTicket(db: Database, input: CreateTicketInput): Promise<Ticket> {
    let position = input.position;
    if (position === undefined) {
        const rows = await db.select<{ maxPos: number | null }[]>(
            `SELECT MAX(position) as maxPos FROM tickets WHERE board_id = ? AND status = ?`,
            [input.board_id, input.status ?? 'todo']
        );
        const maxPos = rows[0]?.maxPos ?? 0;
        position = maxPos + 1000;
    }

    const ticket: Ticket = {
        id: generateId('TKT'),
        board_id: input.board_id,
        title: input.title,
        description: input.description ?? '',
        status: input.status ?? 'todo',
        priority: input.priority ?? 'p2',
        ticket_type: input.ticket_type ?? 'feature',
        position,
        due_date: input.due_date ?? null,
        start_date: input.start_date ?? null,
        labels: input.labels ?? [],
        comments: [],
        brief_items: [],
        brief_state: 'none',
        brief_updated_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
    };

    await db.execute(
        `INSERT INTO tickets (id, board_id, title, description, status, priority, ticket_type, position, due_date, start_date, labels, comments, brief_items, brief_state, brief_updated_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            ticket.id, ticket.board_id, ticket.title, ticket.description,
            ticket.status,
            ticket.priority,
            ticket.ticket_type,
            ticket.position,
            ticket.due_date,
            ticket.start_date,
            JSON.stringify(ticket.labels),
            JSON.stringify(ticket.comments),
            JSON.stringify(ticket.brief_items),
            ticket.brief_state,
            ticket.brief_updated_at,
            ticket.created_at, ticket.updated_at
        ]
    );

    return ticket;
}

export async function updateTicket(db: Database, id: string, input: UpdateTicketInput): Promise<Ticket> {
    const existing = await getTicketById(db, id);
    if (!existing) throw new Error(`Ticket ${id} not found`);

    const updated: Ticket = {
        ...existing,
        ...input,
        updated_at: new Date().toISOString(),
    };

    await db.execute(
        `UPDATE tickets
     SET title = ?, description = ?, status = ?, priority = ?, ticket_type = ?, position = ?, due_date = ?, start_date = ?, labels = ?, comments = ?, brief_items = ?, brief_state = ?, brief_updated_at = ?, updated_at = ?
     WHERE id = ?`,
        [
            updated.title, updated.description, updated.status,
            updated.priority,
            updated.ticket_type,
            updated.position,
            updated.due_date,
            updated.start_date,
            JSON.stringify(updated.labels),
            JSON.stringify(updated.comments),
            JSON.stringify(updated.brief_items ?? []),
            updated.brief_state,
            updated.brief_updated_at,
            updated.updated_at, id
        ]
    );

    return updated;
}

export async function deleteTicket(db: Database, id: string): Promise<void> {
    await db.execute(`DELETE FROM tickets WHERE id = ?`, [id]);
}

// ── Aggregation Queries ─────────────────────────────────────────────────────

export interface OverdueByPriority {
    priority: string;
    count: number;
}

/**
 * Count overdue tickets grouped by priority.
 * Overdue = due_date before today and status != 'done'.
 */
export async function getOverdueByPriority(
    db: Database,
): Promise<OverdueByPriority[]> {
    const rows = await db.select<OverdueByPriority[]>(
        `SELECT priority, COUNT(*) as count
         FROM tickets
         WHERE due_date IS NOT NULL
           AND due_date < date('now')
           AND status != 'done'
         GROUP BY priority
         ORDER BY count DESC`,
    );
    return rows;
}

/**
 * Get tickets with upcoming deadlines (due_date >= today), sorted by due_date.
 */
export async function getUpcomingDeadlines(
    db: Database,
    limit: number = 10,
): Promise<Ticket[]> {
    const rows = await db.select<any[]>(
        `SELECT * FROM tickets
         WHERE due_date IS NOT NULL
           AND due_date >= date('now')
         ORDER BY due_date ASC
         LIMIT ?`,
        [limit],
    );
    return rows.map(deserialize);
}

/**
 * Count total overdue tickets.
 */
export async function countOverdueTickets(db: Database): Promise<number> {
    const rows = await db.select<{ count: number }[]>(
        `SELECT COUNT(*) as count
         FROM tickets
         WHERE due_date IS NOT NULL
           AND due_date < date('now')
           AND status != 'done'`,
    );
    return rows[0]?.count ?? 0;
}
