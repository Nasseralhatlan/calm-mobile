import { useRouter, useSegments } from "expo-router";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { setConfirm } from "@/data/confirm-dialog";
import { updateProfile } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

// Group a compact IBAN into 4-char blocks for readability:
// "SA0380000000608010167519" → "SA03 8000 0000 6080 1016 7519".
const groupIban = (v: string) => v.replace(/(.{4})/g, "$1 ").trim();

/**
 * Saved host payout account, shown as a card (mirrors the profile identity
 * card). Self-gating: renders only for a host who HAS a bank account — the
 * empty state is handled by IbanReminder. Tapping "Edit" reopens the form;
 * "Unlink" clears the trio behind a confirmation. Reused on profile + finance.
 */
export function BankAccountCard({ style }: { style?: StyleProp<ViewStyle> }) {
    const { user, updateUser } = useAuthState();
    const router = useRouter();
    const segments = useSegments();
    const { locale } = useLocale();
    const t = useT();
    const isRTL = locale === "ar";

    const inHostShell = (segments as string[]).includes("(host)");
    const isHost = user?.is_host === true;
    if (!user || !(isHost || inHostShell) || !user.bank_account) return null;

    const startText = {
        textAlign: "left" as const,
        writingDirection: (isRTL ? "rtl" : "ltr") as "rtl" | "ltr",
    };
    const ltrText = {
        textAlign: "left" as const,
        writingDirection: "ltr" as const,
    };

    const fields: { key: string; label: string; value: string; mono?: boolean }[] = [];
    if (user.bank) {
        fields.push({ key: "bank", label: t({ ar: "البنك", en: "Bank" }), value: user.bank });
    }
    fields.push({
        key: "iban",
        label: t({ ar: "رقم الآيبان", en: "IBAN" }),
        value: groupIban(user.bank_account),
        mono: true,
    });
    if (user.bank_account_name) {
        fields.push({
            key: "holder",
            label: t({ ar: "اسم صاحب الحساب", en: "Account holder" }),
            value: user.bank_account_name,
        });
    }

    const unlink = () => {
        setConfirm({
            title: t({ ar: "إلغاء ربط الحساب البنكي", en: "Unlink bank account" }),
            message: t({
                ar: "لن تتمكّن من استلام أرباح حجوزاتك حتى تضيف حساباً بنكياً مرة أخرى.",
                en: "You won’t be able to receive booking payouts until you add a bank account again.",
            }),
            confirmLabel: t({ ar: "إلغاء الربط", en: "Unlink" }),
            cancelLabel: t({ ar: "تراجع", en: "Cancel" }),
            destructive: true,
            onConfirm: async () => {
                try {
                    const updated = await updateProfile({
                        bank_account: null,
                        bank: null,
                        bank_account_name: null,
                    });
                    await updateUser(updated);
                } catch {
                    // Leave the card in place on failure; the user can retry.
                }
            },
        });
        router.push("/confirm");
    };

    return (
        <View style={[styles.card, style]}>
            <View
                style={[
                    styles.header,
                    { flexDirection: isRTL ? "row-reverse" : "row" },
                ]}
            >
                <ThemedText
                    style={[styles.title, startText, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                    {t({ ar: "الحساب البنكي", en: "Bank account" })}
                </ThemedText>
                <PressableScale
                    haptic="select"
                    scaleTo={0.95}
                    onPress={() => router.push("/edit-iban")}
                    style={styles.editBtn}
                >
                    <ThemedText
                        style={[styles.editText, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "تعديل", en: "Edit" })}
                    </ThemedText>
                </PressableScale>
            </View>

            <View style={styles.divider} />

            <View style={styles.fields}>
                {fields.map((f) => (
                    <View key={f.key} style={styles.field}>
                        <ThemedText
                            style={[
                                styles.fieldLabel,
                                startText,
                                { fontFamily: fontFamilyFor("medium", locale) },
                            ]}
                        >
                            {f.label}
                        </ThemedText>
                        <ThemedText
                            numberOfLines={1}
                            style={[
                                styles.fieldValue,
                                f.mono ? ltrText : startText,
                                f.mono && styles.mono,
                                { fontFamily: fontFamilyFor(f.mono ? "medium" : "regular", locale) },
                            ]}
                        >
                            {f.value}
                        </ThemedText>
                    </View>
                ))}
            </View>

            <View
                style={[styles.unlinkRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}
            >
                <PressableScale haptic="select" scaleTo={0.96} onPress={unlink}>
                    <ThemedText
                        style={[styles.unlinkText, { fontFamily: fontFamilyFor("medium", locale) }]}
                    >
                        {t({ ar: "إلغاء ربط الحساب", en: "Unlink account" })}
                    </ThemedText>
                </PressableScale>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 24,
        borderCurve: "continuous",
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[4],
        paddingBottom: Spacing[5],
        gap: Spacing[4],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.05,
        shadowRadius: 50,
        elevation: 4,
    },
    header: { alignItems: "center", justifyContent: "space-between" },
    title: { fontSize: 16, lineHeight: 21, color: "#000000" },
    editBtn: {
        paddingVertical: Spacing[2],
        paddingHorizontal: Spacing[4],
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#EAEAEA",
        backgroundColor: "#FFFFFF",
    },
    editText: { fontSize: 13, lineHeight: 18, color: "#000000" },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: "#EEEEEE" },
    fields: { gap: Spacing[3] },
    field: { gap: 3 },
    fieldLabel: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },
    fieldValue: { fontSize: 15, lineHeight: 20, color: "#000000" },
    mono: { letterSpacing: 0.5 },
    unlinkRow: {},
    unlinkText: { fontSize: 13, lineHeight: 18, color: "#C53030" },
});
