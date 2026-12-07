<script lang="ts">
    import { InlineNotification } from "carbon-components-svelte";
    import { getTickets } from "$lib/hooks/tickets.svelte";
    import { getWorkspaceShellContext } from "$lib/hooks/workspace-shell-context";
    import type { Ticket } from "$lib/components/app/types";

    // Extracted Components
    import { TableState, setTableState } from "./table-state.svelte";
    import TableGroup from "./table-group.svelte";
    import TableTypeGroup from "./table-type-group.svelte";

    // Modals
    import TicketAddEditModal from "../kanban/ticket-add-edit-modal.svelte";
    import TicketDeleteConfirm from "../kanban/ticket-delete-confirm.svelte";
    import * as m from "$lib/paraglide/messages.js";

    let { searchQuery = "" }: { searchQuery?: string } = $props();

    const shell = getWorkspaceShellContext();
    const getWorkspacePath = () => shell.workspace.path;
    const getBoardId = () => shell.boardsApi.active?.id ?? null;

    const ticketsHook = getTickets(getWorkspacePath, getBoardId);

    // Initialize State Context — pass searchQuery getter so parent drives filtering
    // and the workspace ticket-type list so grouping can include custom types.
    const tableState = new TableState(
        ticketsHook,
        () => searchQuery,
        () => shell.ticketTypesApi.types,
    );
    setTableState(tableState);

    // ── Table layout ──────────────────────────────────────────────────────────
    // "status": sections are statuses, type is a column (original layout)
    // "type":   sections are ticket types, statuses are the columns (new layout)
    type GroupBy = "status" | "type";
    const GROUP_BY_STORAGE_KEY = "worklog:table_group_by";

    function readStoredGroupBy(): GroupBy {
        if (typeof localStorage === "undefined") return "type";
        return localStorage.getItem(GROUP_BY_STORAGE_KEY) === "status"
            ? "status"
            : "type";
    }

    let groupBy = $state<GroupBy>(readStoredGroupBy());

    $effect(() => {
        localStorage.setItem(GROUP_BY_STORAGE_KEY, groupBy);
    });

    const typeGroups = $derived(tableState.groupedByType);

    // Actions
    let editModalOpen = $state(false);
    let editTicket = $state<Ticket | null>(null);
    let deleteModalOpen = $state(false);
    let deleteTarget = $state<Ticket | null>(null);

    function handleEdit(ticketId: string) {
        const t = tableState.filteredTickets.find(
            (t: Ticket) => t.id === ticketId,
        );
        if (t) {
            editTicket = t;
            editModalOpen = true;
        }
    }

    function handleDelete(ticketId: string) {
        const t = tableState.filteredTickets.find(
            (t: Ticket) => t.id === ticketId,
        );
        if (t) {
            deleteTarget = t;
            deleteModalOpen = true;
        }
    }

    async function submitTicket(data: any) {
        const boardId = getBoardId();
        if (!boardId) return;
        if (data.id) {
            await ticketsHook.update(data.id, {
                title: data.title,
                description: data.description,
                priority: data.priority,
                ticket_type: data.ticketType,
                start_date: data.startDate || null,
                due_date: data.dueDate || null,
                labels: data.tags,
            });
        } else {
            await ticketsHook.create({
                board_id: boardId,
                title: data.title,
                description: data.description,
                status: data.status,
                priority: data.priority,
                ticket_type: data.ticketType,
                start_date: data.startDate || null,
                due_date: data.dueDate || null,
                labels: data.tags,
            });
        }
    }

    async function confirmDelete() {
        if (deleteTarget) {
            await tableState.deleteTicket(deleteTarget.id);
            deleteTarget = null;
        }
    }
</script>

