import { StyleSheet, TextInput, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { StepLayout, WizardTextField } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { formatSarInt } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

const DIGITS = (v: string) => v.replace(/[^0-9]/g, "");

export function StepPricing() {
    const { locale, isRTL } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, patch, commissionPct } = usePlaceWizard();

    // Named units (optional). Counter reflects the units that will be saved.
    const units = state.units;
    const unitCount = units.filter((u) => u.name.trim().length > 0).length;
    const setUnits = (next: typeof units) => patch({ units: next });

    // Net (take-home) after Calm's commission, per rate.
    const net = (v: string) => {
        const base = Number(v) || 0;
        return base - Math.round((base * commissionPct) / 100);
    };
    const weekdayBase = Number(state.price) || 0;
    const weekendBase = Number(state.weekendPrice) || 0;

    return (
        <StepLayout
            title={t({ ar: "التسعير والوحدات", en: "Pricing & units" })}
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

            {/* Multi-unit editor (optional) — mirrors the web wizard, at the end. */}
            <View style={styles.unitsSection}>
                <ThemedText
                    style={[styles.unitsTitle, rtl, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {t({ ar: "الوحدات (اختياري)", en: "Units (optional)" })}
                </ThemedText>
                <ThemedText
                    style={[styles.unitsHint, rtl, { fontFamily: fontFamilyFor("regular", locale) }]}
                >
                    {t({
                        ar: "إذا كان لديك عدة وحدات بنفس المواصفات، أضف اسماً لكل وحدة. يظهر إعلانك مرة واحدة، ولا يُقفل اليوم إلا بعد امتلاء كل الوحدات، ويصلك كل حجز باسم الوحدة.",
                        en: "If you have several units with the same specs, add a name for each. Your listing appears once, a day is only blocked once all units are booked, and every booking arrives labeled with its unit.",
                    })}
                </ThemedText>

                {units.map((u, i) => (
                    <View
                        key={i}
                        style={[styles.unitRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                    >
                        <TextInput
                            value={u.name}
                            onChangeText={(v) =>
                                setUnits(
                                    units.map((x, idx) => (idx === i ? { ...x, name: v } : x)),
                                )
                            }
                            placeholder={t({ ar: `وحدة ${i + 1}`, en: `Unit ${i + 1}` })}
                            placeholderTextColor="#B8B8B8"
                            maxLength={100}
                            textAlign={isRTL ? "right" : "left"}
                            style={[styles.unitInput, { fontFamily: fontFamilyFor("medium", locale) }]}
                        />
                        <PressableScale
                            onPress={() => setUnits(units.filter((_, idx) => idx !== i))}
                            scaleTo={0.9}
                            haptic="select"
                            style={styles.unitRemove}
                        >
                            <ThemedText style={styles.unitRemoveText}>✕</ThemedText>
                        </PressableScale>
                    </View>
                ))}

                <PressableScale
                    onPress={() => setUnits([...units, { id: null, name: "" }])}
                    scaleTo={0.98}
                    haptic="select"
                    style={styles.addUnitBtn}
                >
                    <ThemedText
                        style={[styles.addUnitText, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "＋ أضف وحدة", en: "＋ Add unit" })}
                    </ThemedText>
                </PressableScale>

                {unitCount > 0 ? (
                    <ThemedText
                        style={[styles.unitCount, rtl, { fontFamily: fontFamilyFor("medium", locale) }]}
                    >
                        {t({
                            ar: `إجمالي الوحدات: ${unitCount}`,
                            en: `Total units: ${unitCount}`,
                        })}
                    </ThemedText>
                ) : null}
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

    unitsSection: { gap: Spacing[2], marginTop: Spacing[2] },
    unitsTitle: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    unitsHint: { fontSize: 12, lineHeight: 18, color: "#9CA3AF" },
    unitRow: { alignItems: "center", gap: Spacing[2], marginTop: Spacing[1] },
    unitInput: {
        flex: 1,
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
    unitRemove: {
        width: 40,
        height: 40,
        borderRadius: 12,
        borderCurve: "continuous",
        backgroundColor: "#F4F4F5",
        alignItems: "center",
        justifyContent: "center",
    },
    unitRemoveText: { fontSize: 14, color: "#6B7280" },
    addUnitBtn: {
        alignSelf: "flex-start",
        paddingVertical: Spacing[2] + 2,
        paddingHorizontal: Spacing[4],
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E5E5E5",
        backgroundColor: "#FFFFFF",
        marginTop: Spacing[1],
    },
    addUnitText: { fontSize: 14, lineHeight: 19, color: Colors.light.text },
    unitCount: { fontSize: 13, lineHeight: 18, color: "#6B7280", marginTop: Spacing[1] },
});
