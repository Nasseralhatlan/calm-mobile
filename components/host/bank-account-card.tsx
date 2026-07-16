import { useRouter, useSegments } from "expo-router";
import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { setConfirm } from "@/data/confirm-dialog";
import { updateProfile } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

// Group a compact IBAN into 4-char blocks: "SA0380…7519" → "SA03 8000 …".
const groupIban = (v: string) => v.replace(/(.{4})/g, "$1 ").trim();
// Collapsed summary: keep the SA prefix + last 4, mask the middle.
const maskIban = (v: string) =>
    v.length > 8 ? `${v.slice(0, 4)} •••• ${v.slice(-4)}` : v;

/**
 * Saved host payout account. Compact by default (title + masked IBAN); tap to
 * expand the full details + Edit / Unlink. Self-gating: renders only for a host
 * who HAS a bank account — the empty state is handled by IbanReminder.
 */
export function BankAccountCard({ style }: { style?: StyleProp<ViewStyle> }) {
    const { user, updateUser } = useAuthState();
    const router = useRouter();
    const segments = useSegments();
    const { locale } = useLocale();
    const t = useT();
    const isRTL = locale === "ar";
    const [expanded, setExpanded] = useState(false);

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
            <PressableScale
                onPress={() => setExpanded((v) => !v)}
                scaleTo={0.99}
                haptic="select"
                style={[styles.head, { flexDirection: isRTL ? "row-reverse" : "row" }]}
            >
                <View style={styles.headText}>
                    <ThemedText
                        style={[styles.title, startText, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "الحساب البنكي", en: "Bank account" })}
                    </ThemedText>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.preview, ltrText, { fontFamily: fontFamilyFor("medium", locale) }]}
                    >
                        {maskIban(user.bank_account)}
                    </ThemedText>
                </View>
                <IconSymbol
                    name={isRTL ? "chevron.left" : "chevron.right"}
                    size={16}
                    color="#C4C4C4"
                    style={{ transform: [{ rotate: expanded ? "90deg" : "0deg" }] }}
                />
            </PressableScale>

            {expanded ? (
                <>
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
                        style={[styles.actions, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                    >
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
                        <PressableScale haptic="select" scaleTo={0.96} onPress={unlink}>
                            <ThemedText
                                style={[styles.unlinkText, { fontFamily: fontFamilyFor("medium", locale) }]}
                            >
                                {t({ ar: "إلغاء الربط", en: "Unlink" })}
                            </ThemedText>
                        </PressableScale>
                    </View>
                </>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        paddingHorizontal: Spacing[5],
        paddingVertical: Spacing[4],
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.05,
        shadowRadius: 50,
        elevation: 4,
    },
    head: { alignItems: "center", justifyContent: "space-between", gap: Spacing[3] },
    headText: { flex: 1, gap: 2 },
    title: { fontSize: 15, lineHeight: 20, color: "#000000" },
    preview: { fontSize: 13, lineHeight: 18, color: "#6B7280", letterSpacing: 0.5 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: "#EEEEEE" },
    fields: { gap: Spacing[3] },
    field: { gap: 3 },
    fieldLabel: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },
    fieldValue: { fontSize: 15, lineHeight: 20, color: "#000000" },
    mono: { letterSpacing: 0.5 },
    actions: { alignItems: "center", justifyContent: "space-between" },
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
    unlinkText: { fontSize: 13, lineHeight: 18, color: "#C53030" },
});
