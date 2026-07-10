import { type ReactNode } from "react";
import {
    ScrollView,
    StyleSheet,
    TextInput,
    View,
    type KeyboardTypeOptions,
} from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useLocale, useRtlText } from "@/lib/i18n";

const BORDER = "#E8E8E8";
const LABEL = "#6B7280";

/** Consistent scrollable step body: big title + muted subtitle + content. */
export function StepLayout({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle?: string;
    children: ReactNode;
}) {
    const { locale } = useLocale();
    const rtl = useRtlText();
    return (
        <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <ThemedText
                style={[styles.title, rtl, { fontFamily: fontFamilyFor("bold", locale) }]}
            >
                {title}
            </ThemedText>
            {subtitle ? (
                <ThemedText
                    style={[
                        styles.subtitle,
                        rtl,
                        { fontFamily: fontFamilyFor("regular", locale) },
                    ]}
                >
                    {subtitle}
                </ThemedText>
            ) : null}
            <View style={styles.body}>{children}</View>
        </ScrollView>
    );
}

/** Labeled text input (single- or multi-line). RTL-aware via textAlign only —
 * never writingDirection (it breaks Arabic placeholder shaping on iOS). */
export function WizardTextField({
    label,
    value,
    onChangeText,
    placeholder,
    multiline,
    maxLength,
    keyboardType,
}: {
    label?: string;
    value: string;
    onChangeText: (t: string) => void;
    placeholder?: string;
    multiline?: boolean;
    maxLength?: number;
    keyboardType?: KeyboardTypeOptions;
}) {
    const { locale, isRTL } = useLocale();
    // Render the placeholder as a Text overlay rather than the native
    // `placeholder` prop: iOS disconnects Arabic glyphs in a TextInput
    // placeholder when the base direction is LTR (native RTL is off here), but
    // the Text engine shapes it correctly.
    const showPlaceholder = !value && !!placeholder;
    return (
        <View style={styles.fieldWrap}>
            {label ? (
                <ThemedText
                    style={[
                        styles.label,
                        {
                            fontFamily: fontFamilyFor("medium", locale),
                            textAlign: "left",
                            writingDirection: isRTL ? "rtl" : "ltr",
                        },
                    ]}
                >
                    {label}
                </ThemedText>
            ) : null}
            <View style={styles.inputWrap}>
                <TextInput
                    value={value}
                    onChangeText={onChangeText}
                    multiline={multiline}
                    maxLength={maxLength}
                    keyboardType={keyboardType}
                    textAlign={isRTL ? "right" : "left"}
                    style={[
                        styles.input,
                        multiline && styles.inputMultiline,
                        { fontFamily: fontFamilyFor("medium", locale) },
                    ]}
                />
                {showPlaceholder ? (
                    <View
                        pointerEvents="none"
                        style={[
                            styles.placeholderBox,
                            multiline
                                ? styles.placeholderTop
                                : styles.placeholderCenter,
                        ]}
                    >
                        <ThemedText
                            numberOfLines={multiline ? 2 : 1}
                            style={[
                                styles.placeholderText,
                                {
                                    fontFamily: fontFamilyFor("medium", locale),
                                    textAlign: isRTL ? "right" : "left",
                                    writingDirection: isRTL ? "rtl" : "ltr",
                                },
                            ]}
                        >
                            {placeholder}
                        </ThemedText>
                    </View>
                ) : null}
            </View>
        </View>
    );
}

