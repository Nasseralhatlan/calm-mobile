import type { WeekDay } from "@/lib/api";

const WEEKDAY_BY_INDEX: WeekDay[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const DAY_MS = 86_400_000;

/**
 * Sum a place's per-weekday prices across an INCLUSIVE check-in → check-out
 * range (the app's per-day model; cf. `daysBetweenInclusive`). `perDay` is in
 * halalas, so the returned `total` is halalas too. Weekdays are read in UTC to
 * avoid Asia/Riyadh drift on date-only strings. Used for the client-side card
 * estimate only — the details page uses the authoritative server quote.
 */
export function stayTotalHalalas(
  perDay: Record<WeekDay, number>,
  checkInIso: string,
  checkOutIso: string,
): { total: number; days: number } {
  if (!checkInIso || !checkOutIso) return { total: 0, days: 0 };
  const start = new Date(`${checkInIso}T00:00:00Z`).getTime();
  const end = new Date(`${checkOutIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return { total: 0, days: 0 };
  }
  let total = 0;
  let days = 0;
  for (let t = start; t <= end; t += DAY_MS) {
    const wd = WEEKDAY_BY_INDEX[new Date(t).getUTCDay()];
    total += perDay[wd] ?? 0;
    days += 1;
  }
  return { total, days };
}

/** True when a place's weekdays aren't all the same price (weekend pricing). */
export function hasDayPriceVariation(perDay: Record<WeekDay, number>): boolean {
  const vals = Object.values(perDay);
  return vals.some((v) => v !== vals[0]);
}
