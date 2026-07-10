import { StyleSheet, TextInput, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { StepLayout, WizardTextField } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import type { WeekDay } from "@/lib/api";
import { formatSarInt } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

const DIGITS = (v: string) => v.replace(/[^0-9]/g, "");

const DAYS: { key: WeekDay; ar: string; en: string }[] = [
    { key: "sunday", ar: "الأحد", en: "Sunday" },
    { key: "monday", ar: "الإثنين", en: "Monday" },
    { key: "tuesday", ar: "الثلاثاء", en: "Tuesday" },
    { key: "wednesday", ar: "الأربعاء", en: "Wednesday" },
    { key: "thursday", ar: "الخميس", en: "Thursday" },
    { key: "friday", ar: "الجمعة", en: "Friday" },
    { key: "saturday", ar: "السبت", en: "Saturday" },
];

export function StepPricing() {
    const { locale, isRTL } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, patch, commissionPct } = usePlaceWizard();

    const base = Number(state.price) || 0;
    const commission = Math.round((base * commissionPct) / 100);
    const takeHome = base - commission;

    return (
        <StepLayout
            title={t({ ar: "التسعير", en: "Pricing" })}
            subtitle={t({
                ar: "حدد السعر الأساسي لليوم. يمكنك تخصيص أيام معينة لاحقًا.",
                en: "Set your base price per day. You can override specific days below.",
            })}
        >
            <WizardTextField
                label={t({ ar: "السعر الأساسي (لليوم)", en: "Base price (per day)" })}
                value={state.price}
                onChangeText={(v) => patch({ price: DIGITS(v) })}
                placeholder="0"
                keyboardType="number-pad"
            />

            <ThemedText
                style={[
                    styles.vatNote,
                    rtl,
                    { fontFamily: fontFamilyFor("regular", locale) },
                ]}
            >
                {t({
                    ar: "جميع الأسعار قبل ضريبة القيمة المضافة.",
                    en: "All prices are before VAT.",
                })}
            </ThemedText>

            {base > 0 ? (
                <View style={styles.preview}>
                    <View style={styles.previewRow}>
                        <ThemedText
                            style={[
                                styles.previewLabel,
                                { fontFamily: fontFamilyFor("regular", locale) },
                            ]}
                        >
                            {t({
                                ar: `عمولة كالم (${commissionPct}%)`,
                                en: `Calm commission (${commissionPct}%)`,
                            })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.previewValue,
                                { fontFamily: fontFamilyFor("medium", locale) },
                            ]}
                        >
                            −{formatSarInt(commission)}
                        </ThemedText>
                    </View>
                    <View style={styles.previewDivider} />
                    <View style={styles.previewRow}>
                        <ThemedText
                            style={[
                                styles.takeLabel,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "صافي دخلك", en: "You earn" })}
                        </ThemedText>
                        <ThemedText
                            style={[
                                styles.takeValue,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {formatSarInt(takeHome)}
                        </ThemedText>
                    </View>
                </View>
            ) : null}

            <View style={styles.section}>
                <ThemedText
                    style={[
                        styles.sectionTitle,
                        rtl,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({ ar: "سعر أيام محددة (اختياري)", en: "Price per day (optional)" })}
                </ThemedText>
                <ThemedText
                    style={[
                        styles.sectionHint,
                        rtl,
                        { fontFamily: fontFamilyFor("regular", locale) },
                    ]}
                >
                    {t({
                        ar: "اتركه فارغًا لاستخدام السعر الأساسي.",
                        en: "Leave blank to use the base price.",
                    })}
                </ThemedText>
                <View style={styles.days}>
                    {DAYS.map((d) => (
                        <View key={d.key} style={styles.dayRow}>
                            <ThemedText
                                style={[
                                    styles.dayLabel,
                                    rtl,
                                    { fontFamily: fontFamilyFor("medium", locale) },
                                ]}
                            >
                                {t({ ar: d.ar, en: d.en })}
                            </ThemedText>
                            <TextInput
                                value={state.dayPrices[d.key]}
                                onChangeText={(v) =>
                                    patch({
                                        dayPrices: {
                                            ...state.dayPrices,
                                            [d.key]: DIGITS(v),
                                        },
                                    })
                                }
                                placeholder={base > 0 ? String(base) : "0"}
                                placeholderTextColor="#B8B8B8"
                                keyboardType="number-pad"
                                textAlign={isRTL ? "right" : "left"}
                                style={[
                                    styles.dayInput,
                                    { fontFamily: fontFamilyFor("medium", locale) },
                                ]}
                            />
                        </View>
                    ))}
                </View>
            </View>
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    preview: {
        padding: Spacing[4],
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#FBFBFB",
        borderWidth: 1,
        borderColor: "#EFEFEF",
        gap: Spacing[3],
    },
    previewRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    previewLabel: { fontSize: 14, color: "#6B7280" },
    previewValue: { fontSize: 14, color: "#6B7280" },
    previewDivider: {
        height: StyleSheet.hairlineWidth,
        backgroundColor: "#E5E5E5",
    },
    takeLabel: { fontSize: 15, color: "#15803D" },
    takeValue: { fontSize: 17, color: "#16A34A" },
    vatNote: {
        marginTop: -Spacing[2],
        fontSize: 12,
        lineHeight: 17,
        color: "#9CA3AF",
    },

    section: { gap: Spacing[2] },
    sectionTitle: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    sectionHint: { fontSize: 12, lineHeight: 17, color: "#9CA3AF" },
    days: { marginTop: Spacing[2], gap: Spacing[2] },
    dayRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    dayLabel: { flex: 1, fontSize: 15, color: Colors.light.text },
    dayInput: {
        width: 120,
        height: 44,
        paddingHorizontal: Spacing[3],
        borderRadius: 12,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
        fontSize: 15,
        color: Colors.light.text,
    },
});
