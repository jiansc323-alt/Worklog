<script lang="ts">
    import { InlineNotification, Loading } from "carbon-components-svelte";
    import { Moon, Sun, Sunrise, Task } from "carbon-icons-svelte";
    import { getTickets } from "$lib/hooks/tickets.svelte";
    import { getWorkspaceShellContext } from "$lib/hooks/workspace-shell-context";
    import {
        getDb,
        DayPlanRepo,
        type DayPlan,
        type DayPeriod,
    } from "$lib/db";
    import type { Ticket, TicketStatus } from "$lib/components/app/types";
    import { formatDate } from "$lib/utils/date-format";
    import MyDayTicketCard from "./my-day-ticket-card.svelte";
    import * as m from "$lib/paraglide/messages.js";

    const shell = getWorkspaceShellContext();
    const ticketsHook = getTickets(() => shell.workspace.path);

    let plans = $state<DayPlan[]>([]);
    let loading = $state(true);
    let error = $state<string | null>(null);
    let saving = $state<Record<string, boolean>>({});

    const today = new Date();
    const todayKey = formatLocalDate(today);
    const todayLabel = $derived(
        formatDate(today, {
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long",
        }),
    );

    const periods = $derived([
        {
            id: "morning" as DayPeriod,
            label: m.my_day_morning(),
            icon: Sunrise,
            accent: "#f1c21b",
        },
        {
            id: "afternoon" as DayPeriod,
            label: m.my_day_afternoon(),
            icon: Sun,
            accent: "#ff832b",
        },
        {
            id: "evening" as DayPeriod,
            label: m.my_day_evening(),
            icon: Moon,
            accent: "#8a3ffc",
        },
    ]);

    // ── Data ────────────────────────────────────────────────────────────────
    const ticketsById = $derived(
        new Map(ticketsHook.tickets.map((ticket) => [ticket.id, ticket])),
    );

    const dueToday = $derived(
        ticketsHook.tickets.filter(
            (ticket) => localDateKey(ticket.due_date) === todayKey,
        ),
    );

    const plannedIds = $derived(
        new Set(plans.map((plan) => plan.ticket_id)),
    );

    const unplanned = $derived(
        dueToday.filter((ticket) => !plannedIds.has(ticket.id)),
    );

    const plannedByPeriod = $derived.by(() => {
        const groups: Record<DayPeriod, Ticket[]> = {
            morning: [],
            afternoon: [],
            evening: [],
        };
        for (const plan of plans) {
            const ticket = ticketsById.get(plan.ticket_id);
            if (ticket) groups[plan.period].push(ticket);
        }
        return groups;
    });

    const plannedCount = $derived(
        plans.filter((plan) => ticketsById.has(plan.ticket_id)).length,
    );

    // ── Load ────────────────────────────────────────────────────────────────
    async function loadPlans() {
        const path = shell.workspace.path;
        if (!path) return;
        const db = await getDb(path);
        await DayPlanRepo.removeOrphans(db);
        plans = await DayPlanRepo.listByDate(db, todayKey);
    }

    $effect(() => {
        let cancelled = false;

        void (async () => {
            try {
                loading = true;
                error = null;
                await ticketsHook.load();
                if (!cancelled) await loadPlans();
            } catch (e) {
                if (!cancelled) error = String(e);
            } finally {
                if (!cancelled) loading = false;
            }
        })();

        return () => {
            cancelled = true;
        };
    });

    // ── Actions ─────────────────────────────────────────────────────────────
    async function assign(ticketId: string, period: DayPeriod) {
        const path = shell.workspace.path;
        if (!path || saving[ticketId]) return;

        saving[ticketId] = true;
        try {
            const db = await getDb(path);
            await DayPlanRepo.upsert(db, todayKey, ticketId, period);
            plans = await DayPlanRepo.listByDate(db, todayKey);
        } catch (e) {
            error = String(e);
        } finally {
            saving[ticketId] = false;
        }
    }

    async function unassign(ticketId: string) {
        const path = shell.workspace.path;
        if (!path || saving[ticketId]) return;

        saving[ticketId] = true;
        try {
            const db = await getDb(path);
            await DayPlanRepo.remove(db, todayKey, ticketId);
            plans = await DayPlanRepo.listByDate(db, todayKey);
        } catch (e) {
            error = String(e);
        } finally {
            saving[ticketId] = false;
        }
    }

    async function changeStatus(ticketId: string, status: TicketStatus) {
        if (saving[ticketId]) return;

        saving[ticketId] = true;
        try {
            await ticketsHook.update(ticketId, { status });
        } catch (e) {
            error = String(e);
        } finally {
            saving[ticketId] = false;
        }
    }

    function boardNameFor(boardId: string): string {
        return (
            shell.boardsApi.boards.find((board) => board.id === boardId)
                ?.name ?? ""
        );
    }

    // ── Date helpers ────────────────────────────────────────────────────────
    function pad2(value: number): string {
        return String(value).padStart(2, "0");
    }

    function formatLocalDate(date: Date): string {
        return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    }

    /** Accepts "YYYY-MM-DD" or a full ISO timestamp. */
    function localDateKey(value: string | null | undefined): string | null {
        if (!value) return null;
        const dateOnly = /^(\d{4}-\d{2}-\d{2})/.exec(value);
        if (dateOnly) return dateOnly[1];
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) return null;
        return formatLocalDate(parsed);
    }
</script>

