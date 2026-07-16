import { useRouter, type Href } from "expo-router";
import { StyleSheet, Switch, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { StepLayout, WizardTextField } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { setTimePicker } from "@/data/time-picker-dialog";
import { formatTime12 } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

/** A field label + a tappable button showing the current time; opens the modal. */
function TimeButton({
    label,
    value,
    onPress,
}: {
    label: string;
    value: string;
    onPress: () => void;
}) {
    const { locale } = useLocale();
    const rtl = useRtlText();
    return (
        <View style={styles.fieldWrap}>
            <ThemedText
                style={[styles.label, rtl, { fontFamily: fontFamilyFor("medium", locale) }]}
            >
                {label}
            </ThemedText>
            <PressableScale
                scaleTo={0.98}
                haptic="select"
                onPress={onPress}
                style={styles.timeBtn}
            >
                <ThemedText
                    style={[styles.timeValue, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {formatTime12(value) || value}
                </ThemedText>
                <ThemedText style={styles.chevron}>▾</ThemedText>
            </PressableScale>
        </View>
    );
}

export function StepRules() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const router = useRouter();
    const { state, patch } = usePlaceWizard();

    const openTime = (which: "in" | "out") => {
        const isIn = which === "in";
        setTimePicker({
            title: isIn
                ? t({ ar: "وقت الدخول", en: "Check-in" })
                : t({ ar: "وقت الخروج", en: "Check-out" }),
            value: isIn ? state.checkInTime : state.checkOutTime,
            onPick: (v) => patch(isIn ? { checkInTime: v } : { checkOutTime: v }),
        });
        // Cast: typed-routes regenerate the "/time-picker" literal once the dev
        // server picks up the new route file.
        router.push("/time-picker" as Href);
    };

    return (
        <StepLayout
            title={t({ ar: "المواعيد والشروط", en: "Rules & timing" })}
            subtitle={t({
                ar: "حدد أوقات الدخول والخروج وقواعد المكان.",
                en: "Set check-in / check-out times and your house rules.",
            })}
        >
            <TimeButton
                label={t({ ar: "وقت الدخول", en: "Check-in" })}
                value={state.checkInTime}
                onPress={() => openTime("in")}
            />
            <TimeButton
                label={t({ ar: "وقت الخروج", en: "Check-out" })}
                value={state.checkOutTime}
                onPress={() => openTime("out")}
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
    timeBtn: {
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
    timeValue: { fontSize: 15, color: Colors.light.text },
    chevron: { fontSize: 14, color: "#9CA3AF" },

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
