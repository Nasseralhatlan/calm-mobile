import { useState } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { StepLayout, WizardTextField } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { formatTime12 } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

// 00:00 … 23:30 in 30-minute steps.
const TIMES: string[] = Array.from({ length: 48 }, (_, i) => {
    const h = Math.floor(i / 2);
    const m = i % 2 === 0 ? "00" : "30";
    return `${String(h).padStart(2, "0")}:${m}`;
});

function TimeField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
}) {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const [open, setOpen] = useState(false);
    return (
        <View style={styles.fieldWrap}>
            <ThemedText
                style={[
                    styles.label,
                    rtl,
                    { fontFamily: fontFamilyFor("medium", locale) },
                ]}
            >
                {label}
            </ThemedText>
            <PressableScale
                scaleTo={0.98}
                haptic="select"
                onPress={() => setOpen(true)}
                style={styles.select}
            >
                <ThemedText
                    style={[
                        styles.selectValue,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {formatTime12(value) || value}
                </ThemedText>
                <ThemedText style={styles.chevron}>▾</ThemedText>
            </PressableScale>

            <BottomSheet visible={open} onClose={() => setOpen(false)}>
                <ThemedText
                    style={[
                        styles.sheetTitle,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {label}
                </ThemedText>
                <ScrollView style={styles.sheetList}>
                    {TIMES.map((tm) => {
                        const active = tm === value;
                        return (
                            <PressableScale
                                key={tm}
                                scaleTo={0.98}
                                haptic="select"
                                onPress={() => {
                                    onChange(tm);
                                    setOpen(false);
                                }}
                                style={[
                                    styles.timeRow,
                                    active && styles.timeRowActive,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.timeText,
                                        {
                                            fontFamily: fontFamilyFor(
                                                active ? "bold" : "regular",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {formatTime12(tm)}
                                </ThemedText>
                            </PressableScale>
                        );
                    })}
                </ScrollView>
            </BottomSheet>
        </View>
    );
}

export function StepRules() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, patch } = usePlaceWizard();

    return (
        <StepLayout
            title={t({ ar: "المواعيد والشروط", en: "Rules & timing" })}
            subtitle={t({
                ar: "حدد أوقات الدخول والخروج وقواعد المكان.",
                en: "Set check-in / check-out times and your house rules.",
            })}
        >
            <TimeField
                label={t({ ar: "وقت الدخول", en: "Check-in" })}
                value={state.checkInTime}
                onChange={(v) => patch({ checkInTime: v })}
            />
            <TimeField
                label={t({ ar: "وقت الخروج", en: "Check-out" })}
                value={state.checkOutTime}
                onChange={(v) => patch({ checkOutTime: v })}
            />

            <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                    <ThemedText
                        style={[
                            styles.toggleTitle,
                            rtl,
                            { fontFamily: fontFamilyFor("medium", locale) },
                        ]}
                    >
                        {t({ ar: "الخروج في اليوم التالي", en: "Checkout next day" })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.toggleHint,
                            rtl,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({
                            ar: "يكون الخروج صباح اليوم الذي يلي آخر ليلة.",
                            en: "Checkout falls the morning after the last booked day.",
                        })}
                    </ThemedText>
                </View>
                <Switch
                    value={state.checkoutNextDay}
                    onValueChange={(v) => patch({ checkoutNextDay: v })}
                    trackColor={{ false: "#E5E5E5", true: Colors.light.coral }}
                    thumbColor="#FFFFFF"
                    ios_backgroundColor="#E5E5E5"
                />
            </View>

            <WizardTextField
                label={t({ ar: "قواعد المكان (بالعربية)", en: "House rules (Arabic)" })}
                value={state.rulesAr}
                onChangeText={(v) => patch({ rulesAr: v })}
                multiline
                maxLength={5000}
            />
            <WizardTextField
                label={t({ ar: "قواعد المكان (بالإنجليزية)", en: "House rules (English)" })}
                value={state.rulesEn}
                onChangeText={(v) => patch({ rulesEn: v })}
                multiline
                maxLength={5000}
            />
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    fieldWrap: { gap: Spacing[2] },
    label: { fontSize: 13, lineHeight: 18, color: "#6B7280" },
    select: {
        minHeight: 50,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
    },
    selectValue: { fontSize: 15, color: Colors.light.text },
    chevron: { fontSize: 14, color: "#9CA3AF" },

    sheetTitle: {
        fontSize: 16,
        lineHeight: 21,
        color: Colors.light.text,
        textAlign: "center",
        marginBottom: Spacing[3],
    },
    sheetList: { maxHeight: 320 },
    timeRow: {
        paddingVertical: Spacing[3],
        paddingHorizontal: Spacing[4],
        borderRadius: 12,
        alignItems: "center",
    },
    timeRowActive: { backgroundColor: "#F4F4F5" },
    timeText: { fontSize: 15, color: Colors.light.text },

    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        paddingVertical: Spacing[2],
    },
    toggleText: { flex: 1, gap: 2 },
    toggleTitle: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    toggleHint: { fontSize: 12, lineHeight: 17, color: "#9CA3AF" },
});
