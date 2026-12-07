import { getContext, setContext } from 'svelte';
import {
    type Ticket,
    type TicketStatus,
    type TicketPriority,
    type TicketType,
    TICKET_STATUS_ORDER,
    TICKET_STATUS_CONFIG,
    TICKET_PRIORITY_CONFIG,
    TICKET_TYPE_CONFIG,
    TICKET_TYPE_OPTIONS,
} from "$lib/components/app/types";
import { getTicketSort } from "$lib/hooks/ticket-sort.svelte";
import {
    Pending,
    TaskComplete,
    InProgress as InProgressIcon,
    CheckmarkFilled,
    ArrowUp,
    ArrowRight,
    ArrowDown,
    StarFilled,
    Debug,
    SettingsAdjust,
    ChartLineSmooth,
    Lightning,
    Explore,
    Bookmark,
    Checkbox,
    List,
    Warning,
    ColorPalette,
    Document,
} from "carbon-icons-svelte";
import * as m from "$lib/paraglide/messages.js";
import { formatDate } from "$lib/utils/date-format";

export const statusIconMap: Record<TicketStatus, any> = {
    backlog: Pending,
    todo: TaskComplete,
    in_progress: InProgressIcon,
    done: CheckmarkFilled,
};

export const typeIconMap: Record<TicketType, any> = {
    feature: StarFilled,
    bug: Debug,
    chore: SettingsAdjust,
    improvement: ChartLineSmooth,
    epic: Lightning,
    spike: Explore,
    story: Bookmark,
    task: Checkbox,
    subtask: List,
    incident: Warning,
    design: ColorPalette,
    documentation: Document,
};

export const priorityIconMap: Record<TicketPriority, any> = {
    p1: ArrowUp,
    p2: ArrowRight,
    p3: ArrowDown,
};

export const statusAccentMap: Record<TicketStatus, string> = {
    backlog: "#e5399e",
    todo: "var(--cds-support-04)",
    in_progress: "var(--cds-interactive-01)",
    done: "var(--cds-support-02)",
};

// Fallback colors for built-in ticket types that are not present in the
// workspace `ticket_types` table (e.g. epic, spike, story …).
const builtinTypeColorMap: Record<string, string> = {
    bug: "#fa4d56",
    feature: "#198038",
    chore: "#525252",
    task: "#00539a",
    improvement: "#8a3ffc",
};

export interface TicketTypeOption {
    id: string;
    name: string;
    color: string;
    icon: string | null;
}

export interface TypeTicketGroup {
    type: string;
    label: string;
    icon: any;
    color: string;
    /** All filtered tickets of this type, in the current sort order. */
    tickets: Ticket[];
    /** Same tickets split by status (used for column counts). */
    ticketsByStatus: Record<TicketStatus, Ticket[]>;
    total: number;
}

export class TableState {
    #ticketsHook: any;
    #sortHook = getTicketSort();
    #getSearchQuery: () => string;
    #getTicketTypes: () => TicketTypeOption[];

    constructor(
        ticketsHook: any,
        getSearchQuery: () => string = () => "",
        getTicketTypes: () => TicketTypeOption[] = () => [],
    ) {
        this.#ticketsHook = ticketsHook;
        this.#getSearchQuery = getSearchQuery;
        this.#getTicketTypes = getTicketTypes;
    }

    get filteredTickets(): Ticket[] {
        const q = this.#getSearchQuery();
        const tickets = q.trim()
            ? this.#ticketsHook.tickets.filter(
                (t: Ticket) =>
                    t.title.toLowerCase().includes(q.toLowerCase()) ||
                    t.description?.toLowerCase().includes(q.toLowerCase()) ||
                    t.labels?.some((tag: string) =>
                        tag.toLowerCase().includes(q.toLowerCase()),
                    ),
            )
            : this.#ticketsHook.tickets;

