import type { WeekDay } from "@/lib/api";

// Per-weekday prices (halalas) handed to the day-prices sheet (app/day-prices.tsx),
// opened from the reserve bar's "prices differ" note.
let current: Record<WeekDay, number> | null = null;

export function setDayPrices(p: Record<WeekDay, number>): void {
    current = p;
}

export function getDayPrices(): Record<WeekDay, number> | null {
    return current;
}
