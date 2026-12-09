<script lang="ts">
    import { Tag } from "carbon-components-svelte";
    import {
        Calendar,
        CheckmarkFilled,
        Close,
        InProgress as InProgressIcon,
        Moon,
        Pending,
        Sun,
        Sunrise,
        TaskComplete,
    } from "carbon-icons-svelte";
    import { TICKET_STATUS_ORDER } from "$lib/components/app/types";
    import {
        TICKET_PRIORITY_CONFIG,
        TICKET_STATUS_CONFIG,
        type Ticket,
        type TicketPriority,
        type TicketStatus,
    } from "$lib/components/app/types";
    import type { DayPeriod } from "$lib/db";
    import * as m from "$lib/paraglide/messages.js";

    let {
        ticket,
        boardName,
        currentPeriod,
        saving = false,
        onAssign,
        onUnassign,
        onStatusChange,
    }: {
        ticket: Ticket;
        boardName: string;
        currentPeriod: DayPeriod | null;
        saving?: boolean;
        onAssign: (id: string, period: DayPeriod) => void;
        onUnassign: (id: string) => void;
        onStatusChange: (id: string, status: TicketStatus) => void;
    } = $props();

    let statusMenuOpen = $state(false);

    const statusTagType: Record<
        TicketStatus,
        "magenta" | "teal" | "blue" | "green"
    > = {
        backlog: "magenta",
        todo: "teal",
        in_progress: "blue",
        done: "green",
    };

    const statusIcons: Record<TicketStatus, any> = {
        backlog: Pending,
        todo: TaskComplete,
        in_progress: InProgressIcon,
        done: CheckmarkFilled,
    };

    const statusAccents: Record<TicketStatus, string> = {
        backlog: "#e5399e",
        todo: "var(--cds-support-04)",
        in_progress: "var(--cds-interactive-01)",
        done: "var(--cds-support-02)",
    };

    const statusOptions = $derived(
        TICKET_STATUS_ORDER.map((status) => ({
            id: status,
            label: TICKET_STATUS_CONFIG[status].label,
            icon: statusIcons[status],
            accent: statusAccents[status],
        })),
    );

    const periodOptions = $derived([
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
</script>

<article class="day-card" class:day-card--saving={saving}>
    <div class="day-card-top">
        <span class="day-card-title" title={ticket.title}>{ticket.title}</span>
        {#if boardName}
            <span class="day-card-board">{boardName}</span>
        {/if}
    </div>

    <div class="day-card-meta">
        <Tag
            type={TICKET_PRIORITY_CONFIG[ticket.priority as TicketPriority]
                ?.tagColor || "blue"}
            size="sm"
        >
            {TICKET_PRIORITY_CONFIG[ticket.priority as TicketPriority]?.label ||
                ticket.priority}
        </Tag>
        <button
            class="status-toggle"
            title={m.my_day_change_status()}
            aria-expanded={statusMenuOpen}
            disabled={saving}
            onclick={() => (statusMenuOpen = !statusMenuOpen)}
        >
            <Tag type={statusTagType[ticket.status]} size="sm">
                {TICKET_STATUS_CONFIG[ticket.status].label}
            </Tag>
        </button>
        <span class="day-card-due">
            <Calendar size={12} />
            <span>{m.my_day_due_today()}</span>
        </span>
    </div>

    {#if statusMenuOpen}
        <div
            class="status-menu"
            role="group"
            aria-label={m.my_day_change_status()}
        >
            {#each statusOptions as option (option.id)}
                <button
                    class="status-option"
                    class:status-option--active={ticket.status === option.id}
                    style="--status-accent: {option.accent}"
                    disabled={saving || ticket.status === option.id}
                    title={option.label}
                    onclick={() => {
                        onStatusChange(ticket.id, option.id);
                        statusMenuOpen = false;
                    }}
                >
                    <option.icon size={13} />
                    <span>{option.label}</span>
                </button>
            {/each}
        </div>
    {/if}

    <div class="day-card-actions">
        {#each periodOptions as period (period.id)}
            <button
                class="period-btn"
                class:period-btn--active={currentPeriod === period.id}
                style="--period-accent: {period.accent}"
                title={m.my_day_move_to({ period: period.label })}
                disabled={saving || currentPeriod === period.id}
                onclick={() => onAssign(ticket.id, period.id)}
            >
                <period.icon size={13} />
                <span>{period.label}</span>
            </button>
        {/each}
        {#if currentPeriod}
            <button
                class="remove-btn"
                title={m.my_day_remove()}
                aria-label={m.my_day_remove()}
                disabled={saving}
                onclick={() => onUnassign(ticket.id)}
            >
                <Close size={14} />
            </button>
        {/if}
    </div>
</article>

<style>
    .day-card {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
        padding: 0.625rem 0.75rem;
        background: var(--cds-ui-01);
        border: 1px solid var(--cds-ui-03);
        border-radius: 6px;
        transition:
            border-color 0.12s ease,
            box-shadow 0.12s ease,
            opacity 0.12s ease;
    }

    .day-card:hover {
        border-color: var(--cds-interactive-01, #0f62fe);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    }

    .day-card--saving {
        opacity: 0.6;
        pointer-events: none;
    }

    .day-card-top {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
        min-width: 0;
    }

    .day-card-title {
        font-size: 0.8125rem;
        font-weight: 600;
        line-height: 1.35;
        color: var(--cds-text-01);
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        line-clamp: 2;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        word-break: break-word;
    }

    .day-card-board {
        font-size: 0.6875rem;
        color: var(--cds-text-placeholder);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .day-card-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.25rem;
    }

    .day-card-due {
        display: inline-flex;
        align-items: center;
        gap: 0.1875rem;
        font-size: 0.6875rem;
        color: var(--cds-text-02);
    }

    .day-card-due :global(svg) {
        flex-shrink: 0;
    }

    .status-toggle {
        all: unset;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        border-radius: 3px;
    }

    .status-toggle:hover {
        outline: 1px solid var(--cds-interactive-01, #0f62fe);
        outline-offset: 1px;
    }

    .status-toggle:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }

    .status-menu {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.25rem;
        padding: 0.25rem;
        background: var(--cds-ui-background);
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
    }

    .status-option {
        all: unset;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.1875rem 0.4375rem;
        font-size: 0.6875rem;
        line-height: 1.2;
        color: var(--cds-text-02);
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
        cursor: pointer;
        white-space: nowrap;
        transition:
            color 0.1s ease,
            border-color 0.1s ease,
            background 0.1s ease;
    }

    .status-option:hover {
        color: var(--cds-text-01);
        border-color: var(--status-accent);
        background: color-mix(in srgb, var(--status-accent) 10%, transparent);
    }

    .status-option:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }

    .status-option :global(svg) {
        flex-shrink: 0;
        color: var(--status-accent);
    }

    .status-option--active {
        color: var(--cds-text-01);
        background: color-mix(in srgb, var(--status-accent) 16%, transparent);
        border-color: var(--status-accent);
        cursor: default;
    }

    .day-card-actions {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        flex-wrap: wrap;
        margin-top: 0.125rem;
    }

    .period-btn {
        all: unset;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.1875rem 0.4375rem;
        font-size: 0.6875rem;
        line-height: 1.2;
        color: var(--cds-text-02);
        background: var(--cds-ui-background);
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
        cursor: pointer;
        transition:
            color 0.1s ease,
            border-color 0.1s ease,
            background 0.1s ease;
        white-space: nowrap;
    }

    .period-btn:hover {
        color: var(--cds-text-01);
        border-color: var(--period-accent);
    }

    .period-btn:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }

    .period-btn :global(svg) {
        flex-shrink: 0;
        color: var(--period-accent);
    }

    .period-btn--active {
        color: var(--cds-text-01);
        background: color-mix(in srgb, var(--period-accent) 16%, transparent);
        border-color: var(--period-accent);
        cursor: default;
    }

    .period-btn:disabled {
        opacity: 1;
    }

    .remove-btn {
        all: unset;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.1875rem;
        color: var(--cds-text-02);
        border: 1px solid transparent;
        border-radius: 4px;
        cursor: pointer;
    }

    .remove-btn:hover {
        color: var(--cds-support-01);
        border-color: var(--cds-support-01);
    }

    .remove-btn:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }
</style>