        return this.#sortHook.sortTickets(tickets);
    }

    get groupedTickets() {
        return TICKET_STATUS_ORDER.map((status) => ({
            status,
            label: TICKET_STATUS_CONFIG[status].label,
            icon: statusIconMap[status],
            accentColor: statusAccentMap[status],
            tickets: this.filteredTickets.filter((t: Ticket) => t.status === status),
        }));
    }

    /**
     * Group tickets by ticket type. Within each type, tickets are split into
     * the four status columns (backlog / todo / in_progress / done) so the
     * table can render statuses as columns instead of sections.
     *
     * Only types that actually have tickets on the current board are shown;
     * order follows the workspace type list, then built-in type order.
     */
    get groupedByType(): TypeTicketGroup[] {
        const allTickets: Ticket[] = this.#ticketsHook.tickets ?? [];
        const filtered = this.filteredTickets;
        const typeOptions = this.#getTicketTypes() ?? [];

        const orderedIds: string[] = [];
        const pushId = (id: string) => {
            if (id && !orderedIds.includes(id)) orderedIds.push(id);
        };

        for (const option of typeOptions) pushId(option.id);
        for (const builtin of TICKET_TYPE_OPTIONS) pushId(builtin);
        for (const ticket of allTickets) pushId(ticket.ticket_type);

        const presentOnBoard = new Set<string>(
            allTickets.map((t) => t.ticket_type),
        );

        return orderedIds
            .filter((id) => presentOnBoard.has(id))
            .map((id) => {
                const option = typeOptions.find((t) => t.id === id);
                const builtinConfig = (
                    TICKET_TYPE_CONFIG as Record<string, { label: string } | undefined>
                )[id];

                const tickets = filtered.filter(
                    (t: Ticket) => t.ticket_type === id,
                );

                const ticketsByStatus = TICKET_STATUS_ORDER.reduce(
                    (acc, status) => {
                        acc[status] = tickets.filter(
                            (t: Ticket) => t.status === status,
                        );
                        return acc;
                    },
                    {} as Record<TicketStatus, Ticket[]>,
                );

                return {
                    type: id,
                    label: option?.name ?? builtinConfig?.label ?? id,
                    icon:
                        (option?.icon &&
                            typeIconMap[option.icon as TicketType]) ||
                        typeIconMap[id as TicketType] ||
                        Bookmark,
                    color:
                        option?.color ??
                        builtinTypeColorMap[id] ??
                        "var(--cds-text-02)",
                    tickets,
                    ticketsByStatus,
                    total: tickets.length,
                };
            });
    }

    get totalCount() {
        return this.filteredTickets.length;
    }

    customSort(a: any, b: any, { key }: { key: string }) {
        switch (key) {
            case "priority":
                return String(a).localeCompare(String(b));
            case "type":
                return String(a).localeCompare(String(b));
            case "dueDate":
            case "created":
                if (!a) return 1;
                if (!b) return -1;
                return new Date(a).getTime() - new Date(b).getTime();
            default:
                return String(a).localeCompare(String(b));
        }
    }

    formatRelativeDate(dateStr: string | null): string {
        if (!dateStr) return "—";
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return m.table_today();
        if (diffDays === 1) return m.table_yesterday();
        if (diffDays < 7) return m.table_days_ago({ count: diffDays });
        if (diffDays < 30) return m.table_weeks_ago({ count: Math.floor(diffDays / 7) });
        return formatDate(date, {
            month: "short",
            day: "numeric",
        });
    }

    formatDueDate(dateStr: string | null, isDone: boolean = false): {
        text: string;
        overdue: boolean;
    } {
        if (!dateStr) return { text: "—", overdue: false };
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0)
            return {
                text: m.gantt_days_overdue({ count: Math.abs(diffDays) }),
                overdue: !isDone,
            };
        if (diffDays === 0) return { text: m.table_due_today(), overdue: false };
        if (diffDays === 1) return { text: m.table_tomorrow(), overdue: false };
        if (diffDays < 7) return { text: m.table_in_days({ count: diffDays }), overdue: false };
        return {
            text: formatDate(date, {
                month: "short",
                day: "numeric",
            }),
            overdue: false,
        };
    }

    async deleteTicket(ticketId: string) {
        await this.#ticketsHook.remove(ticketId);
    }
}

const TABLE_KEY = Symbol('table');

export function setTableState(state: TableState) {
    setContext(TABLE_KEY, state);
}

export function getTableState(): TableState {
    return getContext<TableState>(TABLE_KEY);
}
