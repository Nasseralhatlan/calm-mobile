import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { ApiError, updateProfile } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";

// Saudi IBAN: "SA" + 22 digits (24 chars). Normalize (strip spaces, uppercase)
// to mirror the backend, which accepts grouped input like "SA03 8000 ...".
const normalizeIban = (v: string) => v.replace(/\s+/g, "").toUpperCase();
const isValidSaIban = (v: string) => /^SA\d{22}$/.test(v);

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  hint?: string;
  /** Latin/LTR field (the IBAN) — pins alignment left and adds letter spacing. */
  mono?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "words" | "characters";
  maxLength?: number;
};

// Label + input with an overlay placeholder. A native RN placeholder on Arabic
// text mis-shapes (no writingDirection), so we render our own ThemedText
// placeholder that respects direction. Module-scope so it never remounts.
function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  mono = false,
  keyboardType,
  autoCapitalize = "none",
  maxLength,
}: FieldProps) {
  const { locale } = useLocale();
  const isRTL = locale === "ar";
  const dir = mono ? "ltr" : isRTL ? "rtl" : "ltr";
  return (
    <View style={styles.field}>
      <ThemedText
        style={[
          styles.fieldLabel,
          {
            fontFamily: fontFamilyFor("medium", locale),
            textAlign: "left",
            writingDirection: isRTL ? "rtl" : "ltr",
          },
        ]}
      >
        {label}
      </ThemedText>
      <View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          autoComplete="off"
          maxLength={maxLength}
          textAlign="left"
          style={[
            styles.input,
            mono && styles.inputMono,
            { fontFamily: fontFamilyFor("medium", locale), writingDirection: dir },
          ]}
        />
        {!value ? (
          <View pointerEvents="none" style={styles.placeholderOverlay}>
            <ThemedText
              numberOfLines={1}
              style={[
                styles.placeholderText,
                mono && styles.placeholderMono,
                {
                  fontFamily: fontFamilyFor("medium", locale),
                  textAlign: "left",
                  writingDirection: dir,
                },
              ]}
            >
              {placeholder}
            </ThemedText>
          </View>
        ) : null}
      </View>
      {hint ? (
        <ThemedText
          style={[
            styles.hint,
            {
              fontFamily: fontFamilyFor("regular", locale),
              textAlign: "left",
              writingDirection: isRTL ? "rtl" : "ltr",
            },
          ]}
        >
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

export default function EditIbanScreen() {
  const router = useRouter();
  const t = useT();
  const { locale } = useLocale();
  const isRTL = locale === "ar";
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuthState();

  // Keep the Save button above the keyboard (a plain KeyboardAvoidingView is
  // unreliable inside a presented modal — mirrors edit-profile).
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s = Keyboard.addListener(showEvt, (e) =>
      setKb(e.endCoordinates.height),
    );
    const h = Keyboard.addListener(hideEvt, () => setKb(0));
    return () => {
      s.remove();
      h.remove();
    };
  }, []);

  const [bank, setBank] = useState(user?.bank ?? "");
  const [bankAccount, setBankAccount] = useState(user?.bank_account ?? "");
  const [holderName, setHolderName] = useState(user?.bank_account_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => {
    if (error) setError(null);
  };

  const onSave = async () => {
    if (!user || saving) return;
    const value = normalizeIban(bankAccount);
    if (!isValidSaIban(value)) {
      setError(
        t({
          ar: "أدخل رقم آيبان سعودي صحيح (يبدأ بـ SA ويتكوّن من ٢٤ خانة).",
          en: "Enter a valid Saudi IBAN (starts with SA, 24 characters).",
        }),
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateProfile({
        bank_account: value,
        bank: bank.trim() || null,
        bank_account_name: holderName.trim() || null,
      });
      await updateUser(updated);
      router.back();
    } catch (err) {
      if (err instanceof ApiError) {
        const errs = (
          err.payload as { errors?: Record<string, string[]> } | undefined
        )?.errors;
        const first = errs ? Object.values(errs)[0]?.[0] : undefined;
        setError(
          first || err.message || t({ ar: "تعذر الحفظ", en: "Could not save" }),
        );
      } else {
        setError(t({ ar: "حدث خطأ ما", en: "Something went wrong" }));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <View style={{ flex: 1, paddingBottom: kb }}>
          <View style={styles.header}>
            <PressableScale
              onPress={() => router.back()}
              scaleTo={0.88}
              haptic="back"
              style={styles.closeBtn}
            >
              <IconSymbol name="xmark" size={18} color={TEXT_PRIMARY} />
            </PressableScale>
            <View style={styles.titleCenter} pointerEvents="none">
              <ThemedText
                style={[styles.title, { fontFamily: fontFamilyFor("bold", locale) }]}
              >
                {t({ ar: "الحساب البنكي", en: "Bank account" })}
              </ThemedText>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
          >
            <ThemedText
              style={[
                styles.intro,
                {
                  fontFamily: fontFamilyFor("regular", locale),
                  textAlign: "left",
                  writingDirection: isRTL ? "rtl" : "ltr",
                },
              ]}
            >
              {t({
                ar: "نحوّل أرباح حجوزاتك إلى هذا الحساب البنكي.",
                en: "We transfer your booking earnings to this bank account.",
              })}
            </ThemedText>

            <Field
              label={t({ ar: "اسم البنك", en: "Bank name" })}
              value={bank}
              onChangeText={(v) => {
                setBank(v);
                clearError();
              }}
              placeholder={t({ ar: "مثال: مصرف الراجحي", en: "e.g. Al Rajhi Bank" })}
              autoCapitalize="words"
              maxLength={120}
            />

            <Field
              label={t({ ar: "رقم الآيبان (IBAN)", en: "IBAN" })}
              value={bankAccount}
              onChangeText={(v) => {
                setBankAccount(v);
                clearError();
              }}
              placeholder="SA00 0000 0000 0000 0000 0000"
              mono
              autoCapitalize="characters"
              maxLength={34}
            />

            <Field
              label={t({ ar: "اسم صاحب الحساب", en: "Account holder name" })}
              value={holderName}
              onChangeText={(v) => {
                setHolderName(v);
                clearError();
              }}
              placeholder={t({
                ar: "الاسم كما هو مكتوب في الحساب",
                en: "As written on the account",
              })}
              hint={t({
                ar: "يُستخدم كاسم المستفيد عند تحويل الأرباح.",
                en: "Used as the beneficiary name for payouts.",
              })}
              autoCapitalize="words"
              maxLength={120}
            />

            {error ? (
              <ThemedText
                style={[
                  styles.error,
                  {
                    fontFamily: fontFamilyFor("regular", locale),
                    textAlign: "left",
                    writingDirection: isRTL ? "rtl" : "ltr",
                  },
                ]}
              >
                {error}
              </ThemedText>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: kb > 0 ? Spacing[3] : insets.bottom + Spacing[3] },
            ]}
          >
            <PressableScale
              onPress={onSave}
              disabled={saving}
              scaleTo={0.98}
              haptic="forward"
              style={[styles.saveBtn, { opacity: saving ? 0.6 : 1 }]}
            >
              {saving ? (
                <Spinner size={20} />
              ) : (
                <ThemedText
                  style={[styles.saveText, { fontFamily: fontFamilyFor("bold", locale) }]}
                >
                  {t({ ar: "حفظ", en: "Save" })}
                </ThemedText>
              )}
            </PressableScale>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  header: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[3],
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EEEEEE",
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    alignSelf: "flex-start",
    zIndex: 2,
  },
  titleCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 17, lineHeight: 23, color: TEXT_PRIMARY },

  scroll: { padding: Spacing[5], gap: Spacing[5], paddingBottom: Spacing[10] },
  intro: { fontSize: 14, lineHeight: 21, color: TEXT_SECONDARY },

  field: { gap: Spacing[2] },
  fieldLabel: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },
  input: {
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    borderCurve: "continuous",
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[4],
    fontSize: 15,
    color: TEXT_PRIMARY,
  },
  inputMono: { letterSpacing: 0.5 },
  placeholderOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: Spacing[4],
    justifyContent: "center",
  },
  placeholderText: { fontSize: 15, color: "#C7C7C7" },
  placeholderMono: { letterSpacing: 0.5 },
  hint: { fontSize: 12, lineHeight: 17, color: "#9CA3AF" },
  error: { fontSize: 13, lineHeight: 18, color: "#C53030" },

  footer: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EEEEEE",
  },
  saveBtn: {
    backgroundColor: "#000000",
    paddingVertical: Spacing[4],
    borderRadius: 14,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 53,
  },
  saveText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },
});
