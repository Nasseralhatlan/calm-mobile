import { StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { StepLayout, Stepper, WizardTextField } from "@/components/wizard/wizard-fields";
import { fontFamilyFor } from "@/constants/theme";
import { usePlaceWizard } from "@/data/place-wizard";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

export function StepBasics() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const { state, patch } = usePlaceWizard();

    return (
        <StepLayout
            title={t({ ar: "الأساسيات", en: "The basics" })}
            subtitle={t({
                ar: "سمِّ مكانك واكتب وصفًا مختصرًا.",
                en: "Name your place and add a short description.",
            })}
        >
            <ThemedText
                style={[styles.hint, rtl, { fontFamily: fontFamilyFor("regular", locale) }]}
            >
                {t({
                    ar: "يكفي اسم بلغة واحدة على الأقل.",
                    en: "At least one language is enough.",
                })}
            </ThemedText>

            <WizardTextField
                label={t({ ar: "الاسم بالعربية", en: "Title (Arabic)" })}
                value={state.titleAr}
                onChangeText={(v) => patch({ titleAr: v })}
                placeholder={t({ ar: "مثال: شاليه الواحة", en: "e.g. Oasis Chalet" })}
                maxLength={120}
            />

            <WizardTextField
                label={t({ ar: "الاسم بالإنجليزية", en: "Title (English)" })}
                value={state.titleEn}
                onChangeText={(v) => patch({ titleEn: v })}
                maxLength={120}
            />

            <WizardTextField
                label={t({ ar: "الوصف بالعربية", en: "Description (Arabic)" })}
                value={state.descAr}
                onChangeText={(v) => patch({ descAr: v })}
                multiline
                maxLength={5000}
            />

            <WizardTextField
                label={t({ ar: "الوصف بالإنجليزية", en: "Description (English)" })}
                value={state.descEn}
                onChangeText={(v) => patch({ descEn: v })}
                multiline
                maxLength={5000}
            />

            <Stepper
                label={t({ ar: "الحد الأقصى للضيوف", en: "Max guests" })}
                value={state.maxGuests}
                onChange={(n) => patch({ maxGuests: n })}
                min={1}
                max={50}
            />
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    hint: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },
});
