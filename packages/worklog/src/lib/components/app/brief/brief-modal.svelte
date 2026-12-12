<script lang="ts">
    import {
        Button,
        ComposedModal,
        InlineNotification,
        ModalBody,
        ModalFooter,
        ModalHeader,
        TextArea,
    } from "carbon-components-svelte";
    import { Add, TrashCan } from "carbon-icons-svelte";
    import MarkdownViewer from "../common/markdown-viewer.svelte";
    import { getBriefPrompt } from "$lib/hooks/brief-prompt.svelte";
    import { getTickets } from "$lib/hooks/tickets.svelte";
    import { getWorkspaceShellContext } from "$lib/hooks/workspace-shell-context";
    import type { BriefItem } from "$lib/components/app/types";
    import * as m from "$lib/paraglide/messages.js";

    // Optional overrides used by the browser preview page.
    let {
        onSave,
        onSkip,
    }: {
        onSave?: (data: {
            id: string;
            items: BriefItem[];
        }) => Promise<void>;
        onSkip?: (id: string) => Promise<void>;
    } = $props();

    const shell = getWorkspaceShellContext();
    const ticketsHook = getTickets(() => shell.workspace.path);
    const briefApi = getBriefPrompt();
    const prompt = $derived(briefApi.prompt);

    let modalOpen = $state(false);
    let items = $state<BriefItem[]>([
        { known: "", method: "", result: "" },
    ]);
    let saving = $state(false);
    let error = $state<string | null>(null);

    function emptyItem(): BriefItem {
        return { known: "", method: "", result: "" };
    }

    $effect(() => {
        const current = prompt;
        if (current) {
            items = current.items.length
                ? current.items.map((item) => ({
                      known: item.known ?? "",
                      method: item.method ?? "",
                      result: item.result ?? "",
                  }))
                : [emptyItem()];
            error = null;
            saving = false;
            modalOpen = true;
        } else {
            modalOpen = false;
        }
    });

    function handleClose() {
        briefApi.close();
    }

    function addItem() {
        items = [...items, emptyItem()];
    }

    function removeItem(index: number) {
        items = items.filter((_, i) => i !== index);
        if (items.length === 0) items = [emptyItem()];
    }

    function referenceDescription() {
        const current = prompt;
        if (!current?.description) return;
        if (items.length === 0) items = [emptyItem()];
        const first = items[0];
        first.known = first.known.trim()
            ? `${first.known.trimEnd()}\n\n${current.description}`
            : current.description;
    }

    async function save() {
        const current = prompt;
        if (!current || saving) return;

        const cleaned = items
            .map((item) => ({
                known: item.known ?? "",
                method: item.method ?? "",
                result: item.result ?? "",
            }))
            .filter(
                (item) =>
                    item.known.trim() ||
                    item.method.trim() ||
                    item.result.trim(),
            );

        saving = true;
        error = null;
        try {
            if (onSave) {
                await onSave({ id: current.id, items: cleaned });
            } else {
                await ticketsHook.update(current.id, {
                    brief_items: cleaned,
                    brief_state: cleaned.length ? "filled" : "none",
                    brief_updated_at: new Date().toISOString(),
                });
            }
            briefApi.close();
        } catch (e) {
            error = String(e);
        } finally {
            saving = false;
        }
    }

    async function skip() {
        const current = prompt;
        if (!current || saving) return;

        saving = true;
        error = null;
        try {
            if (onSkip) {
                await onSkip(current.id);
            } else {
                await ticketsHook.update(current.id, {
                    brief_state: "skipped",
                    brief_updated_at: new Date().toISOString(),
                });
            }
            briefApi.close();
        } catch (e) {
            error = String(e);
        } finally {
            saving = false;
        }
    }
</script>

<ComposedModal
    bind:open={modalOpen}
    size="lg"
    preventCloseOnClickOutside
    on:close={handleClose}
>
    <ModalHeader
        title={prompt?.mode === "edit" ? m.brief_edit_title() : m.brief_title()}
    />

    <ModalBody hasForm>
        {#if prompt}
            <p class="brief-ticket-title">{prompt.title}</p>

            {#if prompt.description}
                <div class="brief-description">
                    <div class="brief-description-head">
                        <span>{m.brief_description_label()}</span>
                        <Button
                            size="small"
                            kind="ghost"
                            onclick={referenceDescription}
                        >
                            {m.brief_reference_description()}
                        </Button>
                    </div>
                    <div class="brief-description-body">
                        <MarkdownViewer content={prompt.description} />
                    </div>
                </div>
            {/if}

            {#if error}
                <div class="brief-error">
                    <InlineNotification
                        kind="error"
                        title={m.brief_save_failed()}
                        subtitle={error}
                        hideCloseButton
                        lowContrast
                    />
                </div>
            {/if}

            {#each items as item, index}
                <div class="brief-item">
                    <div class="brief-item-head">
                        <span class="brief-item-index">#{index + 1}</span>
                        <button
                            class="brief-item-remove"
                            title={m.brief_remove_item()}
                            aria-label={m.brief_remove_item()}
                            onclick={() => removeItem(index)}
                        >
                            <TrashCan size={14} />
                        </button>
                    </div>

                    <TextArea
                        labelText={m.brief_known_label()}
                        placeholder={m.brief_known_hint()}
                        bind:value={item.known}
                        rows={3}
                    />
                    <TextArea
                        labelText={m.brief_method_label()}
                        placeholder={m.brief_method_hint()}
                        bind:value={item.method}
                        rows={3}
                    />
                    <TextArea
                        labelText={m.brief_result_label()}
                        placeholder={m.brief_result_hint()}
                        bind:value={item.result}
                        rows={3}
                    />
                </div>
            {/each}
        {/if}
    </ModalBody>

    <ModalFooter>
        <Button kind="ghost" size="small" icon={Add} onclick={addItem}>
            {m.brief_add_item()}
        </Button>
        {#if prompt?.mode === "start"}
            <Button kind="ghost" onclick={skip} disabled={saving}>
                {m.brief_skip()}
            </Button>
        {/if}
        <Button kind="secondary" onclick={handleClose} disabled={saving}>
            {m.modal_cancel()}
        </Button>
        <Button kind="primary" onclick={save} disabled={saving}>
            {saving ? m.brief_saving() : m.brief_save()}
        </Button>
    </ModalFooter>
</ComposedModal>

<style>
    .brief-ticket-title {
        margin: 0 0 0.75rem;
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--cds-text-01);
    }

    .brief-description {
        margin-bottom: 0.875rem;
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
        overflow: hidden;
    }

    .brief-description-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.25rem 0.5rem 0.25rem 0.75rem;
        background: var(--cds-ui-02);
        border-bottom: 1px solid var(--cds-ui-03);
        font-size: 0.6875rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cds-text-02);
    }

    .brief-description-body {
        max-height: 9rem;
        overflow-y: auto;
        padding: 0.625rem 0.75rem;
        background: var(--cds-ui-background);
    }

    .brief-error {
        margin-bottom: 0.75rem;
    }

    .brief-item {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.75rem;
        border: 1px solid var(--cds-ui-03);
        border-radius: 4px;
        background: var(--cds-ui-background);
    }

    .brief-item + .brief-item {
        margin-top: 0.75rem;
    }

    .brief-item-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .brief-item-index {
        font-size: 0.6875rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cds-text-02);
    }

    .brief-item-remove {
        all: unset;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.125rem;
        color: var(--cds-text-02);
        border-radius: 3px;
        cursor: pointer;
    }

    .brief-item-remove:hover {
        color: var(--cds-support-01);
        background: var(--cds-hover-ui);
    }

</style>
