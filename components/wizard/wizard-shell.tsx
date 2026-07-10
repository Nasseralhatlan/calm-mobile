import { useRouter } from "expo-router";
import { useEffect, useState, type ReactElement } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { ChevronDownIcon } from "@/components/icons/chevron-down-icon";
import { PressableScale } from "@/components/pressable-scale";
import { StepProgress } from "@/components/wizard/step-progress";
import { StepAmenities } from "@/components/wizard/steps/step-amenities";
import { StepBasics } from "@/components/wizard/steps/step-basics";
import { StepConfigure } from "@/components/wizard/steps/step-configure";
import { StepLocation } from "@/components/wizard/steps/step-location";
import { StepPhotos } from "@/components/wizard/steps/step-photos";
import { StepPricing } from "@/components/wizard/steps/step-pricing";
import { StepRules } from "@/components/wizard/steps/step-rules";
import { StepShowcase } from "@/components/wizard/steps/step-showcase";
import { StepType } from "@/components/wizard/steps/step-type";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAppMode } from "@/data/app-mode";
import { useAuthState } from "@/data/auth-state";
import { setConfirm } from "@/data/confirm-dialog";
import {
  STEP_ORDER,
  TOTAL_STEPS,
  WIZARD_STEPS,
  usePlaceWizard,
  type StepKey,
} from "@/data/place-wizard";
import { setStepsModal } from "@/data/steps-modal";
import { getUser } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";

const STEP_COMPONENTS: Record<StepKey, () => ReactElement> = {
  type: () => <StepType />,
  basics: () => <StepBasics />,
  location: () => <StepLocation />,
  pricing: () => <StepPricing />,
  amenities: () => <StepAmenities />,
  configure: () => <StepConfigure />,
  photos: () => <StepPhotos />,
  showcase: () => <StepShowcase />,
  rules: () => <StepRules />,
};

function renderStep(step: number) {
  const key = STEP_ORDER[step - 1];
  return key ? STEP_COMPONENTS[key]() : null;
}

