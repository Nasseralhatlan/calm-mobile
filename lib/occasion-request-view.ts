import {
    GUEST_RANGES,
    HOME_OCCASION_TYPES,
    OCCASION_ITEMS,
    OCCASION_THEMES,
    OCCASION_TYPES,
    type OccasionItemInfo,
    type OccasionTheme,
} from "@/constants/occasions";
import type { ApiOccasionRequest } from "@/lib/api";

type L = { ar: string; en: string };

// Requests sent before the backend stored the planning fields carry them in
// notes, e.g. "Colour theme: Pink · Event date: 2026-12-12 · Guests: 51–100 ·
// Items: …". Read those as a fallback; the structured fields win.
function parseNotes(notes?: string): Record<string, string> {
    const out: Record<string, string> = {};
    if (!notes) return out;
    for (const part of notes.split(" · ")) {
        const i = part.indexOf(": ");
        if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 2).trim();
    }
    return out;
}

/** True when `notes` is only the planning flow's mirrored data (not guest text). */
export function isMirroredNotes(notes?: string) {
    return !!notes && /^Colour theme: /.test(notes.trim());
}

// Progress steps shown on the detail screen.
export const OCCASION_STEPS: { key: string; title: L; body: L }[] = [
    {
        key: "received",
        title: { ar: "تفاصيل مناسبتك", en: "Your occasion details" },
        body: { ar: "سجّلنا اختياراتك: الثيم، الضيوف والتاريخ.", en: "We've saved your choices: theme, guests and date." },
    },
    {
        key: "deposit",
        title: { ar: "دفع العربون", en: "Deposit paid" },
        body: {
            ar: "طلبك يوصل لفريقنا بعد دفع العربون، وهو مسترد 100% قبل اعتماد التصميم.",
            en: "Your request reaches our team once the deposit is paid. It's fully refundable before you approve the design.",
        },
    },
    {
        key: "planning",
        title: { ar: "نخطط معك", en: "Planning together" },
        body: {
            ar: "نتواصل معك خلال 24 ساعة ونصمم تصوّر كامل بألوانك.",
            en: "We reach out within 24 hours and design the full look in your colours.",
        },
    },
    {
        key: "approved",
        title: { ar: "اعتماد التصميم", en: "Design approved" },
        body: {
            ar: "تعتمد التصميم النهائي وتكمل الدفع.",
            en: "You approve the final design and complete payment.",
        },
    },
    {
        key: "done",
        title: { ar: "يوم المناسبة", en: "Occasion day" },
        body: { ar: "نجهّز كل شي ونخليها ذكرى حلوة ✨", en: "We set everything up and make it memorable ✨" },
    },
];

export interface OccasionRequestView {
    title: L | string;
    image?: number;
    theme?: OccasionTheme;
    accent: string;
    eventDate?: string; // YYYY-MM-DD
    guestsLabel?: string;
    items: OccasionItemInfo[];
    estimate?: { min: number; max: number };
    deposit?: number;
    /** False on requests from before deposits existed (no payment UI). */
    hasPayment: boolean;
    depositPaid: boolean;
    awaitingDeposit: boolean;
    canceled: boolean;
    /** Index into OCCASION_STEPS of the step currently in progress
     *  (OCCASION_STEPS.length when everything is done). */
    current: number;
}

export function occasionRequestView(req: ApiOccasionRequest): OccasionRequestView {
    const d = req.details ?? {};
    const n = parseNotes(d.notes);

    const home = HOME_OCCASION_TYPES.find((o) => o.key === req.occasion_type);
    const legacy = OCCASION_TYPES.find((o) => o.key === req.occasion_type);
    const title: L | string =
        req.occasion_type === "other"
            ? d.occasion_type_other?.trim() || { ar: "مناسبة أخرى", en: "Other occasion" }
            : home ?? legacy ?? req.occasion_type;

    const theme =
        OCCASION_THEMES.find((x) => x.key === req.color_theme) ??
        OCCASION_THEMES.find((x) => x.en.toLowerCase() === n["colour theme"]?.toLowerCase());
    // White's own white would be invisible as an accent.
    const accent = theme?.key === "white" ? "#B5A48A" : (theme?.colors[0] ?? "#F88379");

    const eventDate = req.event_date ?? (/^\d{4}-\d{2}-\d{2}$/.test(n["event date"] ?? "") ? n["event date"] : undefined);

    const guestsLabel =
        n.guests && n.guests !== "—"
            ? n.guests
            : typeof d.guests === "number" && d.guests > 0
              ? GUEST_RANGES.find((r) => r.min === d.guests)?.label ?? String(d.guests)
              : undefined;

    const itemKeys =
        req.items ??
        (n.items
            ? n.items
                  .split(",")
                  .map((s) => s.trim().toLowerCase())
                  .map((label) => OCCASION_ITEMS.find((i) => label.startsWith(i.en.toLowerCase().split(" ")[0]))?.key)
                  .filter((k): k is NonNullable<typeof k> => !!k)
            : []);
    const items = OCCASION_ITEMS.filter((i) => itemKeys.includes(i.key));

    const est = n.estimate?.match(/(\d+)\D+(\d+)/);
    const estimate =
        req.estimate_min != null && req.estimate_max != null
            ? { min: req.estimate_min, max: req.estimate_max }
            : est
              ? { min: Number(est[1]), max: Number(est[2]) }
              : undefined;

    const hasPayment = req.payment_status != null;
    const deposit = hasPayment ? (req.deposit_amount ?? undefined) : undefined;

    const s = (req.status || "").toLowerCase();
    const canceled = /(cancel|reject|declin)/.test(s) || req.payment_status === "refunded";
    const depositPaid =
        req.payment_status === "deposit_paid" || req.payment_status === "fully_paid";

    const awaitingDeposit = req.payment_status === "awaiting_deposit";

    // Older requests have no deposit step; their progress starts at planning.
    let current = hasPayment ? 1 : 2;
    if (/(complete|done|closed)/.test(s)) current = OCCASION_STEPS.length;
    else if (/approv/.test(s) || req.payment_status === "fully_paid") current = 4;
    else if (/(plan|contact|progress|design|ongoing|schedul)/.test(s)) current = 2;
    else if (depositPaid) current = 2;

    return {
        title,
        image: home?.image,
        theme,
        accent,
        eventDate,
        guestsLabel,
        items,
        estimate,
        deposit,
        hasPayment,
        depositPaid,
        awaitingDeposit,
        canceled,
        current,
    };
}
