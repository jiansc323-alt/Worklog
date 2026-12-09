/**
 * Default template used when no custom Obsidian template is configured.
 * Placeholders use the {{variable}} syntax and are replaced at write time.
 */
export const DEFAULT_OBSIDIAN_TEMPLATE = `---
ticket: {{id}}
board: {{board}}
type: {{type}}
priority: {{priority}}
status: done
completed: {{completed_date}}
tags: [worklog]
---

# {{title}}

## 背景
{{description}}

## 做了什么
-

## 学到什么
-

## 犯的错误
-

## 后续
- [ ]
`;

/** Placeholders understood by the template renderer (for the settings hint). */
export const OBSIDIAN_TEMPLATE_VARIABLES = [
    "id",
    "title",
    "description",
    "board",
    "type",
    "priority",
    "status",
    "labels",
    "due_date",
    "start_date",
    "created_at",
    "completed_date",
    "completed_at",
] as const;
