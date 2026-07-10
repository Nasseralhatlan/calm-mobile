import { type ApiHostPayout, type PayoutState } from "./api";
import { formatInstantDate } from "./format";

type Locale = "ar" | "en";
type T = (v: { ar: string; en: string }) => string;

// Chip theme per payout state — NEVER derived client-side; driven purely by the
// server's payout_state. Shared by the operations list row and the detail page.
export function payoutStateView(state: PayoutState, t: T) {
    switch (state) {
        case "paid":
            return { label: t({ ar: "تم التحويل", en: "Transferred" }), bg: "#E7F8EE", fg: "#15803D" };
        case "processing":
            return { label: t({ ar: "قيد التحويل", en: "On its way" }), bg: "#DBEAFE", fg: "#1D4ED8" };
        case "upcoming":
            return { label: t({ ar: "قادم", en: "Upcoming" }), bg: "#FEF3C7", fg: "#B45309" };
        case "awaiting_completion":
            return { label: t({ ar: "إقامة جارية", en: "Current stay" }), bg: "#F3F4F6", fg: "#4B5563" };
        case "awaiting_bank_details":
            return { label: t({ ar: "أضف الآيبان", en: "Add IBAN" }), bg: "#FEF3C7", fg: "#B45309" };
        case "failed":
            return { label: t({ ar: "قيد المتابعة", en: "Following up" }), bg: "#F3F4F6", fg: "#6B7280" };
        default:
            return { label: String(state), bg: "#F3F4F6", fg: "#6B7280" };
    }
}

// A short line explaining what happens next with the transfer, per state.
export function payoutNote(payout: ApiHostPayout, t: T, locale: Locale): string | null {
    switch (payout.payout_state) {
        case "paid":
            return payout.payout_reference
                ? t({
                      ar: `المرجع البنكي: ${payout.payout_reference}`,
                      en: `Bank ref: ${payout.payout_reference}`,
                  })
                : null;
        case "processing":
            return t({ ar: "يُسوّى تلقائياً خلال ساعات.", en: "Settles automatically within hours." });
        case "upcoming":
            return payout.expected_at
                ? t({
                      ar: `متوقع ${formatInstantDate(payout.expected_at, locale)}`,
                      en: `Expected ${formatInstantDate(payout.expected_at, locale)}`,
                  })
                : t({ ar: "يُحوّل بعد انتهاء مهلة الإلغاء.", en: "Transfers after the cancellation hold." });
        case "awaiting_completion":
            return t({ ar: "يُستحق بعد انتهاء الإقامة.", en: "Due after the stay ends." });
        case "failed":
            // Never surface bank error text.
            return t({ ar: "فريق كالم يتابع التحويل.", en: "Calm’s team is following up." });
        default:
            return null;
    }
}

// "Transferred on {date}" — only for a completed payout.
export function payoutPaidLine(payout: ApiHostPayout, t: T, locale: Locale): string | null {
    return payout.payout_state === "paid" && payout.payout_paid_at
        ? t({
              ar: `تم التحويل في ${formatInstantDate(payout.payout_paid_at, locale)}`,
              en: `Transferred on ${formatInstantDate(payout.payout_paid_at, locale)}`,
          })
        : null;
}
