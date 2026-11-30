import { Image } from "expo-image";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { itemImage } from "@/constants/occasion-art";
import { OCCASION_NEED_GROUPS, occasionItemPrice } from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { updateOccasionRequest } from "@/data/occasion-requests-cache";
import {
    getSelectedOccasionRequest,
    setSelectedOccasionRequest,
} from "@/data/selected-occasion-request";
import { useTrackView } from "@/hooks/use-track-view";
import { AnalyticsEvent } from "@/lib/analytics";
import {
    ApiError,
    getOccasionPaymentStatus,
    payOccasionDeposit,
    type ApiOccasionRequest,
} from "@/lib/api";
import {
    formatBookingDate,
    formatInstantDate,
    formatSarLocal,
    formatSarRange,
} from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";
import {
    OCCASION_STEPS,
    isMirroredNotes,
    occasionRequestView,
} from "@/lib/occasion-request-view";

// Flat key → {ar,en} lookup for need chips (requests from the older wizard).
const NEED_LABELS: Record<string, { ar: string; en: string }> = Object.fromEntries(
    OCCASION_NEED_GROUPS.flatMap((g) =>
        g.items.map((o) => [o.key, { ar: o.ar, en: o.en }] as const),
    ),
);

function statusTone(status: string): { bg: string; fg: string } {
    const s = (status || "").toLowerCase();
    if (/(complete|done|closed)/.test(s)) return { bg: "#DCFCE7", fg: "#15803D" };
    if (/(cancel|reject|declin)/.test(s)) return { bg: "#FEE2E2", fg: "#B91C1C" };
    if (/(new|pending)/.test(s)) return { bg: "#FEF3C7", fg: "#B45309" };
    return { bg: "#DBEAFE", fg: "#1D4ED8" };
}

