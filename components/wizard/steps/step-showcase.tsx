import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import {
  ReorderableGrid,
  type GridItem,
} from "@/components/wizard/reorderable-grid";
import { StepLayout } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import {
  FEATURED_MAX,
  usePlaceWizard,
  type UploadRow,
} from "@/data/place-wizard";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

const THUMB = 104;

// A chosen showcase tile: order number, a cover ribbon on the first, and a
// remove button. Long-press drags it (handled by ReorderableGrid).
function FeaturedThumb({
  row,
  index,
  onRemove,
}: {
  row: UploadRow;
  index: number;
  onRemove: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  return (
    <View style={styles.tileWrap}>
      <View style={styles.tile}>
        <Image
          source={{ uri: row.url ?? row.localUri }}
          recyclingKey={row.id}
          style={styles.img}
          contentFit="cover"
        />
        <View style={styles.numBadge}>
          <ThemedText
            style={[
              styles.numText,
              { fontFamily: fontFamilyFor("bold", locale) },
            ]}
          >
            {index + 1}
          </ThemedText>
        </View>
        {index === 0 ? (
          <View style={styles.coverRibbon}>
            <ThemedText
              style={[
                styles.coverText,
                { fontFamily: fontFamilyFor("bold", locale) },
              ]}
            >
              {t({ ar: "الغلاف", en: "Cover" })}
            </ThemedText>
          </View>
        ) : null}
      </View>
      <PressableScale
        scaleTo={0.85}
        haptic="tap"
        onPress={onRemove}
        style={styles.removeBtn}
      >
        <ThemedText style={styles.removeGlyph}>×</ThemedText>
      </PressableScale>
    </View>
  );
}

// A pick-from tile in the "all photos" grid: tap toggles showcase membership.
function PickThumb({
  row,
  order,
  disabled,
  onPress,
}: {
  row: UploadRow;
  order: number | null;
  disabled: boolean;
  onPress: () => void;
}) {
  const { locale } = useLocale();
  const selected = order !== null;
  return (
    <PressableScale
      scaleTo={0.94}
      haptic="select"
      disabled={disabled && !selected}
      onPress={onPress}
      style={styles.tile}
    >
      <Image
        source={{ uri: row.url ?? row.localUri }}
        recyclingKey={row.id}
        style={styles.img}
        contentFit="cover"
      />
      {selected ? (
        <View style={styles.selOverlay}>
          <View style={styles.selBadge}>
            <ThemedText
              style={[
                styles.selNum,
                { fontFamily: fontFamilyFor("bold", locale) },
              ]}
            >
              {order}
            </ThemedText>
          </View>
        </View>
      ) : disabled ? (
        <View style={styles.dimOverlay} />
      ) : null}
    </PressableScale>
  );
}

export function StepShowcase() {
  const { locale, isRTL } = useLocale();
  const rtl = useRtlText();
  const t = useT();
  const { state, toggleFeatured, reorderFeatured } = usePlaceWizard();

  // Every finished photo, in gallery order (attributes first, then extras).
  const allDone: UploadRow[] = [];
  const doneById = new Map<string, UploadRow>();
  for (const id of state.sectionOrder) {
    for (const r of state.attributeUploads[id] ?? []) {
      if (r.status === "done") {
        allDone.push(r);
        doneById.set(r.id, r);
      }
    }
  }
  for (const r of state.extraUploads) {
    if (r.status === "done") {
      allDone.push(r);
      doneById.set(r.id, r);
    }
  }

  // Chosen showcase rows, in order ([0] = cover).
  const featuredRows = state.featuredIds
    .map((id) => doneById.get(id))
    .filter((r): r is UploadRow => !!r);
  const featuredIndex = new Map(featuredRows.map((r, i) => [r.id, i]));
  const full = featuredRows.length >= FEATURED_MAX;

  const items: GridItem[] = featuredRows.map((row, i) => ({
    id: row.id,
    node: (
      <FeaturedThumb row={row} index={i} onRemove={() => toggleFeatured(row.id)} />
    ),
  }));

  return (
    <StepLayout
      title={t({ ar: "الصور الظاهرة للضيوف", en: "Photos guests see first" })}
      subtitle={t({
        ar: `هذه الصور تظهر في صفحة العقار مباشرة. باقي الصور لا تظهر إلا عند ضغط الضيف على «عرض كل الصور». اختر حتى ${FEATURED_MAX} صور ورتّبها — الأولى هي الغلاف.`,
        en: `These photos appear right on your listing's page. The rest are hidden until a guest taps “View all photos”. Pick up to ${FEATURED_MAX} and drag to reorder — the first is the cover.`,
      })}
    >
      <View style={styles.block}>
        <View style={styles.blockHead}>
          <ThemedText
            style={[
              styles.blockTitle,
              rtl,
              { fontFamily: fontFamilyFor("bold", locale) },
            ]}
          >
            {t({ ar: "تظهر في صفحة العقار", en: "Shown on the listing page" })}
          </ThemedText>
          <ThemedText
            style={[styles.count, { fontFamily: fontFamilyFor("medium", locale) }]}
          >
            {`${featuredRows.length} / ${FEATURED_MAX}`}
          </ThemedText>
        </View>
        {featuredRows.length > 0 ? (
          <ReorderableGrid
            items={items}
            size={THUMB}
            gap={Spacing[2]}
            rtl={isRTL}
            onReorder={reorderFeatured}
          />
        ) : (
          <View style={styles.empty}>
            <ThemedText
              style={[
                styles.emptyText,
                { fontFamily: fontFamilyFor("medium", locale) },
              ]}
            >
              {t({
                ar: "اضغط على الصور بالأسفل لإضافتها هنا.",
                en: "Tap the photos below to add them here.",
              })}
            </ThemedText>
          </View>
        )}
      </View>

      <View style={styles.block}>
        <ThemedText
          style={[
            styles.blockTitle,
            { fontFamily: fontFamilyFor("bold", locale) },
          ]}
        >
          {t({ ar: "كل الصور", en: "All photos" })}
        </ThemedText>
        <ThemedText
          style={[styles.blockHint, rtl, { fontFamily: fontFamilyFor("regular", locale) }]}
        >
          {t({
            ar: "اضغط على صورة لإضافتها للصور الظاهرة. غير المختارة تظهر داخل «عرض كل الصور».",
            en: "Tap a photo to feature it. Unpicked photos appear inside “View all photos”.",
          })}
        </ThemedText>
        <View style={styles.grid}>
          {allDone.map((row) => {
            const idx = featuredIndex.get(row.id);
            return (
              <PickThumb
                key={row.id}
                row={row}
                order={idx == null ? null : idx + 1}
                disabled={full}
                onPress={() => toggleFeatured(row.id)}
              />
            );
          })}
        </View>
      </View>
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing[3] },
  blockHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  blockTitle: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
  blockHint: { fontSize: 12, lineHeight: 17, color: "#9CA3AF" },
  count: { fontSize: 13, lineHeight: 18, color: "#9CA3AF" },

  empty: {
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#E2E2E2",
    backgroundColor: "#FBFBFB",
    paddingVertical: Spacing[6],
    paddingHorizontal: Spacing[4],
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    color: "#9CA3AF",
    textAlign: "center",
  },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[2] },

  tileWrap: { width: THUMB, height: THUMB },
  tile: {
    width: THUMB,
    height: THUMB,
    borderRadius: 14,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  img: { width: "100%", height: "100%" },

  numBadge: {
    position: "absolute",
    top: 5,
    insetInlineStart: 5,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: Colors.light.coral,
    alignItems: "center",
    justifyContent: "center",
  },
  numText: { fontSize: 12, lineHeight: 15, color: "#FFFFFF" },
  coverRibbon: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 3,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
  },
  coverText: { fontSize: 10, lineHeight: 13, color: "#FFFFFF" },
  removeBtn: {
    position: "absolute",
    top: -6,
    insetInlineEnd: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },
  removeGlyph: { fontSize: 15, lineHeight: 17, color: "#FFFFFF" },

  selOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(248,131,121,0.28)",
    borderWidth: 2.5,
    borderColor: Colors.light.coral,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  selBadge: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: Colors.light.coral,
    alignItems: "center",
    justifyContent: "center",
  },
  selNum: { fontSize: 14, lineHeight: 17, color: "#FFFFFF" },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
});
