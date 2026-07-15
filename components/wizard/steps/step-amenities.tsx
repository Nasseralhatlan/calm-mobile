import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { StepLayout } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import type { ApiWizardAttribute } from "@/lib/api";
import { pickLang, useLocale, useRtlText, useT } from "@/lib/i18n";

/** A pill-shaped toggle: label (+ optional icon), black when active. */
function Chip({
    label,
    icon,
    active,
    onPress,
}: {
    label: string;
    icon?: string | null;
    active: boolean;
    onPress: () => void;
}) {
    const { locale } = useLocale();
    return (
        <PressableScale
            scaleTo={0.94}
            haptic="select"
            onPress={onPress}
            style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
        >
            {icon ? (
                <ThemedText style={styles.chipIcon}>{icon}</ThemedText>
            ) : null}
            <ThemedText
                style={[
                    styles.chipLabel,
                    {
                        fontFamily: fontFamilyFor(active ? "bold" : "medium", locale),
                        color: active ? "#FFFFFF" : Colors.light.text,
                    },
                ]}
            >
                {label}
            </ThemedText>
        </PressableScale>
    );
}

export function StepAmenities() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { attributeGroups, state, toggleAttribute } = usePlaceWizard();

    // All highlighted attributes across every group, deduped by id.
    const highlights: ApiWizardAttribute[] = [];
    const seen = new Set<string>();
    for (const group of attributeGroups) {
        for (const attr of group.attributes) {
            if (attr.is_highlighted && !seen.has(attr.id)) {
                seen.add(attr.id);
                highlights.push(attr);
            }
        }
    }

    return (
        <StepLayout
            title={t({ ar: "المرافق والمميزات", en: "Amenities" })}
            subtitle={t({
                ar: "اختر كل ما يوفره مكانك.",
                en: "Select everything your place offers.",
            })}
        >
            <View style={styles.sections}>
                {highlights.length > 0 ? (
                    <View style={styles.highlightCard}>
                        <ThemedText
                            style={[
                                styles.heading,
                                rtl,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "أبرز المميزات", en: "Highlights" })}
                        </ThemedText>
                        <View style={styles.wrap}>
                            {highlights.map((attr) => (
                                <Chip
                                    key={attr.id}
                                    label={pickLang(attr.name_ar, attr.name_en)}
                                    icon={attr.icon}
                                    active={!!state.selected[attr.id]}
                                    onPress={() => toggleAttribute(attr.id)}
                                />
                            ))}
                        </View>
                    </View>
                ) : null}

                {attributeGroups.map((group) => (
                    <View
                        key={group.id}
                        style={group.is_standalone ? styles.standaloneCard : undefined}
                    >
                        <ThemedText
                            style={[
                                styles.heading,
                                rtl,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {pickLang(group.name_ar, group.name_en)}
                        </ThemedText>
                        <View style={styles.wrap}>
                            {group.attributes.map((attr) => (
                                <Chip
                                    key={attr.id}
                                    label={pickLang(attr.name_ar, attr.name_en)}
                                    icon={attr.icon}
                                    active={!!state.selected[attr.id]}
                                    onPress={() => toggleAttribute(attr.id)}
                                />
                            ))}
                        </View>
                    </View>
                ))}
            </View>
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    sections: { gap: Spacing[5] },
    heading: {
        fontSize: 15,
        color: Colors.light.text,
        marginBottom: Spacing[2],
    },
    highlightCard: {
        backgroundColor: "#FFF3F1",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#FBE0DC",
        padding: Spacing[4],
    },
    // Standalone groups (admin-flagged) sit in their own bordered card, set
    // apart from the plain amenity blocks.
    standaloneCard: {
        backgroundColor: "#FAFAFA",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EDEDED",
        padding: Spacing[4],
    },
    wrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: Spacing[2],
    },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
    },
    chipActive: {
        backgroundColor: "#000000",
        borderColor: "#000000",
    },
    chipIdle: {
        backgroundColor: "#FFFFFF",
        borderColor: "#E5E5E5",
    },
    chipIcon: { fontSize: 15, lineHeight: 20 },
    chipLabel: { fontSize: 14, lineHeight: 20 },
});