export default function OccasionRequestInfoScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { locale, isRTL } = useLocale();
    const t = useT();

    const [req, setReq] = useState(getSelectedOccasionRequest);
    const [paying, setPaying] = useState(false);
    const [payError, setPayError] = useState<string | null>(null);
    useTrackView(AnalyticsEvent.viewOccasionDetail, !!req);

    const apply = useCallback((next: ApiOccasionRequest) => {
        setReq(next);
        setSelectedOccasionRequest(next);
        updateOccasionRequest(next);
    }, []);

    // Coming back from the payment page (or a late bank confirmation): re-check
    // an unpaid deposit so the screen shows the real state.
    const reqId = req?.id;
    const awaiting = req?.payment_status === "awaiting_deposit";
    useFocusEffect(
        useCallback(() => {
            if (!reqId || !awaiting) return;
            let active = true;
            getOccasionPaymentStatus(reqId)
                .then((next) => active && apply(next))
                .catch(() => {});
            return () => {
                active = false;
            };
        }, [reqId, awaiting, apply]),
    );

    if (!req) return null;

    const payDeposit = async () => {
        if (paying) return;
        setPayError(null);
        setPaying(true);
        const retry = t({
            ar: "تعذّر فتح صفحة الدفع حالياً، حاول مرة ثانية.",
            en: "Couldn't open the payment page right now, please try again.",
        });
        try {
            const next = await payOccasionDeposit(req.id);
            apply(next);
            if (next.payment_status === "awaiting_deposit") {
                if (next.payment_url) {
                    router.push({
                        pathname: "/occasion-pay",
                        params: { id: next.id, paymentUrl: next.payment_url },
                    });
                } else setPayError(retry);
            }
        } catch (e) {
            if (e instanceof ApiError && e.status === 422) {
                getOccasionPaymentStatus(req.id).then(apply).catch(() => {});
            } else setPayError(retry);
        } finally {
            setPaying(false);
        }
    };

    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };

    const v = occasionRequestView(req);
    const title = typeof v.title === "string" ? v.title : t(v.title);
    const tone = statusTone(req.status);

    const venue = req.details?.venue_status;
    const venueLabel =
        venue === "have"
            ? t({ ar: "عندي مكان", en: "I have a place" })
            : venue === "help"
              ? t({ ar: "ساعدونا نلقى مكان", en: "Help us find a place" })
              : null;

    const rows: { label: string; value: string }[] = [
        v.eventDate && {
            label: t({ ar: "تاريخ المناسبة", en: "Occasion date" }),
            value: formatBookingDate(v.eventDate, locale),
        },
        v.guestsLabel && {
            label: t({ ar: "عدد الضيوف", en: "Guests" }),
            value: v.guestsLabel,
        },
        venueLabel && { label: t({ ar: "المكان", en: "Venue" }), value: venueLabel },
        {
            label: t({ ar: "تاريخ الطلب", en: "Requested on" }),
            value: formatInstantDate(req.created_at, locale),
        },
    ].filter((r): r is { label: string; value: string } => !!r);

    // Older-wizard extras: need chips and the guest's own notes.
    const needs = (req.details?.needs ?? []).map((k) => ({
        key: k,
        label: NEED_LABELS[k] ? t(NEED_LABELS[k]) : k,
    }));
    const notes = req.details?.notes?.trim();
    const guestNotes = notes && !isMirroredNotes(notes) ? notes : null;

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <TopGlow color={v.accent} height={420} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    {
                        paddingTop: insets.top + Spacing[2],
                        paddingBottom: insets.bottom + Spacing[10],
                    },
                ]}
            >
                <View style={styles.topRow}>
                    <PressableScale
                        onPress={() => router.back()}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.backBtn}
                    >
                        <IconSymbol
                            name={isRTL ? "chevron.right" : "chevron.left"}
                            size={20}
                            color={Colors.light.text}
                        />
                    </PressableScale>
                </View>

                {/* Hero */}
                <View style={styles.hero}>
                    {v.image ? (
                        <Image source={v.image} style={styles.heroImage} contentFit="contain" />
                    ) : (
                        <ThemedText style={styles.heroEmoji}>🎉</ThemedText>
                    )}
                    <ThemedText style={[styles.title, { fontFamily: font("bold") }]}>
                        {title}
                    </ThemedText>
                    <View style={[styles.statusChip, { backgroundColor: tone.bg }]}>
                        <ThemedText
                            style={[styles.statusText, { color: tone.fg, fontFamily: font("bold") }]}
                        >
                            {req.status_label}
                        </ThemedText>
                    </View>
                </View>

                {/* Steps */}
                {v.canceled ? (
                    <View style={styles.cancelCard}>
                        <ThemedText style={[styles.cancelTitle, rtlText, { fontFamily: font("bold") }]}>
                            {t({ ar: "تم إلغاء المناسبة", en: "This occasion was cancelled" })}
                        </ThemedText>
                    </View>
                ) : (
                    <View style={styles.card}>
                        <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                            {t({ ar: "مراحل مناسبتك", en: "Your occasion's progress" })}
                        </ThemedText>
                        <View>
                            {OCCASION_STEPS.map((step, i) => {
                                if (!v.hasPayment && step.key === "deposit") return null;
                                const done = i < v.current;
                                const active = i === v.current;
                                const last = i === OCCASION_STEPS.length - 1;
                                return (
                                    <View key={step.key} style={styles.step}>
                                        <View style={styles.rail}>
                                            <View
                                                style={[
                                                    styles.dot,
                                                    done && { backgroundColor: v.accent, borderColor: v.accent },
                                                    active && { borderColor: v.accent },
                                                ]}
                                            >
                                                {done ? (
                                                    <IconSymbol name="checkmark" size={13} color="#FFFFFF" />
                                                ) : active ? (
                                                    <View style={[styles.dotInner, { backgroundColor: v.accent }]} />
                                                ) : null}
                                            </View>
                                            {!last ? (
                                                <View
                                                    style={[
                                                        styles.line,
                                                        done && { backgroundColor: v.accent },
                                                    ]}
                                                />
                                            ) : null}
                                        </View>
                                        <View style={[styles.stepText, !last && styles.stepGap]}>
                                            <ThemedText
                                                style={[
                                                    styles.stepTitle,
                                                    rtlText,
                                                    { fontFamily: font(done || active ? "bold" : "medium") },
                                                    !done && !active && styles.muted,
                                                ]}
                                            >
                                                {t(step.title)}
                                            </ThemedText>
                                            {active ? (
                                                <ThemedText
                                                    style={[styles.stepBody, rtlText, { fontFamily: font("regular") }]}
                                                >
                                                    {t(step.body)}
                                                </ThemedText>
                                            ) : null}
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                )}

                {/* Details */}
                <View style={styles.card}>
                    <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                        {t({ ar: "التفاصيل", en: "Details" })}
                    </ThemedText>
                    {v.theme ? (
                        <View style={styles.row}>
                            <ThemedText style={[styles.rowLabel, { fontFamily: font("regular") }]}>
                                {t({ ar: "ثيم الألوان", en: "Colour theme" })}
                            </ThemedText>
                            <View style={styles.themeValue}>
                                <View style={styles.swatches}>
                                    {v.theme.colors.map((c, i) => (
                                        <View
                                            key={c + i}
                                            style={[
                                                styles.swatch,
                                                i > 0 && styles.swatchOverlap,
                                                { backgroundColor: c, zIndex: 4 - i },
                                            ]}
                                        />
                                    ))}
                                </View>
                                <ThemedText style={[styles.rowValue, { fontFamily: font("medium") }]}>
                                    {t(v.theme)}
                                </ThemedText>
                            </View>
                        </View>
                    ) : null}
                    {rows.map((r, i) => (
                        <View key={i} style={[styles.row, (i > 0 || v.theme) && styles.rowDivider]}>
                            <ThemedText style={[styles.rowLabel, { fontFamily: font("regular") }]}>
                                {r.label}
                            </ThemedText>
                            <ThemedText
                                numberOfLines={1}
                                style={[styles.rowValue, { fontFamily: font("medium") }]}
                            >
                                {r.value}
                            </ThemedText>
                        </View>
                    ))}
                </View>

                {/* Pieces */}
                {v.items.length > 0 ? (
                    <View style={styles.card}>
                        <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                            {t({ ar: "القطع المختارة", en: "Chosen pieces" })}
                        </ThemedText>
                        {v.items.map((item, i) => {
                            const p = occasionItemPrice(item, v.guestsLabel?.replace("–", "-"));
                            return (
                                <View key={item.key} style={[styles.piece, i > 0 && styles.rowDivider]}>
                                    <View style={styles.pieceThumb}>
                                        <Image
                                            source={itemImage(item.key, v.theme?.key)}
                                            style={styles.pieceImage}
                                            contentFit="contain"
                                        />
                                    </View>
                                    <View style={styles.pieceText}>
                                        <ThemedText
                                            numberOfLines={1}
                                            style={[styles.pieceName, rtlText, { fontFamily: font("bold") }]}
                                        >
                                            {t(item)}
                                        </ThemedText>
                                        <ThemedText
                                            style={[styles.piecePrice, rtlText, { fontFamily: font("regular") }]}
                                        >
                                            {formatSarRange(p.min, p.max, locale)}
                                        </ThemedText>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                ) : null}

                {/* Payment (none on requests from before deposits existed) */}
                {v.hasPayment ? (
                    <View style={styles.card}>
                        <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                            {t({ ar: "الدفع", en: "Payment" })}
                        </ThemedText>
                        {v.estimate ? (
                            <View style={styles.row}>
                                <ThemedText style={[styles.rowLabel, { fontFamily: font("regular") }]}>
                                    {t({ ar: "التكلفة التقديرية", en: "Estimated cost" })}
                                </ThemedText>
                                <ThemedText style={[styles.rowValue, { fontFamily: font("medium") }]}>
                                    {formatSarRange(v.estimate.min, v.estimate.max, locale)}
                                </ThemedText>
                            </View>
                        ) : null}
                        {req.final_price != null ? (
                            <View style={[styles.row, styles.rowDivider]}>
                                <ThemedText style={[styles.rowLabel, { fontFamily: font("regular") }]}>
                                    {t({ ar: "السعر النهائي", en: "Final price" })}
                                </ThemedText>
                                <ThemedText style={[styles.rowValue, { fontFamily: font("bold") }]}>
                                    {formatSarLocal(req.final_price, locale)}
                                </ThemedText>
                            </View>
                        ) : null}
                        <View style={[styles.row, (v.estimate || req.final_price != null) && styles.rowDivider]}>
                            <ThemedText style={[styles.rowLabel, { fontFamily: font("regular") }]}>
                                {t({ ar: "العربون", en: "Deposit" })}
                            </ThemedText>
                            <View style={styles.themeValue}>
                                <View
                                    style={[
                                        styles.payChip,
                                        v.awaitingDeposit ? styles.payChipDue : v.depositPaid ? styles.payChipPaid : styles.payChipMuted,
                                    ]}
                                >
                                    <ThemedText
                                        style={[
                                            styles.payChipText,
                                            { fontFamily: font("bold") },
                                            v.awaitingDeposit ? styles.payChipDueText : v.depositPaid ? styles.payChipPaidText : styles.payChipMutedText,
                                        ]}
                                    >
                                        {req.payment_status_label ?? ""}
                                    </ThemedText>
                                </View>
                                {v.deposit != null ? (
                                    <ThemedText style={[styles.rowValue, { fontFamily: font("bold") }]}>
                                        {formatSarLocal(v.deposit, locale)}
                                    </ThemedText>
                                ) : null}
                            </View>
                        </View>
                        {v.awaitingDeposit ? (
                            <>
                                <PressableScale
                                    onPress={payDeposit}
                                    disabled={paying}
                                    scaleTo={0.97}
                                    haptic="forward"
                                    style={styles.payBtn}
                                >
                                    {paying ? (
                                        <Spinner size={20} color="#FFFFFF" trackColor="rgba(255,255,255,0.25)" />
                                    ) : (
                                        <View style={styles.payBtnInner}>
                                            <IconSymbol name="lock.fill" size={14} color="#FFFFFF" />
                                            <ThemedText style={[styles.payBtnText, { fontFamily: font("bold") }]}>
                                                {t({ ar: "ادفع العربون", en: "Pay deposit" })}
                                                {v.deposit != null ? ` · ${formatSarLocal(v.deposit, locale)}` : ""}
                                            </ThemedText>
                                        </View>
                                    )}
                                </PressableScale>
                                {payError ? (
                                    <ThemedText style={[styles.payError, rtlText, { fontFamily: font("medium") }]}>
                                        {payError}
                                    </ThemedText>
                                ) : null}
                            </>
                        ) : null}
                        <ThemedText style={[styles.note, rtlText, { fontFamily: font("regular") }]}>
                            {req.payment_status === "refunded"
                                ? t({
                                      ar: "رجّعنا لك العربون كامل. قد يأخذ كم يوم عمل حسب البنك.",
                                      en: "We refunded your full deposit. It can take a few business days depending on your bank.",
                                  })
                                : t({
                                      ar: "العربون مسترد 100% قبل اعتماد التصميم، وينخصم من المبلغ النهائي.",
                                      en: "The deposit is 100% refundable before you approve the design, and is deducted from the final amount.",
                                  })}
                        </ThemedText>
                    </View>
                ) : null}

                {/* Older-wizard extras */}
                {needs.length > 0 || guestNotes ? (
                    <View style={styles.card}>
                        {needs.length > 0 ? (
                            <>
                                <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                                    {t({ ar: "الخدمات المطلوبة", en: "Requested services" })}
                                </ThemedText>
                                <View style={styles.chips}>
                                    {needs.map((c) => (
                                        <View key={c.key} style={styles.chip}>
                                            <ThemedText style={[styles.chipText, { fontFamily: font("medium") }]}>
                                                {c.label}
                                            </ThemedText>
                                        </View>
                                    ))}
                                </View>
                            </>
                        ) : null}
                        {guestNotes ? (
                            <>
                                <ThemedText style={[styles.cardTitle, rtlText, { fontFamily: font("bold") }]}>
                                    {t({ ar: "ملاحظاتك", en: "Your notes" })}
                                </ThemedText>
                                <ThemedText style={[styles.note, rtlText, { fontFamily: font("regular") }]}>
                                    {guestNotes}
                                </ThemedText>
                            </>
                        ) : null}
                    </View>
                ) : null}
            </ScrollView>
        </View>
    );
}

const cardShadow = Platform.select({
    ios: {
        shadowColor: "#7A3A33",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
    },
    android: { elevation: 3 },
});

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#FFFFFF" },
    scroll: { paddingHorizontal: Spacing[5], gap: Spacing[4] },
    topRow: { flexDirection: "row" },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255, 255, 255, 0.7)",
    },

    hero: { alignItems: "center", gap: Spacing[2], marginBottom: Spacing[2] },
    heroImage: { width: 150, height: 150 },
    heroEmoji: { fontSize: 64, lineHeight: 76 },
    title: { fontSize: 22, lineHeight: 30, color: Colors.light.text, textAlign: "center" },
    statusChip: {
        paddingHorizontal: Spacing[3],
        paddingVertical: 4,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    statusText: { fontSize: 12, lineHeight: 16 },

    card: {
        padding: Spacing[4],
        gap: Spacing[3],
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    cardTitle: { fontSize: 16, lineHeight: 22, color: Colors.light.text },

    step: { flexDirection: "row", gap: Spacing[3] },
    rail: { alignItems: "center", width: 24 },
    dot: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: "#E2E2E2",
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
    },
    dotInner: { width: 10, height: 10, borderRadius: 5 },
    line: { flex: 1, width: 2, minHeight: 14, backgroundColor: "#ECECEC", marginVertical: 2 },
    stepText: { flex: 1, paddingTop: 2, gap: 2 },
    stepGap: { paddingBottom: Spacing[4] },
    stepTitle: { fontSize: 14, lineHeight: 20, color: Colors.light.text },
    stepBody: { fontSize: 13, lineHeight: 19, color: "#6A6A6A" },
    muted: { color: "#A0A0A0" },

    cancelCard: {
        padding: Spacing[4],
        gap: Spacing[1],
        borderRadius: 20,
        borderCurve: "continuous",
        backgroundColor: "#FEF2F2",
    },
    cancelTitle: { fontSize: 15, lineHeight: 21, color: "#B91C1C" },

    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    rowDivider: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "#EFEFEF",
        paddingTop: Spacing[3],
    },
    rowLabel: { fontSize: 14, lineHeight: 20, color: "#6A6A6A" },
    rowValue: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: Colors.light.text },
    themeValue: { flexDirection: "row", alignItems: "center", gap: Spacing[2] },
    swatches: { flexDirection: "row" },
    swatch: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 1.5,
        borderColor: "#FFFFFF",
    },
    swatchOverlap: { marginStart: -6 },

    piece: { flexDirection: "row", alignItems: "center", gap: Spacing[3] },
    pieceThumb: {
        width: 56,
        height: 56,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#FAF7F2",
        alignItems: "center",
        justifyContent: "center",
    },
    pieceImage: { width: 50, height: 50 },
    pieceText: { flex: 1, gap: 1 },
    pieceName: { fontSize: 14, lineHeight: 20, color: Colors.light.text },
    piecePrice: { fontSize: 13, lineHeight: 18, color: "#6A6A6A" },

    payChip: { paddingHorizontal: Spacing[2], paddingVertical: 2, borderRadius: 999 },
    payChipPaid: { backgroundColor: "#E9F6EE" },
    payChipDue: { backgroundColor: "#FEF3C7" },
    payChipMuted: { backgroundColor: "#F1F1F1" },
    payChipMutedText: { color: "#555555" },
    payChipText: { fontSize: 11, lineHeight: 15 },
    payBtn: {
        minHeight: 50,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: "#111111",
    },
    payBtnInner: { flexDirection: "row", alignItems: "center", gap: Spacing[2] },
    payBtnText: { color: "#FFFFFF", fontSize: 15, lineHeight: 20 },
    payError: { fontSize: 13, lineHeight: 19, color: "#C62828" },
    payChipPaidText: { color: "#2E7D4F" },
    payChipDueText: { color: "#B45309" },
    note: { fontSize: 12, lineHeight: 18, color: "#8A8A8A" },

    chips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[2] },
    chip: {
        paddingHorizontal: Spacing[3],
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: "#F4F4F4",
    },
    chipText: { fontSize: 13, lineHeight: 18, color: Colors.light.text },
});
