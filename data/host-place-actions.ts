import { useRouter } from "expo-router";
import { useState } from "react";

import { setConfirm } from "@/data/confirm-dialog";
import {
    deleteHostPlace,
    setHostPlaceStatus,
    type HostReviewStatus,
} from "@/lib/api";
import { useT } from "@/lib/i18n";

export interface HostPlaceRef {
    id: string;
    review_status: HostReviewStatus;
    status: "active" | "inactive";
    title?: string | null;
}

export interface StatusBadge {
    bg: string;
    fg: string;
    label: { ar: string; en: string };
}

// The status pill shared by the grid, the preview bar, and the options sheet.
// review_status drives it, except an approved place reflects live vs paused.
export function hostPlaceStatusBadge(l: {
    review_status: HostReviewStatus;
    status: "active" | "inactive";
}): StatusBadge {
    switch (l.review_status) {
        case "draft":
            return { bg: "#F4F4F4", fg: "#374151", label: { ar: "مسودة", en: "Draft" } };
        case "pending_review":
            return {
                bg: "#FEF3C7",
                fg: "#B45309",
                label: { ar: "قيد المراجعة", en: "In review" },
            };
        case "rejected":
            return {
                bg: "#FEE4E2",
                fg: "#B42318",
                label: { ar: "مرفوض", en: "Rejected" },
            };
        case "approved":
            return l.status === "active"
                ? { bg: "#E7F8EE", fg: "#15803D", label: { ar: "منشور", en: "Live" } }
                : { bg: "#EFEFEF", fg: "#6B7280", label: { ar: "متوقف", en: "Offline" } };
    }
}

/**
 * The shared host actions for a single place — used by both the preview sticky
 * bar and the grid's long-press options modal so they stay in sync.
 * `onChanged` fires after a status toggle; `onDeleted` after a delete.
 */
export function useHostPlaceActions(
    place: HostPlaceRef,
    opts?: {
        onChanged?: () => void;
        onDeleted?: () => void;
        // Route modals should `replace` themselves when opening a target so the
        // sheet doesn't linger underneath; inline callers `push` (the default).
        navigate?: "push" | "replace";
    },
) {
    const router = useRouter();
    const t = useT();
    const [busy, setBusy] = useState(false);

    const isActive = place.status === "active";
    // A place can only go live once it's been approved.
    const canToggleStatus = place.review_status === "approved";
    // Draft / rejected resume the create-mode wizard; the rest open edit mode.
    const resumable =
        place.review_status === "draft" || place.review_status === "rejected";

    const go = (href: Parameters<typeof router.push>[0]) => {
        if (opts?.navigate === "replace") router.replace(href);
        else router.push(href);
    };

    const edit = () =>
        go({
            pathname: "/place-wizard",
            params: resumable
                ? { id: place.id }
                : { id: place.id, edit: "1" },
        });

    // Open the manage list (add new + delete existing), scoped to this place —
    // not the bare "create block" modal.
    const blockDates = () =>
        go({
            pathname: "/host-blocked-dates",
            params: { placeId: place.id },
        });

    const syncCalendar = () =>
        go({
            pathname: "/host-synced-calendars",
            params: { placeId: place.id },
        });

    const toggleActive = async () => {
        if (busy) return;
        setBusy(true);
        try {
            await setHostPlaceStatus(place.id, isActive ? "inactive" : "active");
            opts?.onChanged?.();
        } catch {
            // surfaced by the caller's own refresh / left as-is
        } finally {
            setBusy(false);
        }
    };

    const confirmDelete = () => {
        setConfirm({
            title: t({ ar: "حذف العقار", en: "Delete place" }),
            message: t({
                ar: "سيُؤرشف العقار ويختفي من جميع القوائم.",
                en: "This archives the place and removes it everywhere.",
            }),
            confirmLabel: t({ ar: "حذف", en: "Delete" }),
            cancelLabel: t({ ar: "إلغاء", en: "Cancel" }),
            destructive: true,
            onConfirm: () => {
                deleteHostPlace(place.id)
                    .then(() => opts?.onDeleted?.())
                    .catch(() => {});
            },
        });
        router.push("/confirm");
    };

    return {
        busy,
        isActive,
        canToggleStatus,
        edit,
        blockDates,
        syncCalendar,
        toggleActive,
        confirmDelete,
    };
}
