import type Database from "@tauri-apps/plugin-sql";

export type DayPeriod = "morning" | "afternoon" | "evening";

export interface DayPlan {
    plan_date: string;
    ticket_id: string;
    period: DayPeriod;
    position: number;
    created_at: string;
    updated_at: string;
}

export async function listByDate(
    db: Database,
    planDate: string,
): Promise<DayPlan[]> {
    return db.select<DayPlan[]>(
        `SELECT * FROM day_plans WHERE plan_date = ? ORDER BY position ASC`,
        [planDate],
    );
}

/**
 * Assign a ticket to a period on a date (or move it to another period).
 * New entries are appended to the end of the target period.
 */
export async function upsert(
    db: Database,
    planDate: string,
    ticketId: string,
    period: DayPeriod,
): Promise<void> {
    const now = new Date().toISOString();

    const rows = await db.select<{ maxPos: number | null }[]>(
        `SELECT MAX(position) as maxPos FROM day_plans
         WHERE plan_date = ? AND period = ?`,
        [planDate, period],
    );
    const position = (rows[0]?.maxPos ?? 0) + 1000;

    await db.execute(
        `INSERT INTO day_plans (
            plan_date, ticket_id, period, position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(plan_date, ticket_id) DO UPDATE SET
            period = excluded.period,
            position = excluded.position,
            updated_at = excluded.updated_at`,
        [planDate, ticketId, period, position, now, now],
    );
}

export async function remove(
    db: Database,
    planDate: string,
    ticketId: string,
): Promise<void> {
    await db.execute(
        `DELETE FROM day_plans WHERE plan_date = ? AND ticket_id = ?`,
        [planDate, ticketId],
    );
}

/** Drop plans whose ticket no longer exists (e.g. after an import/merge). */
export async function removeOrphans(db: Database): Promise<void> {
    await db.execute(
        `DELETE FROM day_plans
         WHERE ticket_id NOT IN (SELECT id FROM tickets)`,
    );
}
