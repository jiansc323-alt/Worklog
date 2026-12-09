import type Database from "@tauri-apps/plugin-sql";

export interface ObsidianConfig {
    vault_path: string;
    notes_folder: string;
    template: string;
}

export const DEFAULT_OBSIDIAN_FOLDER = "Worklog";

const EMPTY_CONFIG: ObsidianConfig = {
    vault_path: "",
    notes_folder: DEFAULT_OBSIDIAN_FOLDER,
    template: "",
};

export async function get(db: Database): Promise<ObsidianConfig> {
    const rows = await db.select<any[]>(
        `SELECT vault_path, notes_folder, template FROM obsidian_config WHERE id = 1`,
    );
    const row = rows[0];
    if (!row) return { ...EMPTY_CONFIG };

    return {
        vault_path: row.vault_path ?? "",
        notes_folder: row.notes_folder || DEFAULT_OBSIDIAN_FOLDER,
        template: row.template ?? "",
    };
}

export async function save(
    db: Database,
    config: ObsidianConfig,
): Promise<void> {
    const now = new Date().toISOString();

    await db.execute(
        `INSERT INTO obsidian_config (
            id, vault_path, notes_folder, template, created_at, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            vault_path = excluded.vault_path,
            notes_folder = excluded.notes_folder,
            template = excluded.template,
            updated_at = excluded.updated_at`,
        [
            config.vault_path,
            config.notes_folder || DEFAULT_OBSIDIAN_FOLDER,
            config.template,
            now,
            now,
        ],
    );
}
