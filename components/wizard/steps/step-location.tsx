import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import {
    OptionCard,
    OptionGrid,
    StepLayout,
    WizardTextField,
} from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { pickLang, useLocale, useRtlText, useT } from "@/lib/i18n";

/** Merged city + area + location step. */
export function StepLocation() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { cities, state, patch } = usePlaceWizard();

    const city = cities.find((c) => c.id === state.cityId);
    const areas = city?.areas ?? [];

    return (
        <StepLayout
            title={t({ ar: "المدينة والموقع", en: "City & location" })}
            subtitle={t({
                ar: "اختر المدينة والمنطقة وألصق رابط الموقع.",
                en: "Pick the city and area, then paste your location link.",
            })}
        >
            <View style={styles.section}>
                <ThemedText
                    style={[
                        styles.sectionLabel,
                        rtl,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({ ar: "المدينة", en: "City" })}
                </ThemedText>
                <OptionGrid>
                    {cities.map((c) => (
                        <OptionCard
                            key={c.id}
                            active={state.cityId === c.id}
                            onPress={() =>
                                patch({
                                    cityId: c.id,
                                    cityAreaId:
                                        c.id === state.cityId
                                            ? state.cityAreaId
                                            : null,
                                })
                            }
                            emoji={c.avatar}
                            label={pickLang(c.name_ar, c.name_en)}
                        />
                    ))}
                </OptionGrid>
            </View>

            {city && areas.length > 0 ? (
                <View style={styles.section}>
                    <ThemedText
                        style={[
                            styles.sectionLabel,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "المنطقة", en: "Area" })}
                    </ThemedText>
                    <View style={styles.areaWrap}>
                        {areas.map((area) => {
                            const active = state.cityAreaId === area.id;
                            return (
                                <PressableScale
                                    key={area.id}
                                    scaleTo={0.94}
                                    haptic="select"
                                    onPress={() =>
                                        patch({ cityAreaId: area.id })
                                    }
                                    style={[
                                        styles.areaChip,
                                        active
                                            ? styles.areaChipActive
                                            : styles.areaChipIdle,
                                    ]}
                                >
                                    <ThemedText
                                        style={[
                                            styles.areaLabel,
                                            {
                                                fontFamily: fontFamilyFor(
                                                    active ? "bold" : "medium",
                                                    locale,
                                                ),
                                                color: active
                                                    ? "#FFFFFF"
                                                    : Colors.light.text,
                                            },
                                        ]}
                                    >
                                        {pickLang(area.name_ar, area.name_en)}
                                    </ThemedText>
                                </PressableScale>
                            );
                        })}
                    </View>
                </View>
            ) : null}

            <View style={styles.section}>
                <WizardTextField
                    label={t({
                        ar: "رابط الموقع (خرائط جوجل)",
                        en: "Location link (Google Maps)",
                    })}
                    value={state.locationUrl}
                    onChangeText={(v) => patch({ locationUrl: v })}
                    placeholder="https://maps.google.com/…"
                    keyboardType="url"
                />
                <ThemedText
                    style={[
                        styles.helper,
                        rtl,
                        { fontFamily: fontFamilyFor("regular", locale) },
                    ]}
                >
                    {t({
                        ar: "يظهر للضيف بعد تأكيد الحجز فقط.",
                        en: "Shown to guests only after a confirmed booking.",
                    })}
                </ThemedText>
            </View>
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    section: { gap: Spacing[3] },
    sectionLabel: { fontSize: 13, lineHeight: 18, color: "#6B7280" },
    areaWrap: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[2] },
    areaChip: {
        paddingVertical: 9,
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
    },
    areaChipActive: { backgroundColor: "#000000", borderColor: "#000000" },
    areaChipIdle: { backgroundColor: "#FFFFFF", borderColor: "#E5E5E5" },
    areaLabel: { fontSize: 14, lineHeight: 20 },
    helper: {
        fontSize: 12,
        lineHeight: 17,
        color: "#9CA3AF",
        marginTop: Spacing[1],
    },
});
