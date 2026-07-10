import { StyleSheet, View } from "react-native";

import { LiveDot } from "@/components/live-dot";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import type { Locale } from "@/data/types";
import { addDaysIso, formatDayMonth, formatTime12 } from "@/lib/format";

export const PHASE_THEME = {
  ongoing: { bg: "#E7F8EE", fg: "#15803D", dot: "#22C55E" },
  upcoming: { bg: "#DBEAFE", fg: "#1D4ED8", dot: "#3B82F6" },
} as const;

type LivePhase = "ongoing" | "upcoming";
type T = (l: { ar: string; en: string }) => string;

/** Green "live" pill for ongoing, blue pill for upcoming. */
export function PhaseChip({
  phase,
  label,
  locale,
}: {
  phase: LivePhase;
  label: string;
  locale: Locale;
}) {
  const theme = PHASE_THEME[phase];
  return (
    <View style={[styles.chip, { backgroundColor: theme.bg }]}>
      <LiveDot color={theme.dot} pulse={phase === "ongoing"} />
      <ThemedText
        style={[styles.text, { color: theme.fg, fontFamily: fontFamilyFor("bold", locale) }]}
      >
        {label}
      </ThemedText>
    </View>
  );
}

/**
 * "Check-in 3:00 PM" (upcoming) / "Check-out 6:00 AM" (ongoing). When checkout
 * is the next morning, the checkout date is appended: "Check-out 6:00 AM 1 Jul".
 */
export function phaseTimeLabel(
  b: {
    check_in_time: string;
    check_out_time: string;
    end_date: string;
    checkout_next_day?: boolean;
    checkout_at?: string | null;
  },
  phase: LivePhase,
  t: T,
  locale: Locale,
): string {
  if (phase === "upcoming") {
    return `${t({ ar: "الدخول", en: "Check-in" })} ${formatTime12(b.check_in_time)}`;
  }
  const out = `${t({ ar: "الخروج", en: "Check-out" })} ${formatTime12(b.check_out_time)}`;
  if (!b.checkout_next_day) return out;
  const outDate = b.checkout_at ? b.checkout_at.slice(0, 10) : addDaysIso(b.end_date, 1);
  return `${out} ${formatDayMonth(outDate, locale)}`;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: Spacing[2] + 2,
    paddingVertical: 3,
    borderRadius: 999,
  },
  text: { fontSize: 10, lineHeight: 13 },
});
