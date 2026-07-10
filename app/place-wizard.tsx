import { Stack, useLocalSearchParams } from "expo-router";

import { WizardShell } from "@/components/wizard/wizard-shell";
import { PlaceWizardProvider } from "@/data/place-wizard";

/**
 * Host add/edit place wizard. Params:
 *  - none            → fresh create
 *  - id              → resume a draft/rejected listing (create-mode endpoints)
 *  - id + edit=1     → edit an existing listing (PUT-mode, free step jumping)
 */
export default function PlaceWizardScreen() {
    const { id, edit } = useLocalSearchParams<{ id?: string; edit?: string }>();
    const mode = edit === "1" ? "edit" : "create";
    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <PlaceWizardProvider mode={mode} placeId={id ?? null}>
                <WizardShell />
            </PlaceWizardProvider>
        </>
    );
}
