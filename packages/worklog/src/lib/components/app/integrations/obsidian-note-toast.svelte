<script lang="ts">
    import { open } from "@tauri-apps/plugin-shell";
    import {
        CheckmarkFilled,
        Close,
        CopyFile,
        Launch,
        WarningFilled,
    } from "carbon-icons-svelte";
    import { getObsidianNoteResult } from "$lib/integrations/obsidian.svelte";
    import * as m from "$lib/paraglide/messages.js";

    const obsidian = getObsidianNoteResult();

    let copied = $state(false);
    let openError = $state<string | null>(null);
    let copyTimer: ReturnType<typeof setTimeout> | null = null;

    function dismiss() {
        copied = false;
        openError = null;
        obsidian.dismiss();
    }

    async function handleOpen() {
        const uri = obsidian.result?.obsidianUri;
        if (!uri) return;
        try {
            openError = null;
            await open(uri);
        } catch (error) {
            openError = String(error);
        }
    }

    async function handleCopy() {
        const path = obsidian.result?.path;
        if (!path) return;
        try {
            await navigator.clipboard.writeText(path);
            copied = true;
            if (copyTimer) clearTimeout(copyTimer);
            copyTimer = setTimeout(() => {
                copied = false;
            }, 1500);
        } catch (error) {
            openError = String(error);
        }
    }
</script>

{#if obsidian.result}
    {@const result = obsidian.result}
    <div
        class="obsidian-toast"
        class:obsidian-toast--error={!result.success}
        role="status"
        aria-live="polite"
    >
        <span class="toast-icon">
            {#if result.success}
                <CheckmarkFilled size={20} />
            {:else}
                <WarningFilled size={20} />
            {/if}
        </span>

        <div class="toast-content">
            <strong class="toast-title">
                {#if !result.success}
                    {m.obsidian_note_failed()}
                {:else if result.alreadyExisted}
                    {m.obsidian_note_exists()}
                {:else}
                    {m.obsidian_note_written()}
                {/if}
            </strong>

            {#if result.path}
                <code class="toast-path" title={result.path}>{result.path}</code>
            {/if}

            {#if !result.success && result.error}
                <p class="toast-error">{result.error}</p>
            {:else if openError}
                <p class="toast-error">{openError}</p>
            {/if}

            <div class="toast-actions">
                {#if result.success && result.obsidianUri}
                    <button class="toast-btn" onclick={handleOpen}>
                        <Launch size={13} />
                        <span>{m.obsidian_open()}</span>
                    </button>
                {/if}
                {#if result.path}
                    <button class="toast-btn" onclick={handleCopy}>
                        <CopyFile size={13} />
                        <span
                            >{copied
                                ? m.obsidian_copied()
                                : m.obsidian_copy_path()}</span
                        >
                    </button>
                {/if}
            </div>
        </div>

        <button
            class="toast-close"
            onclick={dismiss}
            aria-label={m.obsidian_close()}
            title={m.obsidian_close()}
        >
            <Close size={16} />
        </button>
    </div>
{/if}

<style>
    .obsidian-toast {
        position: fixed;
        right: 1.25rem;
        bottom: 1.25rem;
        z-index: 9000;
        display: flex;
        align-items: flex-start;
        gap: 0.625rem;
        width: min(30rem, calc(100vw - 2.5rem));
        padding: 0.875rem 1rem;
        background: var(--cds-ui-01, #ffffff);
        border: 1px solid var(--cds-ui-03, #e0e0e0);
        border-left: 3px solid var(--cds-support-02, #24a148);
        border-radius: 6px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        animation: obsidian-toast-in 0.18s ease-out;
    }

    .obsidian-toast--error {
        border-left-color: var(--cds-support-01, #da1e28);
    }

    @keyframes obsidian-toast-in {
        from {
            opacity: 0;
            transform: translateY(8px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .toast-icon {
        flex-shrink: 0;
        display: inline-flex;
        margin-top: 0.0625rem;
    }

    .toast-icon :global(svg) {
        color: var(--cds-support-02, #24a148);
    }

    .obsidian-toast--error .toast-icon :global(svg) {
        color: var(--cds-support-01, #da1e28);
    }

    .toast-content {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .toast-title {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--cds-text-01);
    }

    .toast-path {
        font-family: var(--cds-code-01-font-family, "IBM Plex Mono", monospace);
        font-size: 0.6875rem;
        line-height: 1.4;
        color: var(--cds-text-02);
        word-break: break-all;
        user-select: text;
    }

    .toast-error {
        margin: 0;
        font-size: 0.6875rem;
        line-height: 1.4;
        color: var(--cds-support-01, #da1e28);
        word-break: break-word;
        user-select: text;
    }

    .toast-actions {
        display: flex;
        align-items: center;
        gap: 0.375rem;
        margin-top: 0.25rem;
    }

    .toast-btn {
        all: unset;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.25rem 0.5rem;
        font-size: 0.75rem;
        color: var(--cds-text-01);
        background: var(--cds-ui-background, #f4f4f4);
        border: 1px solid var(--cds-ui-03, #e0e0e0);
        border-radius: 4px;
        cursor: pointer;
        white-space: nowrap;
    }

    .toast-btn:hover {
        border-color: var(--cds-interactive-01, #0f62fe);
        color: var(--cds-interactive-01, #0f62fe);
    }

    .toast-btn:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }

    .toast-btn :global(svg) {
        flex-shrink: 0;
    }

    .toast-close {
        all: unset;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.125rem;
        color: var(--cds-text-02);
        border-radius: 3px;
        cursor: pointer;
    }

    .toast-close:hover {
        color: var(--cds-text-01);
        background: var(--cds-hover-ui, #e8e8e8);
    }

    .toast-close:focus-visible {
        outline: 2px solid var(--cds-focus, #0f62fe);
        outline-offset: 1px;
    }
</style>