export function WizardShell() {
  const { locale } = useLocale();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { updateUser } = useAuthState();
  const { setMode } = useAppMode();
  const {
    ready,
    loadError,
    state,
    canAdvance,
    saving,
    submitting,
    error,
    clearError,
    setError,
    goNext,
    goBack,
    goToStep,
    saveDraft,
    submit,
  } = usePlaceWizard();

  const { step, mode } = state;
  const isEdit = mode === "edit";
  const isLast = step === TOTAL_STEPS;

  // Open the steps overview sheet (a formSheet route, like the support modal),
  // snapshotting the state + a jump callback the route can call.
  const openSteps = () => {
    setStepsModal({
      current: step,
      maxReached: state.maxStepReached,
      mode,
      onJump: (n) => {
        clearError();
        goToStep(n);
      },
    });
    router.push("/wizard-steps");
  };

  // Collapse the footer's safe-area padding while the keyboard is up so the
  // buttons sit right above it (no dead gap).
  const [kbVisible, setKbVisible] = useState(false);
  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s = Keyboard.addListener(showEvt, () => setKbVisible(true));
    const h = Keyboard.addListener(hideEvt, () => setKbVisible(false));
    return () => {
      s.remove();
      h.remove();
    };
  }, []);

  const finish = async () => {
    const res = await submit();
    if (!res) return; // error surfaced inline
    if (mode === "create") {
      // The user now owns a place → is_host flips server-side. Refresh so
      // the host shell's guard lets them in, then switch into host mode.
      try {
        const u = await getUser();
        await updateUser(u);
      } catch {
        // non-fatal — they can still switch from profile
      }
      try {
        await setMode("host");
      } catch {}
      router.replace("/(host)/listings");
    } else {
      router.back();
    }
  };

  // "Save changes" on close (create): persist the draft, refresh the user so
  // `is_host` reflects the new place, then leave the wizard.
  const saveAndClose = async () => {
    const ok = await saveDraft();
    if (!ok) return; // error surfaced inline — keep the wizard open
    try {
      const u = await getUser();
      await updateUser(u);
    } catch {}
    router.back();
  };

  // Close (X): edit has its own Save; a fresh create with no type has nothing
  // to save. Otherwise offer Save changes / Discard.
  const handleClose = () => {
    if (mode !== "create" || !state.placeTypeId) {
      router.back();
      return;
    }
    setConfirm({
      title: t({ ar: "حفظ التغييرات؟", en: "Save your changes?" }),
      message: t({
        ar: "احفظ تقدّمك كمسودة لمتابعته لاحقًا، أو تجاهله.",
        en: "Save your progress as a draft to continue later, or discard it.",
      }),
      confirmLabel: t({ ar: "حفظ التغييرات", en: "Save changes" }),
      cancelLabel: t({ ar: "إلغاء", en: "Cancel" }),
      secondaryLabel: t({ ar: "تجاهل", en: "Discard" }),
      secondaryDestructive: true,
      onConfirm: () => void saveAndClose(),
      onSecondary: () => router.back(),
    });
    router.push("/confirm");
  };

  // Before finishing (submit/save), every step must be complete — a host can
  // reach the end by jumping via the steps sheet, or blank an earlier step
  // after passing it. List what's missing and jump to the first gap.
  const attemptFinish = () => {
    const missing: number[] = [];
    for (let n = 1; n <= TOTAL_STEPS; n++) if (!canAdvance(n)) missing.push(n);
    if (missing.length > 0) {
      const names = missing
        .map((n) => t(WIZARD_STEPS[n - 1]))
        .join(t({ ar: "، ", en: ", " }));
      setError(
        t({
          ar: `أكمل الخطوات التالية أولًا: ${names}`,
          en: `Complete these steps first: ${names}`,
        }),
      );
      goToStep(missing[0]);
      return;
    }
    clearError();
    void finish();
  };

  const onPrimary = () => {
    if (!isLast) {
      clearError();
      void goNext();
      return;
    }
    attemptFinish();
  };

  // Create gates Next per step; edit navigates freely. Submit/Save always
  // enabled (the server validates and we surface 422s inline).
  const primaryDisabled = isEdit
    ? submitting
    : isLast
      ? !canAdvance(TOTAL_STEPS) || submitting
      : !canAdvance(step) || saving;
  const primaryBusy = isLast ? submitting : saving;
  const primaryLabel = isLast
    ? isEdit
      ? t({ ar: "حفظ", en: "Save" })
      : t({ ar: "إرسال للمراجعة", en: "Submit for review" })
    : t({ ar: "التالي", en: "Next" });

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.light.coral} />
      </View>
    );
  }
  if (loadError) {
    return (
      <View style={styles.center}>
        <ThemedText
          style={[
            styles.errorBig,
            { fontFamily: fontFamilyFor("medium", locale) },
          ]}
        >
          {t({
            ar: "تعذر تحميل النموذج. حاول مرة أخرى.",
            en: "Couldn't load the form. Please try again.",
          })}
        </ThemedText>
        <PressableScale
          scaleTo={0.95}
          haptic="back"
          onPress={() => router.back()}
          style={styles.errorBtn}
        >
          <ThemedText
            style={[
              styles.errorBtnText,
              { fontFamily: fontFamilyFor("bold", locale) },
            ]}
          >
            {t({ ar: "إغلاق", en: "Close" })}
          </ThemedText>
        </PressableScale>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={0}
    >
      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.header}>
          <CircleBackButton variant="close" onPress={handleClose} />
          <PressableScale
            scaleTo={0.97}
            haptic="select"
            onPress={openSteps}
            style={styles.titleBtn}
          >
            <View style={styles.titleRow}>
              <ThemedText
                numberOfLines={1}
                style={[
                  styles.headerTitle,
                  { fontFamily: fontFamilyFor("bold", locale) },
                ]}
              >
                {t(WIZARD_STEPS[step - 1])}
              </ThemedText>
              <ChevronDownIcon size={16} color="#6B7280" />
            </View>
            <ThemedText
              style={[
                styles.headerSub,
                { fontFamily: fontFamilyFor("medium", locale) },
              ]}
            >
              {t({
                ar: `الخطوة ${step} من ${TOTAL_STEPS}`,
                en: `Step ${step} of ${TOTAL_STEPS}`,
              })}
            </ThemedText>
          </PressableScale>
          {isEdit ? (
            <PressableScale
              scaleTo={0.94}
              haptic="forward"
              onPress={attemptFinish}
              style={styles.headerAction}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={Colors.light.coral} />
              ) : (
                <ThemedText
                  style={[
                    styles.headerActionText,
                    {
                      fontFamily: fontFamilyFor("bold", locale),
                    },
                  ]}
                >
                  {t({ ar: "حفظ", en: "Save" })}
                </ThemedText>
              )}
            </PressableScale>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>
        <StepProgress
          current={step}
          total={TOTAL_STEPS}
          maxReached={state.maxStepReached}
          mode={mode}
          onJump={goToStep}
        />
      </SafeAreaView>

      {state.rejectionReason ? (
        <View style={styles.banner}>
          <ThemedText
            style={[
              styles.bannerLabel,
              { fontFamily: fontFamilyFor("bold", locale) },
            ]}
          >
            {t({ ar: "ملاحظة المراجع", en: "Reviewer feedback" })}
          </ThemedText>
          <ThemedText
            style={[
              styles.bannerText,
              { fontFamily: fontFamilyFor("regular", locale) },
            ]}
          >
            {state.rejectionReason}
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.flex}>{renderStep(step)}</View>

      <View
        style={[
          styles.footer,
          {
            paddingBottom: (kbVisible ? 0 : insets.bottom) + Spacing[3],
          },
        ]}
      >
        {error ? (
          <ThemedText
            style={[
              styles.error,
              { fontFamily: fontFamilyFor("medium", locale) },
            ]}
          >
            {error}
          </ThemedText>
        ) : null}
        <View style={styles.footerRow}>
          {step > 1 ? (
            <PressableScale
              scaleTo={0.96}
              haptic="back"
              onPress={goBack}
              style={styles.backBtn}
            >
              <ThemedText
                style={[
                  styles.backText,
                  {
                    fontFamily: fontFamilyFor("bold", locale),
                  },
                ]}
              >
                {t({ ar: "رجوع", en: "Back" })}
              </ThemedText>
            </PressableScale>
          ) : null}
          <PressableScale
            scaleTo={0.97}
            haptic="forward"
            disabled={primaryDisabled}
            onPress={onPrimary}
            style={[styles.primaryBtn, primaryDisabled && styles.primaryOff]}
          >
            {primaryBusy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <ThemedText
                style={[
                  styles.primaryText,
                  {
                    fontFamily: fontFamilyFor("bold", locale),
                  },
                ]}
              >
                {primaryLabel}
              </ThemedText>
            )}
          </PressableScale>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing[4],
    backgroundColor: Colors.light.background,
    paddingHorizontal: Spacing[8],
  },
  errorBig: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
    color: "#6B7280",
  },
  errorBtn: {
    paddingHorizontal: Spacing[6],
    paddingVertical: Spacing[3],
    borderRadius: 14,
    backgroundColor: "#000000",
  },
  errorBtnText: { fontSize: 14, color: "#FFFFFF" },

  headerSafe: {
    backgroundColor: Colors.light.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DIVIDER,
    paddingBottom: Spacing[3],
  },
  header: {
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[3],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleBtn: { flex: 1, alignItems: "center", justifyContent: "center" },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    paddingHorizontal: Spacing[2],
  },
  headerTitle: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 21,
    color: Colors.light.text,
  },
  headerSub: {
    marginTop: 1,
    fontSize: 11,
    lineHeight: 14,
    color: "#9CA3AF",
  },
  headerSpacer: { width: 40, height: 40 },
  headerAction: {
    minWidth: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing[2],
  },
  headerActionText: { fontSize: 15, color: Colors.light.coral },

  banner: {
    marginHorizontal: Spacing[5],
    marginTop: Spacing[3],
    padding: Spacing[4],
    borderRadius: 14,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FDE0E0",
    gap: Spacing[1],
  },
  bannerLabel: { fontSize: 12, lineHeight: 16, color: "#B42318" },
  bannerText: { fontSize: 13, lineHeight: 19, color: "#7F1D1D" },

  footer: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    gap: Spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: DIVIDER,
    backgroundColor: Colors.light.background,
  },
  error: {
    fontSize: 13,
    lineHeight: 18,
    color: "#DC2626",
    textAlign: "center",
  },
  footerRow: { flexDirection: "row", alignItems: "center", gap: Spacing[3] },
  backBtn: {
    height: 54,
    paddingHorizontal: Spacing[5],
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderColor: "#E5E5E5",
    alignItems: "center",
    justifyContent: "center",
  },
  backText: { fontSize: 15, color: Colors.light.text },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryOff: { opacity: 0.4 },
  primaryText: { fontSize: 15, color: "#FFFFFF" },
});
