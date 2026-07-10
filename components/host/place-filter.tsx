import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { getHostListings, type ApiHostListing } from "@/lib/api";
import { pickLang, useLocale, useT } from "@/lib/i18n";

/** Fetch the host's listings once (shared by the chip + the filter modal). */
export function useHostPlaces() {
  const [places, setPlaces] = useState<ApiHostListing[]>([]);
  useEffect(() => {
    let active = true;
    getHostListings()
      .then((items) => {
        if (active) setPlaces(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return places;
}

function ChevronDown({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
      <Path
        d="M3 4.5L6 7.5L9 4.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Compact black chip with a dropdown caret — lives next to the page title. */
export function PlaceFilterChip({
  value,
  places,
  onPress,
}: {
  value: string[];
  places: ApiHostListing[];
  onPress: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();

  let label: string;
  if (value.length === 0) {
    label = t({ ar: "كل العقارات", en: "All places" });
  } else if (value.length === 1) {
    const p = places.find((x) => x.id === value[0]);
    label = p ? pickLang(p.title_ar, p.title_en, p.title) : t({ ar: "عقار", en: "1 place" });
  } else {
    label = t({ ar: `${value.length} عقارات`, en: `${value.length} places` });
  }

  return (
    <PressableScale scaleTo={0.95} haptic="select" onPress={onPress} style={styles.chip}>
      <ThemedText
        numberOfLines={1}
        style={[styles.chipText, { fontFamily: fontFamilyFor("bold", locale) }]}
      >
        {label}
      </ThemedText>
      <ChevronDown color="#FFFFFF" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingStart: Spacing[3],
    paddingEnd: Spacing[2] + 2,
    borderRadius: 999,
    borderCurve: "continuous",
    backgroundColor: "#000000",
    maxWidth: 165,
  },
  chipText: { flexShrink: 1, fontSize: 12.5, lineHeight: 16, color: "#FFFFFF" },
});
