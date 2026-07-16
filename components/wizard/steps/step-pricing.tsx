import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { StepLayout, WizardTextField } from "@/components/wizard/wizard-fields";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { formatSarInt } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

const DIGITS = (v: string) => v.replace(/[^0-9]/g, "");

export function StepPricing() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, patch, commissionPct } = usePlaceWizard();

    // Net (take-home) after Calm's commission, per rate.
    const net = (v: string) => {
        const base = Number(v) || 0;
        return base - Math.round((base * commissionPct) / 100);
    };
    const weekdayBase = Number(state.price) || 0;
    const weekendBase = Number(state.weekendPrice) || 0;

    return (
        <StepLayout
            title={t({ ar: "التسعير", en: "Pricing" })}
            subtitle={t({
                ar: "حدّد سعر أيام الأسبوع وسعر عطلة نهاية الأسبوع.",
                en: "Set your weekday and weekend prices.",
            })}
        >
            <WizardTextField
                label={t({
                    ar: "سعر أيام الأسبوع (الأحد–الأربعاء)",
                    en: "Weekday price (Sun–Wed)",
                })}
                value={state.price}
                onChangeText={(v) => patch({ price: DIGITS(v) })}
                placeholder="0"
                keyboardType="number-pad"
            />
            <WizardTextField
                label={t({
                    ar: "سعر نهاية الأسبوع (الخميس–السبت)",
                    en: "Weekend price (Thu–Sat)",
                })}
                value={state.weekendPrice}
                onChangeText={(v) => patch({ weekendPrice: DIGITS(v) })}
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

            {weekdayBase > 0 || weekendBase > 0 ? (
                <View style={styles.preview}>
                    <ThemedText
                        style={[
                            styles.previewHeading,
                            rtl,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({
                            ar: `صافي دخلك بعد عمولة كالم (${commissionPct}%)`,
                            en: `Your net after Calm's ${commissionPct}% commission`,
                        })}
                    </ThemedText>
                    {weekdayBase > 0 ? (
                        <View style={styles.previewRow}>
                            <ThemedText
                                style={[
                                    styles.previewLabel,
                                    { fontFamily: fontFamilyFor("regular", locale) },
                                ]}
                            >
                                {t({ ar: "أيام الأسبوع", en: "Weekday" })}
                            </ThemedText>
                            <ThemedText
                                style={[
                                    styles.takeValue,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {formatSarInt(net(state.price))}
                            </ThemedText>
                        </View>
                    ) : null}
                    {weekendBase > 0 ? (
                        <View style={styles.previewRow}>
                            <ThemedText
                                style={[
                                    styles.previewLabel,
                                    { fontFamily: fontFamilyFor("regular", locale) },
                                ]}
                            >
                                {t({ ar: "نهاية الأسبوع", en: "Weekend" })}
                            </ThemedText>
                            <ThemedText
                                style={[
                                    styles.takeValue,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {formatSarInt(net(state.weekendPrice))}
                            </ThemedText>
                        </View>
                    ) : null}
                </View>
            ) : null}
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
    previewHeading: { fontSize: 13, lineHeight: 18, color: "#15803D" },
    previewRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    previewLabel: { fontSize: 14, color: "#6B7280" },
    takeValue: { fontSize: 17, color: "#16A34A" },
    vatNote: {
        marginTop: -Spacing[2],
        fontSize: 12,
        lineHeight: 17,
        color: "#9CA3AF",
    },
});
