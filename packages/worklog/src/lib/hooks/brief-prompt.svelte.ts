import type { BriefItem } from "$lib/components/app/types";

export interface BriefPromptData {
    id: string;
    title: string;
    description: string;
    items: BriefItem[];
    /** "start" = opened by backlog → todo; "edit" = opened from the ticket. */
    mode: "start" | "edit";
}

let _prompt = $state<BriefPromptData | null>(null);

export function getBriefPrompt() {
    return {
        get prompt() {
            return _prompt;
        },
        open(data: BriefPromptData) {
            _prompt = data;
        },
        close() {
            _prompt = null;
        },
    };
}