/** A +/- counter row: label on the start edge, stepper on the end. */
export function Stepper({
    label,
    value,
    onChange,
    min = 1,
    max = 999,
}: {
    label?: string;
    value: number;
    onChange: (n: number) => void;
    min?: number;
    max?: number;
}) {
    const { locale } = useLocale();
    const rtl = useRtlText();
    return (
        <View style={styles.stepperRow}>
            {label ? (
                <ThemedText
                    style={[
                        styles.stepperLabel,
                        rtl,
                        { fontFamily: fontFamilyFor("medium", locale) },
                    ]}
                >
                    {label}
                </ThemedText>
            ) : null}
            <View style={styles.stepper}>
                <PressableScale
                    scaleTo={0.88}
                    haptic="select"
                    disabled={value <= min}
                    onPress={() => onChange(Math.max(min, value - 1))}
                    style={[styles.stepBtn, value <= min && styles.stepBtnOff]}
                >
                    <ThemedText style={styles.stepGlyph}>−</ThemedText>
                </PressableScale>
                <ThemedText
                    style={[
                        styles.stepValue,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {value}
                </ThemedText>
                <PressableScale
                    scaleTo={0.88}
                    haptic="select"
                    disabled={value >= max}
                    onPress={() => onChange(Math.min(max, value + 1))}
                    style={[styles.stepBtn, value >= max && styles.stepBtnOff]}
                >
                    <ThemedText style={styles.stepGlyph}>+</ThemedText>
                </PressableScale>
            </View>
        </View>
    );
}

/** A 2-column wrap for OptionCards. */
export function OptionGrid({ children }: { children: ReactNode }) {
    return <View style={styles.optionGrid}>{children}</View>;
}

/** A white, shadowed square option (type / city / area / highlighted amenity).
 * Fills black when active. Shows a big emoji or an icon node above the label. */
export function OptionCard({
    active,
    onPress,
    emoji,
    icon,
    label,
}: {
    active: boolean;
    onPress: () => void;
    emoji?: string | null;
    icon?: ReactNode;
    label: string;
}) {
    const { locale } = useLocale();
    return (
        <PressableScale
            scaleTo={0.97}
            haptic="select"
            onPress={onPress}
            style={[styles.optionCard, active && styles.optionCardActive]}
        >
            {emoji ? (
                <ThemedText style={styles.optionEmoji}>{emoji}</ThemedText>
            ) : icon ? (
                <View style={styles.optionIcon}>{icon}</View>
            ) : null}
            <ThemedText
                numberOfLines={2}
                style={[
                    styles.optionLabel,
                    active && styles.optionLabelActive,
                    { fontFamily: fontFamilyFor("bold", locale) },
                ]}
            >
                {label}
            </ThemedText>
        </PressableScale>
    );
}

/** A selectable row/card with a check on the end edge when active. */
export function SelectRow({
    active,
    onPress,
    children,
}: {
    active: boolean;
    onPress: () => void;
    children: ReactNode;
}) {
    return (
        <PressableScale
            scaleTo={0.98}
            haptic="select"
            onPress={onPress}
            style={[styles.selectRow, active && styles.selectRowActive]}
        >
            <View style={styles.flex}>{children}</View>
            <View style={[styles.radio, active && styles.radioActive]}>
                {active ? <View style={styles.radioDot} /> : null}
            </View>
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    scroll: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[4],
        paddingBottom: Spacing[8],
    },
    title: { fontSize: 24, lineHeight: 30, color: Colors.light.text },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
        color: LABEL,
        marginTop: Spacing[2],
    },
    body: { marginTop: Spacing[5], gap: Spacing[4] },

    fieldWrap: { gap: Spacing[2] },
    label: { fontSize: 13, lineHeight: 18, color: LABEL },
    inputWrap: { position: "relative" },
    placeholderBox: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        paddingHorizontal: Spacing[4],
    },
    placeholderCenter: { justifyContent: "center" },
    placeholderTop: { justifyContent: "flex-start", paddingTop: Spacing[3] },
    placeholderText: { width: "100%", fontSize: 15, color: "#9CA3AF" },
    input: {
        minHeight: 50,
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[3],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: BORDER,
        backgroundColor: "#FAFAFA",
        fontSize: 15,
        color: Colors.light.text,
    },
    inputMultiline: { minHeight: 120, textAlignVertical: "top" },

    stepperRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    stepperLabel: {
        flex: 1,
        fontSize: 15,
        lineHeight: 20,
        color: Colors.light.text,
    },
    stepper: { flexDirection: "row", alignItems: "center", gap: Spacing[3] },
    stepBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: "#D8D8D8",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
    },
    stepBtnOff: { opacity: 0.35 },
    stepGlyph: { fontSize: 20, lineHeight: 22, color: Colors.light.text },
    stepValue: {
        minWidth: 28,
        textAlign: "center",
        fontSize: 17,
        color: Colors.light.text,
    },

    optionGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: Spacing[3],
    },
    optionCard: {
        width: "48%",
        minHeight: 100,
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EFEFEF",
        paddingVertical: Spacing[4],
        paddingHorizontal: Spacing[3],
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
        elevation: 2,
    },
    optionCardActive: { backgroundColor: "#000000", borderColor: "#000000" },
    optionEmoji: { fontSize: 28, lineHeight: 34 },
    optionIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
    optionLabel: {
        fontSize: 14,
        lineHeight: 19,
        color: Colors.light.text,
        textAlign: "center",
    },
    optionLabelActive: { color: "#FFFFFF" },

    selectRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[4],
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: BORDER,
        backgroundColor: "#FFFFFF",
    },
    selectRowActive: { borderColor: Colors.light.text },
    radio: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        borderColor: "#CBD5E1",
        alignItems: "center",
        justifyContent: "center",
    },
    radioActive: { borderColor: Colors.light.text },
    radioDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: Colors.light.text,
    },
});
