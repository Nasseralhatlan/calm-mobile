import { Image } from "expo-image";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BookingPhaseTimer } from "@/components/booking-phase-timer";
import { CircularTimer } from "@/components/circular-timer";
import { LiveDot } from "@/components/live-dot";
import { FileIcon } from "@/components/icons/file-icon";
import { LocationPinIcon } from "@/components/icons/location-pin-icon";
import { ShareIcon } from "@/components/icons/share-icon";
import { StarIcon } from "@/components/icons/star-icon";
import { SupportIcon } from "@/components/icons/support-icon";
import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Radius, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { bookingStatusView } from "@/data/booking-status";
import { setConfirm } from "@/data/confirm-dialog";
import { takeReviewResult } from "@/data/review-result";
import { getSelectedBooking } from "@/data/selected-booking";
import {
    ApiError,
    deleteReview,
    getFinanceDocumentPdfUrl,
    getFinanceDocuments,
    type ApiBookingReview,
    type ApiFinanceDocument,
    type ReviewApiStatus,
} from "@/lib/api";
import {
    bookingPhase,
    checkInInstant,
    checkOutInstant,
} from "@/lib/booking-time";
import { useTrackView } from "@/hooks/use-track-view";
import { analytics, AnalyticsEvent } from "@/lib/analytics";
import { useCountdown } from "@/lib/countdown";
import {
    addDaysIso,
    daysBetweenInclusive,
    formatDateTime,
    formatSar,
} from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";
import { shareText } from "@/lib/share";

const STAR_ON = "#FBBF24";
const STAR_OFF = "#E5E7EB";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DIVIDER = "#EEEEEE";

const ONGOING_BG = "#E7F8EE";
const ONGOING_FG = "#15803D";
const ONGOING_DOT = "#22C55E";
const UPCOMING_BG = "#DBEAFE";
const UPCOMING_FG = "#1D4ED8";
const UPCOMING_DOT = "#3B82F6";


