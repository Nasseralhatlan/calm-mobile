import type { Locale } from '@/data/types';

const LOCALE_TAG: Record<Locale, string> = {
  ar: 'ar-SA',
  en: 'en-SA',
};

export function formatMoney(
  halalas: number,
  locale: Locale,
  opts?: { showCurrency?: boolean; exact?: boolean },
): string {
  const sar = halalas / 100;
  // `exact` keeps the halalas (2 decimals) — e.g. tax invoices must show the
  // precise figure, never a rounded whole SAR.
  const fmt = new Intl.NumberFormat(LOCALE_TAG[locale], {
    style: opts?.showCurrency === false ? 'decimal' : 'currency',
    currency: 'SAR',
    minimumFractionDigits: opts?.exact ? 2 : 0,
    maximumFractionDigits: opts?.exact ? 2 : 0,
  });
  return fmt.format(sar);
}

export function formatPriceSR(halalas: number): string {
  const sar = halalas / 100;
  const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(sar);
  return `${num} SR`;
}

export function formatSarInt(sar: number): string {
  const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(sar);
  return `${num} SR`;
}

/** Format a SAR amount that may be fractional (e.g. VAT 1402.5 → "1,402.5 SR"). */
export function formatSar(sar: number): string {
  const num = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(sar);
  return `${num} SR`;
}

/**
 * "15:00" → "3:00 PM", "08:30" → "8:30 AM".
 * Returns the input unchanged if it can't parse it.
 */
export function formatTime12(time24: string | null | undefined): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

// Always renders the number in Latin digits even in Arabic locale.
// Output looks like: "SR 2,660" (or "SR 2,660.98" if you pass decimals=2).
export function formatMoneyEn(halalas: number, decimals: number = 0): string {
  const sar = halalas / 100;
  const num = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(sar);
  return `SR ${num}`;
}

/** Add whole days to a plain YYYY-MM-DD date, returning the same format. Used
 * for checkout_next_day, where checkout lands the day after the booking's end. */
export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** A single booking date like "Sat, 20 Jun". Forces the Gregorian calendar
 * (ar-SA defaults to Hijri). Built defensively because some JS engines (Hermes)
 * throw on rich Arabic locale strings — falls back to en-US rather than crash. */
export function formatBookingDate(iso: string, locale: Locale): string {
  const date = new Date(`${iso}T00:00:00`);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  };
  try {
    return new Intl.DateTimeFormat(
      locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US',
      opts,
    ).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  }
}

/** Format a full ISO *instant* (carries time + offset, e.g.
 * "2026-07-05T16:00:00+00:00") as a date in Asia/Riyadh. Unlike
 * formatBookingDate — which expects a date-only string and appends T00:00:00 —
 * this parses the timestamp directly. Returns '' for null/invalid input. */
export function formatInstantDate(
  iso: string | null | undefined,
  locale: Locale,
): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Riyadh',
  };
  try {
    return new Intl.DateTimeFormat(
      locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US',
      opts,
    ).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  }
}

/** A compact day + short month like "1 Jul". Defensive against Hermes' Arabic
 * Intl throwing (falls back to en-US). */
export function formatDayMonth(iso: string, locale: Locale): string {
  const date = new Date(`${iso}T00:00:00`);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  try {
    return new Intl.DateTimeFormat(
      locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US',
      opts,
    ).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  }
}

/** A month + year like "يوليو 2026" / "July 2026". Forces the Gregorian
 * calendar for Arabic (ar-SA defaults to Hijri, which would mismatch the
 * Gregorian day grid). Defensive against Hermes' Arabic Intl throwing. */
export function formatMonthYear(iso: string, locale: Locale): string {
  const date = new Date(`${iso}T00:00:00`);
  const opts: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
  try {
    return new Intl.DateTimeFormat(
      locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US',
      opts,
    ).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  }
}

// Western → Arabic-Indic digits (٠١٢…) for display in Arabic. Hermes-safe (no
// Intl) and cheap enough to call per calendar cell. English passes through.
const AR_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export function toLocaleDigits(value: number | string, locale: Locale): string {
  const s = String(value);
  if (locale !== 'ar') return s;
  return s.replace(/[0-9]/g, (d) => AR_INDIC_DIGITS[Number(d)]);
}

/** "{date} · {time}" for a booking endpoint, dropping the time if absent. */
export function formatDateTime(
  iso: string,
  time24: string | null | undefined,
  locale: Locale,
): string {
  return [formatBookingDate(iso, locale), formatTime12(time24)]
    .filter(Boolean)
    .join(' · ');
}

export function formatDateRange(checkIn: string, checkOut: string, locale: Locale): string {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();

  // ar-SA defaults to the Hijri calendar — force Gregorian so it matches the
  // rest of the app (and the day grid). Defensive against Hermes' Arabic Intl.
  const build = (tag: string): string => {
    const dayFmt = new Intl.DateTimeFormat(tag, { day: 'numeric' });
    const monthFmt = new Intl.DateTimeFormat(tag, { month: 'short' });
    const fullFmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' });
    return sameMonth
      ? `${dayFmt.format(start)} – ${dayFmt.format(end)} ${monthFmt.format(start)}`
      : `${fullFmt.format(start)} – ${fullFmt.format(end)}`;
  };
  try {
    return build(locale === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US');
  } catch {
    return build('en-US');
  }
}

/**
 * Number of billed DAYS for a stay. The model is per-day, not per-night:
 * the range [start, end] is inclusive of both endpoints (Sat + Sun = 2 days),
 * so a single day is 1 and start..end spans (diff + 1) days.
 */
export function daysBetweenInclusive(start: string, end: string): number {
  const ms = new Date(end).getTime() - new Date(start).getTime();
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)) + 1);
}

/** Whole SAR, Latin digits like the rest of the app: "1,200 ر.س" / "1,200 SAR". */
export function formatSarLocal(sar: number, locale: Locale): string {
  const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(sar);
  return locale === 'ar' ? `${num} ر.س` : `${num} SAR`;
}

/** "450 – 1,200 ر.س" / "450 – 1,200 SAR". */
export function formatSarRange(min: number, max: number, locale: Locale): string {
  const full = formatSarLocal(max, locale);
  const lo = formatSarLocal(min, locale).replace(/ (ر\.س|SAR)$/, '');
  return `${lo} – ${full}`;
}
