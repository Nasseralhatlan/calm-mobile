import type { OccasionItemKey } from "@/constants/occasions";

// Config for the occasion item details sheet (app/occasion-item.tsx). The
// opener stashes what to show here and the route reads it — same pattern as
// data/confirm-dialog.ts.
export interface OccasionItemSheetConfig {
    item: OccasionItemKey;
    themeKey?: string | null;
    guestsRange?: string | null;
}

let current: OccasionItemSheetConfig | null = null;

export function setOccasionItemSheet(config: OccasionItemSheetConfig): void {
    current = config;
}

export function getOccasionItemSheet(): OccasionItemSheetConfig | null {
    return current;
}
