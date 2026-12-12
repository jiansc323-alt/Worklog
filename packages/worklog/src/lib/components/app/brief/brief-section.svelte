<script lang="ts">
    import { Button } from "carbon-components-svelte";
    import { CopyFile, Edit } from "carbon-icons-svelte";
    import MarkdownViewer from "../common/markdown-viewer.svelte";
    import { getBriefPrompt } from "$lib/hooks/brief-prompt.svelte";
    import type { Ticket } from "$lib/components/app/types";
    import * as m from "$lib/paraglide/messages.js";

    let { ticket }: { ticket: Ticket } = $props();

    const items = $derived(ticket.brief_items ?? []);
    const hasContent = $derived(
        items.some((item) => item.known || item.method || item.result),
    );

    let copyState = $state<"idle" | "copied" | "error">("idle");
    let copyTimer: ReturnType<typeof setTimeout> | null = null;

    function openEdit() {
        getBriefPrompt().open({
            id: ticket.id,
            title: ticket.title,
            description: ticket.description,
            items: ticket.brief_items ?? [],
            mode: "edit",
        });
    }

    async function copyBrief() {
        const lines: string[] = [
            `# ${m.brief_section_title()} · ${ticket.title}`,
            "",
        ];

        items.forEach((item, index) => {
            if (!item.known && !item.method && !item.result) return;
            lines.push(`## ${index + 1}`, "");
            if (item.known) {
                lines.push(`**${m.brief_known_label()}**`, item.known, "");
            }
            if (item.method) {
                lines.push(`**${m.brief_method_label()}**`, item.method, "");
            }
            if (item.result) {
                lines.push(`**${m.brief_result_label()}**`, item.result, "");
            }
        });

        try {
            await navigator.clipboard.writeText(lines.join("\n"));
            copyState = "copied";
        } catch (error) {
            console.error("Failed to copy brief:", error);
            copyState = "error";
        }

        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            copyState = "idle";
        }, 1500);
    }
</script>

<section class="brief-section">
    <div class="brief-header">
        <h3 class="brief-title">{m.brief_section_title()}</h3>
        <div class="brief-actions">
            {#if ticket.brief_state === "filled" && hasContent}
                <Button
                    size="small"
                    kind="ghost"
                    icon={CopyFile}
                    onclick={copyBrief}
                >
                    {copyState === "copied"
                        ? m.brief_copied()
                        : copyState === "error"
                          ? m.brief_copy_failed()
                          : m.brief_copy()}
                </Button>
            {/if}
            <Button size="small" kind="ghost" icon={Edit} onclick={openEdit}>
                {m.brief_edit()}
            </Button>
        </div>
    </div>

    {#if ticket.brief_state === "filled" && hasContent}
        {#each items as item, index}
            <div class="brief-block">
                <div class="brief-block-head">#{index + 1}</div>
                {#if item.known}
                    <div class="brief-field">
                        <h5 class="brief-field-title">{m.brief_known_label()}</h5>
                        <MarkdownViewer content={item.known} />
                    </div>
                {/if}
                {#if item.method}
                    <div class="brief-field">
                        <h5 class="brief-field-title">{m.brief_method_label()}</h5>
                        <MarkdownViewer content={item.method} />
                    </div>
                {/if}
                {#if item.result}
                    <div class="brief-field">
                        <h5 class="brief-field-title">{m.brief_result_label()}</h5>
                        <MarkdownViewer content={item.result} />
                    </div>
                {/if}
            </div>
        {/each}
    {:else if ticket.brief_state === "skipped"}
        <p class="brief-muted">{m.brief_status_skipped()}</p>
    {:else}
        <p class="brief-muted">{m.brief_status_none()}</p>
    {/if}
</section>

<style>
    .brief-section {
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
    }

    .brief-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
    }

    .brief-title {
        font-size: 0.6875rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--cds-text-helper);
        margin: 0;
    }

    .brief-actions {
        display: flex;
        align-items: center;
        gap: 0.125rem;
    }

    .brief-block {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.625rem 0.75rem;
        background: var(--cds-ui-02, #f4f4f4);
        border: 1px solid var(--cds-ui-03, #e0e0e0);
        border-radius: 4px;
    }

    .brief-block-head {
        font-size: 0.625rem;
        font-weight: 700;
        color: var(--cds-text-02);
    }

    .brief-field {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
    }

    .brief-field-title {
        margin: 0;
        font-size: 0.6875rem;
        font-weight: 600;
        color: var(--cds-text-02);
    }

    .brief-muted {
        margin: 0;
        padding: 0.625rem 0.75rem;
        font-size: 0.75rem;
        font-style: italic;
        color: var(--cds-text-placeholder);
        background: var(--cds-ui-02, #f4f4f4);
        border: 1px dashed var(--cds-ui-03, #e0e0e0);
        border-radius: 4px;
    }
</style>
