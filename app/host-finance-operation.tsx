import { Stack, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { FinanceDocumentRow } from "@/components/host/finance-document-row";
import { CircleBackButton } from "@/components/host/circle-back-button";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { getSelectedPayout } from "@/data/selected-payout";
import { formatDateRange, formatSar } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";
import { payoutNote, payoutPaidLine, payoutStateView } from "@/lib/payout-view";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DIVIDER = "#EEEEEE";

type Locale = "ar" | "en";

export default function HostFinanceOperationScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const isRTL = locale === "ar";
    const align = "left" as const;
    const wd = isRTL ? ("rtl" as const) : ("ltr" as const);

    const payout = getSelectedPayout();
    if (!payout) return null;

    const sv = payoutStateView(payout.payout_state, t);
    const note = payoutNote(payout, t, locale);
    const paidLine = payoutPaidLine(payout, t, locale);
    // Documents ride along on the payout (no extra request). Only openable paper
    // (has_pdf) is shown; the no-PDF settlement statement is the transfer record,
    // its story lives in the status block, not as a document.
    const realDocs = payout.documents.filter((d) => d.has_pdf);
    const rowDir = isRTL ? ("row-reverse" as const) : ("row" as const);

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <CircleBackButton variant="close" onPress={() => router.back()} />
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.headerTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "تفاصيل العملية", en: "Operation details" })}
                    </ThemedText>
                    <View style={styles.headerSpacer} />
                </View>
            </SafeAreaView>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    { paddingBottom: insets.bottom + Spacing[16] },
                ]}
            >
                {/* Booking summary + state */}
                <View style={styles.card}>
                    <View style={[styles.summaryTop, { flexDirection: rowDir }]}>
                        <View style={styles.summaryText}>
                            <ThemedText
                                numberOfLines={2}
                                style={[styles.place, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                            >
                                {payout.place_title}
                            </ThemedText>
                            <ThemedText
                                style={[styles.dates, { fontFamily: fontFamilyFor("regular", locale), textAlign: align, writingDirection: wd }]}
                            >
                                {formatDateRange(payout.check_in, payout.check_out, locale)}
                            </ThemedText>
                        </View>
                        <View style={[styles.chip, { backgroundColor: sv.bg }]}>
                            <ThemedText
                                style={[styles.chipText, { color: sv.fg, fontFamily: fontFamilyFor("bold", locale) }]}
                            >
                                {sv.label}
                            </ThemedText>
                        </View>
                    </View>
                    <View style={styles.divider} />
                    <Line
                        label={t({ ar: "رقم الحجز", en: "Booking ref" })}
                        value={payout.booking_reference}
                        rowDir={rowDir}
                        locale={locale}
                    />
                </View>

                {/* Breakdown — gross − commission = net (the after-commission part) */}
                <View style={styles.card}>
                    <ThemedText
                        style={[styles.cardHeading, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                    >
                        {t({ ar: "تفاصيل المبلغ", en: "Breakdown" })}
                    </ThemedText>
                    <Line
                        label={t({ ar: "مبلغ الحجز", en: "Booking amount" })}
                        value={formatSar(payout.gross)}
                        rowDir={rowDir}
                        locale={locale}
                    />
                    {payout.booking_vat != null ? (
                        <Line
                            label={t({ ar: "ضريبة القيمة المضافة على الحجز", en: "Booking VAT" })}
                            value={formatSar(payout.booking_vat)}
                            rowDir={rowDir}
                            locale={locale}
                            sub
                        />
                    ) : null}
                    <Line
                        label={t({ ar: "عمولة كالم", en: "Calm commission" })}
                        value={`− ${formatSar(payout.commission)}`}
                        rowDir={rowDir}
                        locale={locale}
                    />
                    {payout.commission_vat != null ? (
                        <Line
                            label={t({ ar: "ضريبة القيمة المضافة على العمولة", en: "Commission VAT" })}
                            value={formatSar(payout.commission_vat)}
                            rowDir={rowDir}
                            locale={locale}
                            sub
                        />
                    ) : null}
                    <View style={styles.divider} />
                    <Line
                        label={t({ ar: "صافي التحويل", en: "Net payout" })}
                        value={formatSar(payout.net)}
                        rowDir={rowDir}
                        locale={locale}
                        strong
                    />
                </View>

                {/* Transfer status — the transfer story (NOT a document) */}
                <View style={styles.card}>
                    <ThemedText
                        style={[styles.cardHeading, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                    >
                        {t({ ar: "حالة التحويل", en: "Transfer status" })}
                    </ThemedText>
                    {paidLine ? (
                        <ThemedText
                            style={[styles.statusLine, { fontFamily: fontFamilyFor("medium", locale), textAlign: align, writingDirection: wd }]}
                        >
                            {paidLine}
                        </ThemedText>
                    ) : null}
                    {note ? (
                        <ThemedText
                            style={[styles.statusNote, { fontFamily: fontFamilyFor("regular", locale), textAlign: align, writingDirection: wd }]}
                        >
                            {note}
                        </ThemedText>
                    ) : null}
                    {payout.payout_state === "awaiting_bank_details" ? (
                        <PressableScale
                            onPress={() => router.push("/edit-iban")}
                            scaleTo={0.97}
                            haptic="forward"
                            style={styles.cta}
                        >
                            <ThemedText
                                style={[styles.ctaText, { fontFamily: fontFamilyFor("bold", locale) }]}
                            >
                                {t({ ar: "أضف الآيبان", en: "Add IBAN" })}
                            </ThemedText>
                        </PressableScale>
                    ) : null}
                </View>

                {/* Real documents only (invoice / credit note) */}
                {realDocs.length > 0 ? (
                    <View style={styles.docsBlock}>
                        <ThemedText
                            style={[styles.cardHeading, { fontFamily: fontFamilyFor("bold", locale), textAlign: align, writingDirection: wd }]}
                        >
                            {t({ ar: "الفواتير", en: "Invoices" })}
                        </ThemedText>
                        {realDocs.map((doc) => (
                            <FinanceDocumentRow key={doc.id} doc={doc} />
                        ))}
                    </View>
                ) : null}
            </ScrollView>
        </View>
    );
}

function Line({
    label,
    value,
    rowDir,
    locale,
    sub,
    strong,
}: {
    label: string;
    value: string;
    rowDir: "row" | "row-reverse";
    locale: Locale;
    // A secondary, indented VAT sub-line (muted grey — never red).
    sub?: boolean;
    strong?: boolean;
}) {
    const isRTL = locale === "ar";
    return (
        <View style={[styles.line, sub && styles.lineSub, { flexDirection: rowDir }]}>
            <ThemedText
                style={[
                    styles.lineLabel,
                    sub && styles.lineSubText,
                    strong && styles.lineStrong,
                    {
                        fontFamily: fontFamilyFor(strong ? "bold" : "regular", locale),
                        textAlign: "left",
                        writingDirection: isRTL ? "rtl" : "ltr",
                    },
                ]}
            >
                {label}
            </ThemedText>
            <ThemedText
                style={[
                    styles.lineValue,
                    sub && styles.lineSubText,
                    strong && styles.lineStrong,
                    { fontFamily: fontFamilyFor(strong ? "bold" : "medium", locale) },
                ]}
            >
                {value}
            </ThemedText>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    headerSafe: {
        backgroundColor: "#FFFFFF",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER,
    },
    header: {
        paddingHorizontal: Spacing[4],
        paddingTop: Spacing[3],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    headerSpacer: { width: 40, height: 40 },

    scroll: { padding: Spacing[5], gap: Spacing[4] },

    card: {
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
    cardHeading: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    summaryTop: { alignItems: "flex-start", justifyContent: "space-between", gap: Spacing[3] },
    summaryText: { flex: 1, gap: 2 },
    place: { fontSize: 17, lineHeight: 23, color: TEXT_PRIMARY },
    dates: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },
    chip: {
        paddingHorizontal: Spacing[3],
        paddingVertical: 4,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    chipText: { fontSize: 11, lineHeight: 14 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: DIVIDER },

    line: { alignItems: "center", justifyContent: "space-between", gap: Spacing[3] },
    lineLabel: { fontSize: 14, lineHeight: 19, color: TEXT_SECONDARY, flexShrink: 1 },
    lineValue: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    lineSub: { marginTop: -Spacing[1] },
    lineSubText: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },
    lineStrong: { fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },

    statusLine: { fontSize: 14, lineHeight: 20, color: TEXT_PRIMARY },
    statusNote: { fontSize: 13, lineHeight: 19, color: TEXT_SECONDARY },
    cta: {
        alignSelf: "flex-start",
        marginTop: Spacing[1],
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        backgroundColor: "#000000",
    },
    ctaText: { fontSize: 13, lineHeight: 18, color: "#FFFFFF" },

    docsBlock: { gap: Spacing[3] },
});
