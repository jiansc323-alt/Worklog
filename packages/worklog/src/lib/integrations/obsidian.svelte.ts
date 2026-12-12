import { exists, mkdir, writeTextFile } from "@tauri-apps/plugin-fs";
import { BoardRepo, ObsidianConfigRepo, getDb } from "$lib/db";
import {
    TICKET_PRIORITY_CONFIG,
    TICKET_STATUS_CONFIG,
    TICKET_TYPE_CONFIG,
    type Ticket,
    type TicketPriority,
    type TicketStatus,
    type TicketType,
} from "$lib/components/app/types";
import { DEFAULT_OBSIDIAN_TEMPLATE } from "./obsidian-template";

export interface ObsidianNoteResult {
    success: boolean;
    /** Absolute path of the note file (when known). */
    path: string | null;
    /** obsidian:// URI that opens the note in Obsidian. */
    obsidianUri: string | null;
    error: string | null;
    /** True when the note already existed and was not overwritten. */
    alreadyExisted: boolean;
}

let _result = $state<ObsidianNoteResult | null>(null);

export function getObsidianNoteResult() {
    return {
        get result() {
            return _result;
        },
        dismiss() {
            _result = null;
        },
    };
}

/**
 * Called after a ticket transitions to "done". Writes a markdown note into
 * the configured Obsidian vault and publishes the result for the global toast.
 */
export async function writeCompletionNote(
    workspacePath: string,
    ticket: Ticket,
): Promise<void> {
    let notePath: string | null = null;

    try {
        const db = await getDb(workspacePath);
        const config = await ObsidianConfigRepo.get(db);

        // Integration disabled until a vault is configured.
        if (!config.vault_path.trim()) return;

        // Simple tasks (brief explicitly skipped) do not get a summary note.
        if (ticket.brief_state === "skipped") return;

        const board = await BoardRepo.getBoardById(db, ticket.board_id);
        const folderName = (config.notes_folder || "Worklog").trim();
        const fileName = `${ticket.id} ${sanitizeFileName(ticket.title)}.md`;
        const folderPath = joinPath(config.vault_path, folderName);
        notePath = joinPath(folderPath, fileName);

        const alreadyExisted = await exists(notePath);
        if (!alreadyExisted) {
            await mkdir(folderPath, { recursive: true });
            const template = config.template.trim()
                ? config.template
                : DEFAULT_OBSIDIAN_TEMPLATE;
            const content = renderTemplate(template, ticket, board?.name ?? "");
            await writeTextFile(notePath, content);
        }

        _result = {
            success: true,
            path: notePath,
            obsidianUri: buildObsidianUri(
                config.vault_path,
                folderName,
                fileName,
            ),
            error: null,
            alreadyExisted,
        };
    } catch (error) {
        _result = {
            success: false,
            path: notePath,
            obsidianUri: null,
            error: String(error),
            alreadyExisted: false,
        };
    }
}

function renderTemplate(
    template: string,
    ticket: Ticket,
    boardName: string,
): string {
    const now = new Date();
    const typeLabel =
        TICKET_TYPE_CONFIG[ticket.ticket_type as TicketType]?.label ??
        ticket.ticket_type;
    const priorityLabel =
        TICKET_PRIORITY_CONFIG[ticket.priority as TicketPriority]?.label ??
        ticket.priority;
    const statusLabel =
        TICKET_STATUS_CONFIG[ticket.status as TicketStatus]?.label ??
        ticket.status;

    const values: Record<string, string> = {
        id: ticket.id,
        title: ticket.title,
        description: ticket.description ?? "",
        board: boardName,
        type: typeLabel,
        priority: priorityLabel,
        status: statusLabel,
        labels: Array.isArray(ticket.labels) ? ticket.labels.join(", ") : "",
        due_date: ticket.due_date ?? "",
        start_date: ticket.start_date ?? "",
        created_at: ticket.created_at ?? "",
        completed_date: formatLocalDate(now),
        completed_at: now.toISOString(),
    };

    return template.replace(
        /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
        (_match, key: string) => values[key] ?? "",
    );
}

function buildObsidianUri(
    vaultPath: string,
    folderName: string,
    fileName: string,
): string {
    const vaultName = basename(vaultPath);
    const relativePath = joinPath(folderName, fileName).replace(/\.md$/i, "");
    return `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(relativePath)}`;
}

function sanitizeFileName(name: string): string {
    const cleaned = name
        // eslint-disable-next-line no-control-regex
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
        .replace(/\s+/g, " ")
        .replace(/[. ]+$/g, "")
        .trim()
        .slice(0, 80);
    return cleaned || "note";
}

function formatLocalDate(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function basename(path: string): string {
    return normalize(path).split("/").filter(Boolean).pop() ?? "";
}

function joinPath(...parts: string[]): string {
    const normalized = parts.map(normalize).filter((part) => part.length > 0);
    if (normalized.length === 0) return "";
    return normalized
        .map((part, index) =>
            index === 0
                ? part.replace(/\/+$/g, "")
                : part.replace(/^\/+|\/+$/g, ""),
        )
        .join("/");
}

function normalize(path: string): string {
    return path.replace(/\\/g, "/");
}