<div class="my-day-shell">
    <header class="my-day-header">
        <div class="my-day-heading">
            <h1>{m.sidebar_my_day()}</h1>
            <p class="my-day-date">{todayLabel}</p>
        </div>
        <span class="my-day-summary">
            {m.my_day_summary({
                due: dueToday.length,
                planned: plannedCount,
            })}
        </span>
    </header>

    {#if error}
        <div class="my-day-notice">
            <InlineNotification
                kind="error"
                title={m.board_load_error()}
                subtitle={error}
                hideCloseButton
            />
        </div>
    {/if}

    {#if loading}
        <div class="my-day-loading">
            <Loading withOverlay={false} description={m.my_day_loading()} />
        </div>
    {:else}
        {#if dueToday.length === 0 && plannedCount === 0}
            <div class="my-day-notice">
                <InlineNotification
                    kind="info"
                    title={m.my_day_no_due()}
                    hideCloseButton
                />
            </div>
        {/if}

        <div class="my-day-columns">
            <!-- Unscheduled: tickets due today that have no period yet -->
            <section
                class="day-column day-column--unscheduled"
                style="--col-accent: var(--cds-text-02)"
            >
                <header class="day-column-header">
                    <span class="column-accent"></span>
                    <Task size={14} />
                    <span class="column-title">{m.my_day_unscheduled()}</span>
                    <span class="column-count">{unplanned.length}</span>
                </header>
                <div class="day-column-body">
                    {#each unplanned as ticket (ticket.id)}
                        <MyDayTicketCard
                            {ticket}
                            boardName={boardNameFor(ticket.board_id)}
                            currentPeriod={null}
                            saving={!!saving[ticket.id]}
                            onAssign={assign}
                            onUnassign={unassign}
                            onStatusChange={changeStatus}
                        />
                    {:else}
                        <p class="column-empty">{m.my_day_empty()}</p>
                    {/each}
                </div>
            </section>

            {#each periods as period (period.id)}
                <section
                    class="day-column"
                    style="--col-accent: {period.accent}"
                >
                    <header class="day-column-header">
                        <span class="column-accent"></span>
                        <period.icon size={14} />
                        <span class="column-title">{period.label}</span>
                        <span class="column-count"
                            >{plannedByPeriod[period.id].length}</span
                        >
                    </header>
                    <div class="day-column-body">
                        {#each plannedByPeriod[period.id] as ticket (ticket.id)}
                            <MyDayTicketCard
                                {ticket}
                                boardName={boardNameFor(ticket.board_id)}
                                currentPeriod={period.id}
                                saving={!!saving[ticket.id]}
                                onAssign={assign}
                                onUnassign={unassign}
                                onStatusChange={changeStatus}
                            />
                        {:else}
                            <p class="column-empty">{m.my_day_empty()}</p>
                        {/each}
                    </div>
                </section>
            {/each}
        </div>
    {/if}
</div>

<style>
    .my-day-shell {
        height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 1rem;
        box-sizing: border-box;
        overflow: hidden;
        background: var(--cds-ui-background);
    }

    .my-day-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        flex-shrink: 0;
    }

    .my-day-heading h1 {
        margin: 0;
        font-size: 1.75rem;
        font-weight: 400;
        color: var(--cds-text-01);
    }

    .my-day-date {
        margin: 0.125rem 0 0;
        font-size: 0.8125rem;
        color: var(--cds-text-02);
    }

    .my-day-summary {
        padding: 0.25rem 0.625rem;
        font-size: 0.75rem;
        color: var(--cds-text-02);
        background: var(--cds-ui-01);
        border: 1px solid var(--cds-ui-03);
        border-radius: 12px;
        white-space: nowrap;
    }

    .my-day-notice {
        flex-shrink: 0;
    }

    .my-day-loading {
        flex: 1;
        display: grid;
        place-items: center;
    }

    .my-day-columns {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: repeat(4, minmax(15rem, 1fr));
        gap: 0.75rem;
        overflow-x: auto;
        overflow-y: hidden;
        padding-bottom: 0.25rem;
    }

    .day-column {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        background: var(--cds-ui-01);
        border: 1px solid var(--cds-ui-03);
        border-radius: 8px;
        overflow: hidden;
    }

    .day-column--unscheduled {
        background: var(--cds-ui-background);
        border-style: dashed;
    }

    .day-column-header {
        display: flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.625rem 0.75rem;
        background: var(--cds-ui-02);
        border-bottom: 1px solid var(--cds-ui-03);
        flex-shrink: 0;
    }

    .column-accent {
        width: 3px;
        height: 14px;
        border-radius: 2px;
        background: var(--col-accent, var(--cds-text-02));
        flex-shrink: 0;
    }

    .day-column-header :global(svg) {
        flex-shrink: 0;
        color: var(--col-accent, var(--cds-text-02));
    }

    .column-title {
        font-size: 0.75rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--cds-text-01);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .column-count {
        margin-left: auto;
        padding: 0 0.375rem;
        font-size: 0.6875rem;
        font-weight: 600;
        line-height: 1.25rem;
        color: var(--cds-text-02);
        background: var(--cds-ui-03);
        border-radius: 8px;
        min-width: 1.25rem;
        text-align: center;
        flex-shrink: 0;
    }

    .day-column-body {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.5rem;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: rgba(136, 136, 136, 0.4) transparent;
    }

    .column-empty {
        margin: 0;
        padding: 0.75rem 0.25rem;
        font-size: 0.75rem;
        font-style: italic;
        text-align: center;
        color: var(--cds-text-placeholder);
    }
</style>
