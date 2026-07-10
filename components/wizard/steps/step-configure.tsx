import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import {
    StepLayout,
    Stepper,
    WizardTextField,
} from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { pickLang, useLocale, useRtlText, useT } from "@/lib/i18n";

export function StepConfigure() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, attrDefs, setAttrCount, setAttrDescription } =
        usePlaceWizard();

    const ids = state.sectionOrder.filter((id) => state.selected[id]);

    return (
        <StepLayout
            title={t({ ar: "تفاصيل المرافق", en: "Amenity details" })}
            subtitle={t({
                ar: "أضف العدد وأي تفاصيل لكل مرفق.",
                en: "Add a count and any details for each amenity.",
            })}
        >
            {ids.length === 0 ? (
                <ThemedText
                    style={[
                        styles.hint,
                        { fontFamily: fontFamilyFor("regular", locale) },
                    ]}
                >
                    {t({
                        ar: "اختر المرافق أولًا من الخطوة السابقة.",
                        en: "Select amenities first (previous step).",
                    })}
                </ThemedText>
            ) : (
                ids.map((id) => {
                    const def = attrDefs[id];
                    const sel = state.selected[id];
                    if (!sel) return null;
                    const isNumber = def?.type === "number";
                    return (
                        <View key={id} style={styles.card}>
                            <ThemedText
                                numberOfLines={1}
                                style={[
                                    styles.cardTitle,
                                    rtl,
                                    { fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {def ? pickLang(def.name_ar, def.name_en) : ""}
                            </ThemedText>
                            {isNumber ? (
                                <Stepper
                                    label={t({ ar: "العدد", en: "Count" })}
                                    value={sel.count}
                                    onChange={(n) => setAttrCount(id, n)}
                                    min={1}
                                    max={99}
                                />
                            ) : null}
                            <WizardTextField
                                value={sel.description}
                                onChangeText={(v) => setAttrDescription(id, v)}
                                placeholder={t({
                                    ar: "تفاصيل (اختياري)",
                                    en: "Details (optional)",
                                })}
                                maxLength={1000}
                            />
                        </View>
                    );
                })
            )}
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    hint: {
        fontSize: 14,
        lineHeight: 21,
        color: "#9CA3AF",
        textAlign: "center",
        paddingVertical: Spacing[4],
    },
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EFEFEF",
        padding: Spacing[4],
        gap: Spacing[3],
    },
    cardTitle: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
});
