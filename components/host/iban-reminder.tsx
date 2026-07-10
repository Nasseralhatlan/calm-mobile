import { useRouter, useSegments } from "expo-router";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

/**
 * Amber "add your IBAN" payout reminder. Self-gating: renders only for a host
 * who hasn't added a bank account yet (nothing otherwise). Tapping opens the
 * IBAN form. Reused on the profile and the host/guest home pages.
 */
export function IbanReminder({ style }: { style?: StyleProp<ViewStyle> }) {
    const { user } = useAuthState();
    const router = useRouter();
    const segments = useSegments();
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();

    const inHostShell = (segments as string[]).includes("(host)");
    const isHost = user?.is_host === true;
    if (!user || !(isHost || inHostShell) || user.bank_account) return null;

    return (
        <PressableScale
            scaleTo={0.98}
            haptic="select"
            onPress={() => router.push("/edit-iban")}
            style={[styles.warn, style]}
        >
            <View style={styles.text}>
                <ThemedText
                    style={[styles.title, rtl, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {t({ ar: "لم تتم إضافة الآيبان", en: "IBAN not added" })}
                </ThemedText>
                <ThemedText
                    style={[styles.body, rtl, { fontFamily: fontFamilyFor("regular", locale) }]}
                >
                    {t({
                        ar: "أضف حسابك البنكي لاستلام أرباح حجوزاتك.",
                        en: "Add your bank account to receive your booking payouts.",
                    })}
                </ThemedText>
            </View>
            <View style={styles.btn}>
                <ThemedText
                    style={[styles.btnText, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {t({ ar: "إضافة", en: "Add" })}
                </ThemedText>
            </View>
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    warn: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        padding: Spacing[4],
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#FEF3C7",
        borderWidth: 1,
        borderColor: "#FDE68A",
    },
    text: { flex: 1, gap: 2 },
    title: { fontSize: 14, lineHeight: 19, color: "#92400E" },
    body: { fontSize: 12, lineHeight: 17, color: "#B45309" },
    btn: {
        paddingHorizontal: Spacing[4],
        paddingVertical: Spacing[2] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        backgroundColor: "#000000",
    },
    btnText: { fontSize: 13, lineHeight: 18, color: "#FFFFFF" },
});
