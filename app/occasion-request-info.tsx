import { Stack, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { OCCASION_NEED_GROUPS, OCCASION_TYPES } from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { getSelectedOccasionRequest } from "@/data/selected-occasion-request";
import { useTrackView } from "@/hooks/use-track-view";
import { AnalyticsEvent } from "@/lib/analytics";
import { formatInstantDate, toLocaleDigits } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

// Flat key → {ar,en} lookup for need chips.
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
    const { locale, isRTL } = useLocale();
    const t = useT();

    const req = getSelectedOccasionRequest();
    useTrackView(AnalyticsEvent.viewOccasionDetail, !!req);
    if (!req) return null;

    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };

    const typeDef = OCCASION_TYPES.find((o) => o.key === req.occasion_type);
    const title =
        req.occasion_type === "other"
            ? req.details?.occasion_type_other?.trim() ||
              t({ ar: "مناسبة أخرى", en: "Other occasion" })
            : typeDef
              ? t({ ar: typeDef.ar, en: typeDef.en })
              : req.occasion_type;

    const guests = req.details?.guests;
    const needs = req.details?.needs ?? [];
    const needsOther = req.details?.needs_other?.trim();
    const notes = req.details?.notes?.trim();
    const venue = req.details?.venue_status;
    const venueLabel =
        venue === "have"
            ? t({ ar: "لديّ مكان بالفعل", en: "I already have a place" })
            : venue === "help"
              ? t({ ar: "أحتاج مساعدة في إيجاد مكان", en: "Help finding a place" })
              : null;

    const tone = statusTone(req.status);

    // Localized need chips (fall back to the raw key if it isn't in our list).
    const needChips = needs.map((k) => ({
        key: k,
        label: NEED_LABELS[k] ? t(NEED_LABELS[k]) : k,
    }));

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
                <View style={styles.header}>
                    <PressableScale
                        onPress={() => router.back()}
                        scaleTo={0.88}
                        haptic="back"
                        style={styles.closeBtn}
                    >
                        <IconSymbol name="xmark" size={18} color={Colors.light.text} />
                    </PressableScale>
                    <View style={styles.titleSlot} pointerEvents="none">
                        <ThemedText
                            style={[
                                styles.headerTitle,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "تفاصيل الطلب", en: "Request details" })}
                        </ThemedText>
                    </View>
                </View>

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scroll}
                >
                    {/* Title + status */}
                    <View style={styles.top}>
                        <ThemedText
                            style={[
                                styles.occasionTitle,
                                rtlText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {title}
                        </ThemedText>
                        <View
                            style={[styles.statusChip, { backgroundColor: tone.bg }]}
                        >
                            <ThemedText
                                style={[
                                    styles.statusText,
                                    {
                                        color: tone.fg,
                                        fontFamily: fontFamilyFor("bold", locale),
                                    },
                                ]}
                            >
                                {req.status_label}
                            </ThemedText>
                        </View>
                        <ThemedText
                            style={[
                                styles.requestedOn,
                                rtlText,
                                { fontFamily: fontFamilyFor("regular", locale) },
                            ]}
                        >
                            {t({ ar: "تاريخ الطلب: ", en: "Requested on " })}
                            {formatInstantDate(req.created_at, locale)}
                        </ThemedText>
                    </View>

                    {/* Details card */}
                    <View style={styles.card}>
                        <Row
                            isRTL={isRTL}
                            label={t({ ar: "نوع المناسبة", en: "Occasion" })}
                            value={title}
                        />
                        {typeof guests === "number" && guests > 0 ? (
                            <>
                                <View style={styles.divider} />
                                <Row
                                    isRTL={isRTL}
                                    label={t({ ar: "عدد الضيوف", en: "Guests" })}
                                    value={`${toLocaleDigits(guests, locale)} ${t({ ar: "ضيف", en: "guests" })}`}
                                />
                            </>
                        ) : null}
                        {venueLabel ? (
                            <>
                                <View style={styles.divider} />
                                <Row
                                    isRTL={isRTL}
                                    label={t({ ar: "المكان", en: "Venue" })}
                                    value={venueLabel}
                                />
                            </>
                        ) : null}
                    </View>

                    {/* Requested services */}
                    {needChips.length > 0 || needsOther ? (
                        <View style={styles.section}>
                            <ThemedText
                                style={[
                                    styles.sectionTitle,
                                    rtlText,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {t({ ar: "الخدمات المطلوبة", en: "Requested services" })}
                            </ThemedText>
                            <View
                                style={[
                                    styles.chips,
                                    { flexDirection: isRTL ? "row-reverse" : "row" },
                                ]}
                            >
                                {needChips.map((c) => (
                                    <View key={c.key} style={styles.chip}>
                                        <ThemedText
                                            style={[
                                                styles.chipText,
                                                {
                                                    fontFamily: fontFamilyFor(
                                                        "medium",
                                                        locale,
                                                    ),
                                                },
                                            ]}
                                        >
                                            {c.label}
                                        </ThemedText>
                                    </View>
                                ))}
                            </View>
                            {needsOther ? (
                                <ThemedText
                                    style={[
                                        styles.freeText,
                                        rtlText,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "regular",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {needsOther}
                                </ThemedText>
                            ) : null}
                        </View>
                    ) : null}

                    {/* Notes */}
                    {notes ? (
                        <View style={styles.section}>
                            <ThemedText
                                style={[
                                    styles.sectionTitle,
                                    rtlText,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {t({ ar: "ملاحظات", en: "Notes" })}
                            </ThemedText>
                            <ThemedText
                                style={[
                                    styles.freeText,
                                    rtlText,
                                    { fontFamily: fontFamilyFor("regular", locale) },
                                ]}
                            >
                                {notes}
                            </ThemedText>
                        </View>
                    ) : null}
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

function Row({
    label,
    value,
    isRTL,
}: {
    label: string;
    value: string;
    isRTL: boolean;
}) {
    const { locale } = useLocale();
    return (
        <View style={[styles.row, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <ThemedText
                style={[
                    styles.rowLabel,
                    { fontFamily: fontFamilyFor("regular", locale) },
                ]}
            >
                {label}
            </ThemedText>
            <ThemedText
                numberOfLines={2}
                style={[
                    styles.rowValue,
                    {
                        fontFamily: fontFamilyFor("bold", locale),
                        textAlign: isRTL ? "left" : "right",
                    },
                ]}
            >
                {value}
            </ThemedText>
        </View>
    );
}

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DIVIDER = "#F1F1F1";

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    header: {
        height: 56,
        paddingHorizontal: Spacing[5],
        justifyContent: "center",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER,
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
    },
    titleSlot: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },

    scroll: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[4],
        paddingBottom: Spacing[10],
        gap: Spacing[4],
    },
    top: { gap: Spacing[2], alignItems: "flex-start" },
    occasionTitle: { fontSize: 24, lineHeight: 31, color: TEXT_PRIMARY },
    statusChip: {
        paddingHorizontal: Spacing[3],
        paddingVertical: 4,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    statusText: { fontSize: 12, lineHeight: 16 },
    requestedOn: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 14,
        elevation: 2,
    },
    row: {
        paddingVertical: Spacing[3],
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    rowLabel: { fontSize: 14, lineHeight: 19, color: TEXT_SECONDARY },
    rowValue: { flex: 1, fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: DIVIDER },

    section: { gap: Spacing[3] },
    sectionTitle: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    chips: { flexWrap: "wrap", gap: Spacing[2] + 2 },
    chip: {
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
    },
    chipText: { fontSize: 13, lineHeight: 18, color: TEXT_PRIMARY },
    freeText: {
        fontSize: 14,
        lineHeight: 21,
        color: Colors.light.text,
        backgroundColor: "#FAFAFA",
        borderRadius: 14,
        borderCurve: "continuous",
        padding: Spacing[4],
    },
});