export default function BookingInfoScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const isRTL = locale === "ar";
    const align = "left" as const;
    const wd = isRTL ? ("rtl" as const) : ("ltr" as const);

    const booking = getSelectedBooking();
    const { user } = useAuthState();
    // Review state lives locally so submit/delete reflect immediately; the
    // bookings list refetches on focus, so going back stays in sync.
    const [review, setReview] = useState<ApiBookingReview | null>(
        booking?.review ?? null,
    );
    const [canReview, setCanReview] = useState<boolean>(
        booking?.can_review ?? false,
    );
    const [deleteError, setDeleteError] = useState<string | null>(null);
    // Finance documents (tax invoice, plus credit note / refund voucher if the
    // booking was refunded). Fetched per-booking; empty for holds with no
    // invoice yet, and safely empty for anything the user doesn't own.
    const [docs, setDocs] = useState<ApiFinanceDocument[]>([]);
    const [openingDocId, setOpeningDocId] = useState<string | null>(null);
    const [docError, setDocError] = useState<string | null>(null);
    const isPending = booking?.status === "pending_payment";
    const expiry = useCountdown(isPending ? booking?.expires_at : null);

    // Analytics: booking status screen shown.
    useTrackView(AnalyticsEvent.viewStatus, !!booking, {
        booking_reference: booking?.reference,
    });

    // Live phase (confirmed only): upcoming → counts down to check-in, ongoing →
    // counts down to check-out. Hook runs unconditionally to keep hook order.
    const phase = booking ? bookingPhase(booking) : "other";
    const phaseTargetMs =
        booking && phase === "upcoming"
            ? checkInInstant(booking)
            : booking && phase === "ongoing"
              ? checkOutInstant(booking)
              : NaN;
    const phaseTargetIso = Number.isFinite(phaseTargetMs)
        ? new Date(phaseTargetMs).toISOString()
        : null;

    // Apply a review submitted in the leave-review modal when it returns here.
    useFocusEffect(
        useCallback(() => {
            const r = takeReviewResult();
            if (r && booking && r.bookingId === booking.id) {
                setReview(r.review);
                setCanReview(false);
            }
        }, [booking]),
    );

    // Load this booking's finance documents (skip holds — no invoice yet).
    useEffect(() => {
        const id = booking?.id;
        if (!id || isPending) return;
        let active = true;
        getFinanceDocuments(id)
            .then((list) => {
                if (active) setDocs(list);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [booking?.id, isPending]);

    if (!booking) return null;

    const payable = isPending && !expiry.expired && !!booking.payment?.url;

    // Remaining fraction of the hold window (created_at → expires_at) for the ring.
    const totalMs =
        booking.expires_at && booking.created_at
            ? new Date(booking.expires_at).getTime() -
              new Date(booking.created_at).getTime()
            : 0;
    const progress = totalMs > 0 ? expiry.ms / totalMs : expiry.expired ? 0 : 1;

    const completePayment = () => {
        // This screen is a modal; the pay screen is a card on the stack below it.
        // Dismiss the modal first, then push pay, so the webview isn't hidden
        // behind this modal.
        const params = {
            id: booking.place_id,
            bookingId: booking.id,
            paymentUrl: booking.payment.url,
            startDate: booking.start_date,
            endDate: booking.end_date,
            guests: String(booking.guests ?? ""),
            total: String(booking.pricing.total),
        };
        // Analytics: re-attempting payment on a pending booking.
        analytics.capture(AnalyticsEvent.clickPay, {
            booking_reference: booking.reference,
            total_sar: booking.pricing.total,
        });
        router.back();
        requestAnimationFrame(() =>
            router.push({ pathname: "/booking/[id]/pay", params }),
        );
    };

    const place = booking.place;
    const status = bookingStatusView(booking.status);
    const title = place
        ? pickLang(place.title_ar, place.title_en, place.title)
        : t({ ar: "حجز", en: "Booking" });
    const cityName = place?.city
        ? locale === "ar"
            ? place.city.name_ar
            : place.city.name_en
        : null;
    const areaName = place?.city_area
        ? locale === "ar"
            ? place.city_area.name_ar
            : place.city_area.name_en
        : null;
    const location = [cityName, areaName].filter(Boolean).join(" · ");
    const days = daysBetweenInclusive(booking.start_date, booking.end_date);
    const p = booking.pricing;
    const refund = booking.refund;
    const isCompleted = booking.status === "completed";

    // Resolve the (short-lived, never-cached) PDF link, then open it inside an
    // in-app modal WebView (no browser chrome surfaces the raw link). A 409
    // means the PDF is still being generated.
    const openDoc = async (doc: ApiFinanceDocument) => {
        if (!doc.has_pdf || openingDocId) return;
        setOpeningDocId(doc.id);
        setDocError(null);
        try {
            const url = await getFinanceDocumentPdfUrl(doc.id);
            router.push({
                pathname: "/finance-document",
                params: { url, type: doc.document_type },
            });
        } catch (e) {
            setDocError(
                e instanceof ApiError && e.status === 409
                    ? t({
                          ar: "الفاتورة قيد الإصدار، حاول لاحقاً.",
                          en: "The invoice is still being issued — try again shortly.",
                      })
                    : t({
                          ar: "تعذّر فتح المستند.",
                          en: "Couldn't open the document.",
                      }),
            );
        } finally {
            setOpeningDocId(null);
        }
    };

    const docLabel = (type: string) => {
        switch (type) {
            case "invoice":
                return t({ ar: "الفاتورة", en: "Invoice" });
            case "credit_note":
                return t({ ar: "إشعار دائن", en: "Credit note" });
            case "refund_voucher":
                return t({ ar: "سند استرداد", en: "Refund voucher" });
            default:
                return t({ ar: "الفاتورة", en: "Invoice" });
        }
    };

    // Checkout date comes straight from the backend's resolved checkout_at (date
    // part) — already shifted to the next day for overnight bookings. We pair it
    // with check_out_time for display (avoids the UTC offset shifting the clock).
    const checkoutNextDay = booking.checkout_next_day ?? false;
    const checkOutDate = booking.checkout_at
        ? booking.checkout_at.slice(0, 10)
        : checkoutNextDay
            ? addDaysIso(booking.end_date, 1)
            : booking.end_date;
    // The resolved checkout date already reflects the next-day shift, so the
    // date shown here IS the overnight checkout day — no extra "(next day)" note.
    const checkOutValue = formatDateTime(
        checkOutDate,
        booking.check_out_time,
        locale,
    );

    // Native sheet presented ABOVE this screen — this stays mounted underneath.
    const onSupport = () =>
        router.push({
            pathname: "/support",
            params: {
                bookingRef: booking.reference,
                role: "guest",
                userPhone: user?.phone ? `0${user.phone}` : "",
            },
        });

    // Directions: the backend only attaches place.location_url once the booking
    // is confirmed/completed, so the button shows only when the venue is known.
    const directionsUrl = place?.location_url ?? null;
    const openDirections = () => {
        if (directionsUrl) Linking.openURL(directionsUrl).catch(() => {});
    };

    // Share the booking as a friendly invite: title, location, dates, and the
    // map link when available.
    const onShareBooking = () => {
        const message = [
            t({ ar: `انضمّوا إليّ في «${title}» 🎉`, en: `Join me at ${title} 🎉` }),
            location,
            `${t({ ar: "الوصول", en: "Check-in" })}: ${formatDateTime(booking.start_date, booking.check_in_time, locale)}`,
            `${t({ ar: "المغادرة", en: "Check-out" })}: ${checkOutValue}`,
            directionsUrl,
        ]
            .filter(Boolean)
            .join("\n");
        shareText(message, title);
    };

    const openLeaveReview = () =>
        router.push({
            pathname: "/leave-review",
            params: { bookingId: booking!.id },
        });

    const onDeleteReview = async () => {
        if (!review) return;
        setDeleteError(null);
        try {
            await deleteReview(review.id);
            setReview(null);
            setCanReview(true);
        } catch (e) {
            setDeleteError(
                e instanceof ApiError
                    ? e.message
                    : t({ ar: "تعذّر حذف التقييم.", en: "Couldn't delete the review." }),
            );
        }
    };

    // Same confirm flow as the cancel-payment modal (shared /confirm form sheet).
    const confirmDeleteReview = () => {
        setConfirm({
            title: t({ ar: "حذف التقييم؟", en: "Delete review?" }),
            message: t({
                ar: "سيُحذف تقييمك ويمكنك إضافة تقييم جديد لاحقاً.",
                en: "Your review will be removed. You can leave a new one later.",
            }),
            confirmLabel: t({ ar: "حذف", en: "Delete" }),
            cancelLabel: t({ ar: "إلغاء", en: "Cancel" }),
            destructive: true,
            onConfirm: onDeleteReview,
        });
        router.push("/confirm");
    };

    const reviewStatusView = (s: ReviewApiStatus) => {
        switch (s) {
            case "published":
                return { label: t({ ar: "منشور", en: "Published" }), bg: "#E7F8EE", fg: "#15803D" };
            case "blocked":
                return { label: t({ ar: "محذوف", en: "Removed" }), bg: "#FEE4E2", fg: "#B42318" };
            default:
                return {
                    label: t({ ar: "قيد المراجعة", en: "Pending review" }),
                    bg: "#FEF3C7",
                    fg: "#B45309",
                };
        }
    };

    const sv = review ? reviewStatusView(review.status) : null;
    // Show the review block on completed stays (or whenever a review exists).
    const showReview = review !== null || canReview;

    const Row = ({ label, value }: { label: string; value: string }) => (
        <View
            style={[
                styles.row,
                { flexDirection: "row" },
            ]}
        >
            <ThemedText
                style={[
                    styles.rowLabel,
                    { fontFamily: fontFamilyFor("regular", locale) },
                ]}
            >
                {label}
            </ThemedText>
            <ThemedText
                style={[
                    styles.rowValue,
                    {
                        fontFamily: fontFamilyFor("medium", locale),
                        textAlign: "right",
                    },
                ]}
            >
                {value}
            </ThemedText>
        </View>
    );

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <PressableScale
                        onPress={() => router.back()}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.closeBtn}
                    >
                        <IconSymbol
                            name="xmark"
                            size={18}
                            color={TEXT_PRIMARY}
                        />
                    </PressableScale>
                    <View style={styles.headerActions}>
                        <PressableScale
                            onPress={onShareBooking}
                            scaleTo={0.88}
                            haptic="select"
                            style={styles.shareBtn}
                        >
                            <ShareIcon
                                size={17}
                                stroke={TEXT_PRIMARY}
                                strokeWidth={1.9}
                            />
                        </PressableScale>
                        <PressableScale
                            onPress={onSupport}
                            scaleTo={0.95}
                            haptic="select"
                            style={styles.supportBtn}
                        >
                            <SupportIcon
                                size={18}
                                color="#FFFFFF"
                                strokeWidth={1.7}
                            />
                            <ThemedText
                                style={[
                                    styles.supportText,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {t({ ar: "الدعم", en: "Support" })}
                            </ThemedText>
                        </PressableScale>
                    </View>
                </View>
            </SafeAreaView>

            <ScrollView
                style={styles.flex}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    (payable || (directionsUrl && !isCompleted)) &&
                        styles.scrollWithPay,
                ]}
            >
                {/* User-friendly reference, on top above the image. */}
                <View
                    style={[
                        styles.refTop,
                        { flexDirection: "row" },
                    ]}
                >
                    <ThemedText
                        style={[
                            styles.refTopLabel,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({ ar: "رقم الحجز", en: "Booking ref" })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.refTopValue,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {booking.reference}
                    </ThemedText>
                </View>

                <Image
                    source={{ uri: place?.cover_photo_url ?? undefined }}
                    style={styles.cover}
                    contentFit="cover"
                    transition={200}
                />

                <View style={styles.titleBlock}>
                    <View
                        style={[
                            styles.titleRow,
                            { flexDirection: "row" },
                        ]}
                    >
                        <ThemedText
                            style={[
                                styles.title,
                                {
                                    fontFamily: fontFamilyFor("bold", locale),
                                    textAlign: align,
                                    writingDirection: wd,
                                },
                            ]}
                        >
                            {title}
                        </ThemedText>
                        <View
                            style={[
                                styles.statusChip,
                                { backgroundColor: status.bg },
                            ]}
                        >
                            <ThemedText
                                style={[
                                    styles.statusChipText,
                                    {
                                        color: status.fg,
                                        fontFamily: fontFamilyFor(
                                            "bold",
                                            locale,
                                        ),
                                    },
                                ]}
                            >
                                {t(status.label)}
                            </ThemedText>
                        </View>
                        {phase === "ongoing" || phase === "upcoming" ? (
                            <View
                                style={[
                                    styles.phaseChip,
                                    {
                                        backgroundColor:
                                            phase === "ongoing"
                                                ? ONGOING_BG
                                                : UPCOMING_BG,
                                    },
                                ]}
                            >
                                <LiveDot
                                    color={
                                        phase === "ongoing"
                                            ? ONGOING_DOT
                                            : UPCOMING_DOT
                                    }
                                    pulse={phase === "ongoing"}
                                />
                                <ThemedText
                                    style={[
                                        styles.statusChipText,
                                        {
                                            color:
                                                phase === "ongoing"
                                                    ? ONGOING_FG
                                                    : UPCOMING_FG,
                                            fontFamily: fontFamilyFor(
                                                "bold",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {phase === "ongoing"
                                        ? t({ ar: "جارٍ الآن", en: "Ongoing" })
                                        : t({ ar: "قادم", en: "Upcoming" })}
                                </ThemedText>
                            </View>
                        ) : null}
                    </View>
                    <ThemedText
                        style={[
                            styles.location,
                            {
                                fontFamily: fontFamilyFor("regular", locale),
                                textAlign: align,
                                writingDirection: wd,
                            },
                        ]}
                    >
                        {location}
                    </ThemedText>
                </View>

                {isPending ? (
                    <View style={styles.timerWrap}>
                        <CircularTimer
                            progress={progress}
                            label={expiry.expired ? "0:00" : expiry.label}
                            caption={
                                expiry.expired
                                    ? t({ ar: "انتهت المهلة", en: "Expired" })
                                    : t({ ar: "للدفع", en: "to pay" })
                            }
                            color={expiry.expired ? "#9CA3AF" : "#F59E0B"}
                            fontFamily={fontFamilyFor("bold", locale)}
                            captionFontFamily={fontFamilyFor("medium", locale)}
                        />
                    </View>
                ) : null}

                {phase === "ongoing" || phase === "upcoming" ? (
                    <BookingPhaseTimer
                        phase={phase}
                        targetIso={phaseTargetIso}
                        locale={locale}
                    />
                ) : null}

                <View style={styles.card}>
                    <Row
                        label={t({ ar: "الوصول", en: "Check-in" })}
                        value={formatDateTime(booking.start_date, booking.check_in_time, locale)}
                    />
                    <View style={styles.divider} />
                    <Row
                        label={t({ ar: "المغادرة", en: "Check-out" })}
                        value={checkOutValue}
                    />
                    <View style={styles.divider} />
                    <Row
                        label={t({ ar: "المدة", en: "Duration" })}
                        value={`${days} ${t({ ar: days === 1 ? "يوم" : "أيام", en: days === 1 ? "day" : "days" })}`}
                    />
                    <View style={styles.divider} />
                    <Row
                        label={t({ ar: "الضيوف", en: "Guests" })}
                        value={`${booking.guests ?? 0} ${t({ ar: "ضيف", en: "guests" })}`}
                    />
                </View>

                <View style={styles.card}>
                    <Row
                        label={t({ ar: "الإجمالي الفرعي", en: "Subtotal" })}
                        value={formatSar(p.subtotal)}
                    />
                    {p.discount ? (
                        <>
                            <View style={styles.divider} />
                            <Row
                                label={`${t({ ar: "خصم", en: "Promo" })}${p.promo_code ? ` · ${p.promo_code}` : ""}`}
                                value={`− ${formatSar(p.discount)}`}
                            />
                            <View style={styles.divider} />
                            <Row
                                label={t({ ar: "بعد الخصم", en: "After discount" })}
                                value={formatSar(Math.round((p.subtotal - p.discount) * 100) / 100)}
                            />
                        </>
                    ) : null}
                    <View style={styles.divider} />
                    <Row
                        label={`${t({ ar: "ضريبة القيمة المضافة", en: "VAT" })} (${p.vat_percentage}%)`}
                        value={formatSar(p.vat)}
                    />
                    <View style={styles.divider} />
                    <View
                        style={[
                            styles.row,
                            { flexDirection: "row" },
                        ]}
                    >
                        <ThemedText
                            style={[
                                styles.totalLabel,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "الإجمالي", en: "Total" })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.totalValue,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {formatSar(p.total)}
                        </ThemedText>
                    </View>
                </View>

                {refund && refund.refunded ? (
                    <View style={styles.refundCard}>
                        <ThemedText
                            style={[
                                styles.refundHeading,
                                {
                                    fontFamily: fontFamilyFor("bold", locale),
                                    textAlign: align,
                                    writingDirection: wd,
                                },
                            ]}
                        >
                            {t({ ar: "تم استرداد المبلغ", en: "Refund issued" })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.refundBody,
                                {
                                    fontFamily: fontFamilyFor("regular", locale),
                                    textAlign: align,
                                    writingDirection: wd,
                                },
                            ]}
                        >
                            {t({
                                ar: `تم استرداد ${formatSar(refund.amount)} إلى بطاقتك.`,
                                en: `${formatSar(refund.amount)} was refunded to your card.`,
                            })}
                        </ThemedText>
                    </View>
                ) : null}

                {docs.length > 0 ? (
                    <View style={styles.docsCard}>
                        <ThemedText
                            style={[
                                styles.docsHeading,
                                {
                                    fontFamily: fontFamilyFor("bold", locale),
                                    textAlign: align,
                                    writingDirection: wd,
                                },
                            ]}
                        >
                            {t({ ar: "المستندات المالية", en: "Documents" })}
                        </ThemedText>
                        {docs.map((doc) => {
                            const opening = openingDocId === doc.id;
                            return (
                                <PressableScale
                                    key={doc.id}
                                    onPress={() => openDoc(doc)}
                                    disabled={!doc.has_pdf || opening}
                                    scaleTo={0.98}
                                    haptic="select"
                                    style={[
                                        styles.attachment,
                                        {
                                            flexDirection: isRTL
                                                ? "row-reverse"
                                                : "row",
                                        },
                                        !doc.has_pdf && styles.attachmentDisabled,
                                    ]}
                                >
                                    <View style={styles.attachmentIcon}>
                                        {opening ? (
                                            <Spinner
                                                size={18}
                                                color={TEXT_PRIMARY}
                                                trackColor="rgba(0,0,0,0.12)"
                                            />
                                        ) : (
                                            <FileIcon
                                                size={20}
                                                stroke={TEXT_PRIMARY}
                                                strokeWidth={1.9}
                                            />
                                        )}
                                    </View>
                                    <View style={styles.attachmentText}>
                                        <ThemedText
                                            numberOfLines={1}
                                            style={[
                                                styles.attachmentTitle,
                                                {
                                                    fontFamily: fontFamilyFor("bold", locale),
                                                    textAlign: align,
                                                    writingDirection: wd,
                                                },
                                            ]}
                                        >
                                            {docLabel(doc.document_type)}
                                        </ThemedText>
                                        <ThemedText
                                            numberOfLines={1}
                                            style={[
                                                styles.attachmentSub,
                                                {
                                                    fontFamily: fontFamilyFor("regular", locale),
                                                    textAlign: align,
                                                    writingDirection: wd,
                                                },
                                            ]}
                                        >
                                            {doc.has_pdf
                                                ? t({ ar: "PDF · اضغط للعرض", en: "PDF · Tap to view" })
                                                : t({ ar: "قيد الإصدار", en: "Preparing" })}
                                        </ThemedText>
                                    </View>
                                </PressableScale>
                            );
                        })}
                        {docError ? (
                            <ThemedText
                                style={[
                                    styles.docError,
                                    {
                                        fontFamily: fontFamilyFor("medium", locale),
                                        textAlign: align,
                                        writingDirection: wd,
                                    },
                                ]}
                            >
                                {docError}
                            </ThemedText>
                        ) : null}
                    </View>
                ) : null}

                {showReview ? (
                    <View style={styles.reviewCard}>
                        <ThemedText
                            style={[
                                styles.reviewHeading,
                                {
                                    fontFamily: fontFamilyFor("bold", locale),
                                    textAlign: align,
                                    writingDirection: wd,
                                },
                            ]}
                        >
                            {t({ ar: "تقييمك", en: "Your review" })}
                        </ThemedText>

                        {review && sv ? (
                            <View style={styles.reviewBody}>
                                <View
                                    style={[
                                        styles.reviewTopRow,
                                        { flexDirection: "row" },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.starsRow,
                                            { flexDirection: "row" },
                                        ]}
                                    >
                                        {[0, 1, 2, 3, 4].map((i) => (
                                            <StarIcon
                                                key={i}
                                                size={18}
                                                color={i < review.rate ? STAR_ON : STAR_OFF}
                                            />
                                        ))}
                                    </View>
                                    <View style={[styles.statusChip, { backgroundColor: sv.bg }]}>
                                        <ThemedText
                                            style={[
                                                styles.statusChipText,
                                                { color: sv.fg, fontFamily: fontFamilyFor("bold", locale) },
                                            ]}
                                        >
                                            {sv.label}
                                        </ThemedText>
                                    </View>
                                </View>

                                {review.comment ? (
                                    <ThemedText
                                        style={[
                                            styles.reviewComment,
                                            {
                                                fontFamily: fontFamilyFor("regular", locale),
                                                textAlign: align,
                                                writingDirection: wd,
                                            },
                                        ]}
                                    >
                                        {review.comment}
                                    </ThemedText>
                                ) : null}

                                {review.status === "under_review" ? (
                                    <ThemedText
                                        style={[
                                            styles.reviewNote,
                                            {
                                                fontFamily: fontFamilyFor("regular", locale),
                                                textAlign: align,
                                                writingDirection: wd,
                                            },
                                        ]}
                                    >
                                        {t({
                                            ar: "تقييمك بانتظار الموافقة قبل ظهوره للعامة.",
                                            en: "Your review is pending approval before it appears publicly.",
                                        })}
                                    </ThemedText>
                                ) : review.status === "blocked" ? (
                                    <ThemedText
                                        style={[
                                            styles.reviewNote,
                                            {
                                                fontFamily: fontFamilyFor("regular", locale),
                                                textAlign: align,
                                                writingDirection: wd,
                                            },
                                        ]}
                                    >
                                        {t({
                                            ar: "تمت إزالة هذا التقييم ولا يمكن تعديله.",
                                            en: "This review was removed and can't be changed.",
                                        })}
                                    </ThemedText>
                                ) : null}

                                {deleteError ? (
                                    <ThemedText
                                        style={[
                                            styles.reviewError,
                                            { fontFamily: fontFamilyFor("medium", locale), textAlign: align },
                                        ]}
                                    >
                                        {deleteError}
                                    </ThemedText>
                                ) : null}

                                {review.status !== "blocked" ? (
                                    <PressableScale
                                        onPress={confirmDeleteReview}
                                        scaleTo={0.97}
                                        haptic="select"
                                        style={[
                                            styles.deleteBtn,
                                            { alignSelf: "flex-start" },
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.deleteText,
                                                { fontFamily: fontFamilyFor("bold", locale) },
                                            ]}
                                        >
                                            {t({ ar: "حذف التقييم", en: "Delete review" })}
                                        </ThemedText>
                                    </PressableScale>
                                ) : null}
                            </View>
                        ) : (
                            <PressableScale
                                onPress={openLeaveReview}
                                scaleTo={0.97}
                                haptic="forward"
                                style={styles.leaveBtn}
                            >
                                <ThemedText
                                    style={[
                                        styles.leaveBtnText,
                                        { fontFamily: fontFamilyFor("bold", locale) },
                                    ]}
                                >
                                    {t({ ar: "أضف تقييمك", en: "Leave a review" })}
                                </ThemedText>
                            </PressableScale>
                        )}
                    </View>
                ) : null}
            </ScrollView>

            {payable ? (
                <SafeAreaView edges={["bottom"]} style={styles.payBar}>
                    {/* Payment summary above the CTA, like the confirmation page. */}
                    <View
                        style={[
                            styles.paySummary,
                            { flexDirection: "row" },
                        ]}
                    >
                        <ThemedText
                            style={[
                                styles.paySummaryLabel,
                                { fontFamily: fontFamilyFor("medium", locale) },
                            ]}
                        >
                            {t({ ar: "الإجمالي", en: "Total" })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.paySummaryValue,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {formatSar(p.total)}
                        </ThemedText>
                    </View>
                    <PressableScale
                        onPress={completePayment}
                        scaleTo={0.97}
                        haptic="forward"
                        style={styles.payBtn}
                    >
                        <ThemedText
                            style={[
                                styles.payBtnText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "ادفع الآن", en: "Pay now" })}
                        </ThemedText>
                    </PressableScale>
                </SafeAreaView>
            ) : null}

            {!payable && directionsUrl && !isCompleted ? (
                <SafeAreaView edges={["bottom"]} style={styles.directionsBar}>
                    <PressableScale
                        onPress={openDirections}
                        scaleTo={0.97}
                        haptic="select"
                        style={styles.directionsBtnFull}
                    >
                        <LocationPinIcon
                            size={18}
                            color="#FFFFFF"
                            strokeWidth={1.9}
                        />
                        <ThemedText
                            style={[
                                styles.directionsBtnFullText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "الاتجاهات", en: "Open location" })}
                        </ThemedText>
                    </PressableScale>
                </SafeAreaView>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    flex: { flex: 1 },
    headerSafe: {
        backgroundColor: "#FFFFFF",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER,
    },
    header: {
        paddingHorizontal: Spacing[4],
        paddingTop: Spacing[4],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderCurve: "continuous",
        backgroundColor: "rgba(255, 255, 255, 0.9)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 3,
    },
    supportBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#000000",
    },
    supportText: { fontSize: 14, lineHeight: 18, color: "#FFFFFF" },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
    },
    shareBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderCurve: "continuous",
        backgroundColor: "rgba(255, 255, 255, 0.9)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 3,
    },

    scroll: {
        padding: Spacing[5],
        gap: Spacing[4],
        paddingBottom: Spacing[12],
    },
    scrollWithPay: { paddingBottom: Spacing[20] },

    timerWrap: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: Spacing[2],
    },

    payBar: {
        backgroundColor: "#FFFFFF",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: DIVIDER,
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
        gap: Spacing[3],
    },
    paySummary: {
        alignItems: "center",
        justifyContent: "space-between",
    },
    paySummaryLabel: { fontSize: 14, lineHeight: 19, color: TEXT_SECONDARY },
    paySummaryValue: { fontSize: 18, lineHeight: 23, color: TEXT_PRIMARY },
    payBtn: {
        height: 54,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        alignItems: "center",
        justifyContent: "center",
    },
    payBtnText: { fontSize: 16, lineHeight: 21, color: "#FFFFFF" },
    cover: {
        width: "100%",
        height: 200,
        borderRadius: Radius.lg,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    titleBlock: { gap: Spacing[1] },
    titleRow: { alignItems: "center", gap: Spacing[2] },
    title: { flex: 1, fontSize: 22, lineHeight: 28, color: TEXT_PRIMARY },
    location: { fontSize: 14, lineHeight: 20, color: TEXT_SECONDARY },
    directionsBar: {
        backgroundColor: "#FFFFFF",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: DIVIDER,
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
    },
    directionsBtnFull: {
        height: 54,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
    },
    directionsBtnFullText: { fontSize: 16, lineHeight: 21, color: "#FFFFFF" },
    statusChip: {
        paddingHorizontal: Spacing[3],
        paddingVertical: 4,
        borderRadius: 999,
    },
    statusChipText: { fontSize: 11, lineHeight: 14 },
    phaseChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: Spacing[3],
        paddingVertical: 4,
        borderRadius: 999,
    },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 3,
    },
    row: {
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: Spacing[3],
        gap: Spacing[3],
    },
    rowLabel: {
        fontSize: 14,
        lineHeight: 19,
        color: TEXT_SECONDARY,
        flexShrink: 1,
    },
    rowValue: {
        fontSize: 14,
        lineHeight: 19,
        color: TEXT_PRIMARY,
        flexShrink: 1,
    },
    totalLabel: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    totalValue: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: DIVIDER },

    refundCard: {
        backgroundColor: "#E7F8EE",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#BBF7D0",
        padding: Spacing[4],
        gap: Spacing[1],
    },
    refundHeading: { fontSize: 14, lineHeight: 19, color: "#15803D" },
    refundBody: { fontSize: 14, lineHeight: 20, color: "#166534" },

    docsCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        padding: Spacing[4],
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 3,
    },
    docsHeading: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    attachment: {
        alignItems: "center",
        gap: Spacing[3],
        padding: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EDEDED",
        backgroundColor: "#FAFAFA",
    },
    attachmentDisabled: { opacity: 0.6 },
    attachmentIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#ECECEC",
        alignItems: "center",
        justifyContent: "center",
    },
    attachmentText: { flex: 1, gap: 2 },
    attachmentTitle: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    attachmentSub: { fontSize: 12, lineHeight: 16, color: TEXT_SECONDARY },
    docError: { fontSize: 13, lineHeight: 18, color: "#C53030" },

    refTop: {
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
    },
    refTopLabel: { fontSize: 13, lineHeight: 17, color: TEXT_SECONDARY },
    refTopValue: {
        fontSize: 15,
        lineHeight: 19,
        color: TEXT_PRIMARY,
        letterSpacing: 0.5,
    },

    reviewCard: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        padding: Spacing[4],
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 3,
    },
    reviewHeading: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    reviewBody: { gap: Spacing[3] },
    reviewTopRow: {
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[2],
    },
    starsRow: { alignItems: "center", gap: 3 },
    reviewComment: { fontSize: 14, lineHeight: 21, color: TEXT_PRIMARY },
    reviewNote: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },
    reviewError: { fontSize: 13, lineHeight: 18, color: "#C53030" },
    deleteBtn: { paddingVertical: Spacing[1] },
    deleteText: { fontSize: 14, lineHeight: 19, color: "#C53030" },
    leaveBtn: {
        height: 50,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        alignItems: "center",
        justifyContent: "center",
    },
    leaveBtnText: { fontSize: 15, lineHeight: 20, color: "#FFFFFF" },
});
