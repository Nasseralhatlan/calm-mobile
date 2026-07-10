import { StyleSheet, View } from "react-native";

import { PHASE_THEME } from "@/components/booking-phase-chip";
import { ThemedText } from "@/components/themed-text";
import { Radius, Spacing, fontFamilyFor } from "@/constants/theme";
import type { Locale } from "@/data/types";
import { useCountdown } from "@/lib/countdown";
import { useT } from "@/lib/i18n";

type LivePhase = "ongoing" | "upcoming";
type T = (l: { ar: string; en: string }) => string;
type Seg = { value: string; label: string };

// Up to 3 segments (big number + full unit label), dropping leading zero units.
function timerSegments(ms: number, t: T): Seg[] {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const en = (n: number, sing: string, plur: string) => (n === 1 ? sing : plur);
  const day = (n: number) => ({ value: String(n), label: t({ ar: "يوم", en: en(n, "day", "days") }) });
  const hour = (n: number) => ({ value: String(n), label: t({ ar: "ساعة", en: en(n, "hour", "hours") }) });
  const min = (n: number) => ({ value: String(n), label: t({ ar: "دقيقة", en: en(n, "minute", "minutes") }) });
  const sec = (n: number) => ({ value: String(n), label: t({ ar: "ثانية", en: en(n, "second", "seconds") }) });
  if (d > 0) return [day(d), hour(h), min(m)];
  if (h > 0) return [hour(h), min(m), sec(s)];
  return [min(m), sec(s)];
}

/** Compact live countdown card: "Time until check-out/in" + segmented timer. */
export function BookingPhaseTimer({
  phase,
  targetIso,
  locale,
}: {
  phase: LivePhase;
  targetIso: string | null;
  locale: Locale;
}) {
  const t = useT();
  const timer = useCountdown(targetIso);
  const fg = PHASE_THEME[phase].fg;
  const bg = PHASE_THEME[phase].bg;

  return (
    <View style={[styles.card, { backgroundColor: bg }]}>
      <ThemedText
        style={[styles.caption, { color: fg, fontFamily: fontFamilyFor("medium", locale) }]}
      >
        {phase === "ongoing"
          ? t({ ar: "الوقت حتى المغادرة", en: "Time until check-out" })
          : t({ ar: "الوقت حتى الوصول", en: "Time until check-in" })}
      </ThemedText>
      {timer.ms > 0 ? (
        <View style={styles.row}>
          {timerSegments(timer.ms, t).map((seg, i) => (
            <View key={i} style={styles.seg}>
              <ThemedText
                style={[styles.value, { color: fg, fontFamily: fontFamilyFor("bold", locale) }]}
              >
                {seg.value}
              </ThemedText>
              <ThemedText
                style={[styles.label, { color: fg, fontFamily: fontFamilyFor("regular", locale) }]}
              >
                {seg.label}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : (
        <ThemedText
          style={[styles.value, { color: fg, fontFamily: fontFamilyFor("bold", locale) }]}
        >
          {t({ ar: "الآن", en: "now" })}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderCurve: "continuous",
    paddingVertical: Spacing[3],
    paddingHorizontal: Spacing[4],
    alignItems: "center",
    gap: Spacing[2],
  },
  caption: { fontSize: 12, lineHeight: 16 },
  row: { flexDirection: "row", gap: Spacing[5], alignItems: "flex-start" },
  seg: { alignItems: "center", minWidth: 40, gap: 1 },
  value: { fontSize: 24, lineHeight: 28 },
  label: { fontSize: 10, lineHeight: 13, opacity: 0.85 },
});