<div class="table-view-shell">
    <!-- Layout switcher: group by status (type column) or by type (status columns) -->
    <div class="table-view-bar">
        <div
            class="group-by-control"
            role="group"
            aria-label={m.table_group_by()}
        >
            <span class="group-by-label">{m.table_group_by()}</span>
            <div class="group-by-segmented">
                <button
                    class="segment"
                    class:segment--active={groupBy === "status"}
                    aria-pressed={groupBy === "status"}
                    onclick={() => (groupBy = "status")}
                >
                    {m.table_group_by_status()}
                </button>
                <button
                    class="segment"
                    class:segment--active={groupBy === "type"}
                    aria-pressed={groupBy === "type"}
                    onclick={() => (groupBy = "type")}
                >
                    {m.table_group_by_type()}
                </button>
            </div>
        </div>
    </div>

    <!-- Empty State -->
    {#if tableState.totalCount === 0 && searchQuery.trim()}
        <div class="table-empty-state">
            <InlineNotification
                kind="info"
                title={m.kanban_no_results_title()}
                subtitle={m.kanban_no_results_subtitle({ query: searchQuery })}
                hideCloseButton
            />
        </div>
    {/if}

    <!-- Grouped Table Content -->
    <div class="table-content">
        {#if groupBy === "status"}
            {#each tableState.groupedTickets as group}
                <TableGroup {group} onEdit={handleEdit} onDelete={handleDelete} />
            {/each}
        {:else}
            {#each typeGroups as group (group.type)}
                <TableTypeGroup
                    {group}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                />
            {/each}
            {#if typeGroups.length === 0}
                <div class="table-empty-state">
                    <span class="table-empty-text"
                        >{m.kanban_column_empty()}</span
                    >
                </div>
            {/if}
        {/if}
    </div>
</div>

<!-- Modals -->
<TicketAddEditModal
    bind:open={editModalOpen}
    ticket={editTicket}
    onSubmit={submitTicket}
/>

<TicketDeleteConfirm
    bind:open={deleteModalOpen}
    ticketTitle={deleteTarget?.title ?? ""}
    onConfirm={confirmDelete}
/>

<style>
    .table-view-shell {
        display: flex;
        flex-direction: column;
        height: 100%;
        background: var(--cds-ui-background);
    }

    .table-empty-state {
        padding: 1rem;
    }

    .table-empty-text {
        font-size: 0.8125rem;
        color: var(--cds-text-placeholder);
        font-style: italic;
    }

    /* ── Layout switcher ─────────────────────────────────────────────────── */
    .table-view-bar {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 0.375rem 1rem;
        background: var(--cds-ui-background);
        border-bottom: 1px solid var(--cds-ui-03);
        flex-shrink: 0;
    }

    .group-by-control {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .group-by-label {
        font-size: 0.6875rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cds-text-02);
        white-space: nowrap;
    }

    .group-by-segmented {
        display: flex;
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
        overflow: hidden;
    }

    .segment {
        all: unset;
        box-sizing: border-box;
        cursor: pointer;
        padding: 0.1875rem 0.625rem;
        font-size: 0.75rem;
        line-height: 1.2;
        color: var(--cds-text-02);
        background: var(--cds-ui-01);
        transition:
            color 0.1s ease,
            background 0.1s ease;
        white-space: nowrap;
    }

    .segment:hover {
        color: var(--cds-text-01);
        background: var(--cds-hover-ui);
    }

    .segment:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: -2px;
    }

    .segment--active {
        color: #ffffff;
        background: var(--cds-interactive-01, #0f62fe);
    }

    .segment--active:hover {
        color: #ffffff;
        background: var(--cds-interactive-01, #0f62fe);
    }

    .segment + .segment {
        border-left: 1px solid var(--cds-ui-03);
    }

    .table-content {
        flex: 1;
        overflow-y: auto;
        overflow-x: auto;

        scrollbar-width: thin;
        scrollbar-color: rgba(136, 136, 136, 0.4) transparent;
    }

    .table-content::-webkit-scrollbar {
        width: 10px;
    }
    .table-content::-webkit-scrollbar-track {
        background: transparent;
    }
    .table-content::-webkit-scrollbar-thumb {
        background-color: rgba(136, 136, 136, 0.4);
    }
    .table-content::-webkit-scrollbar-thumb:hover {
        background-color: rgba(136, 136, 136, 0.6);
    }
</style>
