import { Stack, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { WIZARD_STEPS } from "@/data/place-wizard";
import { getStepsModal } from "@/data/steps-modal";
import { useLocale, useT } from "@/lib/i18n";

/** Steps overview sheet — see every wizard step and jump to a reachable one. */
export default function WizardStepsScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const t = useT();
  const insets = useSafeAreaInsets();
  const cfg = getStepsModal();
  const current = cfg?.current ?? 1;
  const maxReached = cfg?.maxReached ?? 1;
  const mode = cfg?.mode ?? "create";

  const jump = (n: number) => {
    // Dismiss first, then navigate the wizard underneath (like the confirm sheet).
    router.back();
    requestAnimationFrame(() => cfg?.onJump(n));
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + Spacing[4] }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ThemedText
        style={[styles.title, { fontFamily: fontFamilyFor("bold", locale) }]}
      >
        {t({ ar: "الخطوات", en: "Steps" })}
      </ThemedText>
      <View style={styles.list}>
        {WIZARD_STEPS.map((s, i) => {
          const n = i + 1;
          const isCurrent = n === current;
          const isDone = n < current;
          const reachable = mode === "edit" || n <= maxReached;
          return (
            <PressableScale
              key={n}
              scaleTo={0.98}
              haptic="select"
              disabled={!reachable || isCurrent}
              onPress={() => jump(n)}
              style={[styles.row, isCurrent && styles.rowActive]}
            >
              <View
                style={[
                  styles.badge,
                  isCurrent
                    ? styles.badgeCurrent
                    : isDone
                      ? styles.badgeDone
                      : reachable
                        ? styles.badgeReachable
                        : styles.badgeLocked,
                ]}
              >
                <ThemedText
                  style={[
                    styles.badgeText,
                    {
                      fontFamily: fontFamilyFor("bold", locale),
                      color:
                        isDone || isCurrent
                          ? "#FFFFFF"
                          : reachable
                            ? Colors.light.text
                            : "#B8B8B8",
                    },
                  ]}
                >
                  {isDone ? "✓" : String(n)}
                </ThemedText>
              </View>
              <ThemedText
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    fontFamily: fontFamilyFor(
                      isCurrent ? "bold" : "medium",
                      locale,
                    ),
                    color: reachable ? Colors.light.text : "#B8B8B8",
                  },
                ]}
              >
                {t(s)}
              </ThemedText>
              {isCurrent ? <View style={styles.dot} /> : null}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[5],
    gap: Spacing[4],
  },
  title: { fontSize: 20, lineHeight: 26, color: Colors.light.text },
  list: { gap: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
    paddingVertical: Spacing[2] + 2,
    paddingHorizontal: Spacing[2],
    borderRadius: 14,
    borderCurve: "continuous",
  },
  rowActive: { backgroundColor: "#F6F6F6" },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeCurrent: { backgroundColor: "#000000" },
  badgeDone: { backgroundColor: Colors.light.coral },
  badgeReachable: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E2E2",
  },
  badgeLocked: { backgroundColor: "#F3F4F6" },
  badgeText: { fontSize: 13, lineHeight: 16 },
  label: { flex: 1, fontSize: 15, lineHeight: 20 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.coral,
  },
});
