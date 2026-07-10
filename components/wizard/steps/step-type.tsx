import {
    OptionCard,
    OptionGrid,
    StepLayout,
} from "@/components/wizard/wizard-fields";
import { usePlaceWizard } from "@/data/place-wizard";
import { pickLang, useT } from "@/lib/i18n";

export function StepType() {
    const t = useT();
    const { placeTypes, state, patch } = usePlaceWizard();

    return (
        <StepLayout
            title={t({ ar: "ما نوع المكان؟", en: "What kind of place?" })}
            subtitle={t({
                ar: "اختر النوع الأقرب لعقارك.",
                en: "Pick the type that fits your place best.",
            })}
        >
            <OptionGrid>
                {placeTypes.map((type) => (
                    <OptionCard
                        key={type.id}
                        active={state.placeTypeId === type.id}
                        onPress={() => patch({ placeTypeId: type.id })}
                        emoji={type.icon}
                        label={pickLang(type.name_ar, type.name_en)}
                    />
                ))}
            </OptionGrid>
        </StepLayout>
    );
}
