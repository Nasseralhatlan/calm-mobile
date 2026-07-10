import { Image } from "expo-image";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import {
    ReorderableGrid,
    type GridItem,
} from "@/components/wizard/reorderable-grid";
import {
    ReorderableSections,
    type ReorderItemData,
} from "@/components/wizard/reorderable-sections";
import { StepLayout } from "@/components/wizard/wizard-fields";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import {
    EXTRA_SECTION,
    PHOTOS_MIN,
    PHOTOS_PER_SECTION,
    usePlaceWizard,
    type UploadRow,
} from "@/data/place-wizard";
import { pickLang, useLocale, useRtlText, useT } from "@/lib/i18n";

const THUMB = 96;

// ---- photo thumbnail + grid ----

function Thumb({ row, section }: { row: UploadRow; section: string }) {
    const { locale } = useLocale();
    const t = useT();
    const { removePhoto, retryPhoto } = usePlaceWizard();
    const failed = row.status === "failed";

    return (
        <View style={styles.thumbWrap}>
            <PressableScale
                scaleTo={0.94}
                haptic="tap"
                disabled={!failed}
                onPress={() => {
                    if (failed) retryPhoto(section, row.id);
                }}
                style={styles.thumb}
            >
                <Image
                    source={{ uri: row.url ?? row.localUri }}
                    recyclingKey={row.id}
                    style={styles.thumbImg}
                    contentFit="cover"
                />
                {row.status === "uploading" ? (
                    <View style={styles.overlay}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    </View>
                ) : null}
                {failed ? (
                    <View style={[styles.overlay, styles.overlayFail]}>
                        <ThemedText
                            style={[
                                styles.retryText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "إعادة", en: "Retry" })}
                        </ThemedText>
                    </View>
                ) : null}
            </PressableScale>
            <PressableScale
                scaleTo={0.85}
                haptic="tap"
                onPress={() => removePhoto(section, row.id)}
                style={styles.removeBtn}
            >
                <ThemedText style={styles.removeGlyph}>×</ThemedText>
            </PressableScale>
        </View>
    );
}

function PhotoGrid({ section }: { section: string }) {
    const { locale, isRTL } = useLocale();
    const t = useT();
    const { state, addPhotos, reorderPhotos } = usePlaceWizard();
    const rows =
        section === EXTRA_SECTION
            ? state.extraUploads
            : (state.attributeUploads[section] ?? []);
    const full = rows.length >= PHOTOS_PER_SECTION;

    const items: GridItem[] = rows.map((row) => ({
        id: row.id,
        node: <Thumb row={row} section={section} />,
    }));

    const addTile = !full ? (
        <PressableScale
            scaleTo={0.94}
            haptic="select"
            onPress={() => void addPhotos(section)}
            style={styles.addTile}
        >
            <ThemedText style={styles.addPlus}>+</ThemedText>
            <ThemedText
                style={[
                    styles.addText,
                    { fontFamily: fontFamilyFor("medium", locale) },
                ]}
            >
                {t({ ar: "إضافة", en: "Add" })}
            </ThemedText>
        </PressableScale>
    ) : undefined;

    // Map the dragged id order back to rows and commit.
    const handleReorder = (ids: string[]) => {
        const byId = new Map(rows.map((r) => [r.id, r] as const));
        const next = ids
            .map((id) => byId.get(id))
            .filter((r): r is UploadRow => !!r);
        reorderPhotos(section, next);
    };

    return (
        <ReorderableGrid
            items={items}
            size={THUMB}
            gap={Spacing[2]}
            rtl={isRTL}
            onReorder={handleReorder}
            footer={addTile}
        />
    );
}

// A fixed-height header — the drag zone; also what a section collapses to.
function SectionHeader({
    title,
    required,
}: {
    title: string;
    required?: boolean;
}) {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    return (
        <View style={styles.head}>
            <ThemedText style={styles.grip}>⋮⋮</ThemedText>
            <ThemedText
                numberOfLines={1}
                style={[styles.headTitle, rtl, { fontFamily: fontFamilyFor("bold", locale) }]}
            >
                {title}
            </ThemedText>
            {required ? (
                <View style={styles.reqTag}>
                    <ThemedText
                        style={[
                            styles.reqText,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "مطلوب", en: "Required" })}
                    </ThemedText>
                </View>
            ) : null}
        </View>
    );
}

export function StepPhotos() {
    const { locale } = useLocale();
    const rtl = useRtlText();
    const t = useT();
    const {
        state,
        attrDefs,
        donePhotoCount,
        missingRequiredSections,
        reorderSections,
    } = usePlaceWizard();

    const attrSections = state.sectionOrder.filter((id) => {
        if (!state.selected[id]) return false;
        const rule = attrDefs[id]?.photo_rule;
        return rule === "required" || rule === "optional";
    });

    const enough = donePhotoCount >= PHOTOS_MIN;

    const items: ReorderItemData[] = attrSections.map((id) => ({
        id,
        header: (
            <SectionHeader
                title={
                    attrDefs[id]
                        ? pickLang(attrDefs[id].name_ar, attrDefs[id].name_en)
                        : ""
                }
                required={attrDefs[id]?.photo_rule === "required"}
            />
        ),
        body: (
            <View style={styles.body}>
                <PhotoGrid section={id} />
            </View>
        ),
    }));

    // Reorder just the photo sections, keeping every other amenity in place.
    const handleReorder = (newPhotoOrder: string[]) => {
        const photoSet = new Set(newPhotoOrder);
        let pi = 0;
        const next = state.sectionOrder.map((id) =>
            photoSet.has(id) ? newPhotoOrder[pi++] : id,
        );
        reorderSections(next);
    };

    return (
        <StepLayout
            title={t({ ar: "الصور", en: "Photos" })}
            subtitle={t({
                ar: "أضف 5 صور على الأقل. ستختار الصور المعروضة في الخطوة التالية.",
                en: "Add at least 5 photos. You'll choose which to showcase next.",
            })}
        >
            <View style={[styles.summary, enough ? styles.summaryOk : null]}>
                <ThemedText
                    style={[
                        styles.summaryText,
                        rtl,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({
                        ar: `${donePhotoCount} / ${PHOTOS_MIN} صور`,
                        en: `${donePhotoCount} / ${PHOTOS_MIN} photos`,
                    })}
                </ThemedText>
                {missingRequiredSections.length > 0 ? (
                    <ThemedText
                        style={[
                            styles.summaryWarn,
                            rtl,
                            { fontFamily: fontFamilyFor("medium", locale) },
                        ]}
                    >
                        {t({
                            ar: "بعض المرافق المطلوبة تحتاج صورة.",
                            en: "Some required amenities still need a photo.",
                        })}
                    </ThemedText>
                ) : null}
            </View>

            <View style={styles.hint}>
                <ThemedText style={styles.hintGlyph}>⇅</ThemedText>
                <ThemedText
                    style={[
                        styles.hintText,
                        { fontFamily: fontFamilyFor("medium", locale) },
                    ]}
                >
                    {t({
                        ar: "اضغط مطوّلًا لسحب وإعادة ترتيب الأقسام أو الصور",
                        en: "Long-press to drag & reorder sections or photos",
                    })}
                </ThemedText>
            </View>

            {items.length > 0 ? (
                <ReorderableSections items={items} onReorder={handleReorder} />
            ) : null}

            {/* General bucket — always last, not reorderable. */}
            <View>
                <SectionHeader title={t({ ar: "صور أخرى", en: "Other photos" })} />
                <View style={styles.body}>
                    <PhotoGrid section={EXTRA_SECTION} />
                </View>
            </View>
        </StepLayout>
    );
}

const styles = StyleSheet.create({
    summary: {
        padding: Spacing[3],
        borderRadius: 12,
        backgroundColor: "#FBFBFB",
        borderWidth: 1,
        borderColor: "#EFEFEF",
        gap: Spacing[1],
    },
    summaryOk: { backgroundColor: "#F1FBF4", borderColor: "#CDEBD6" },
    summaryText: { fontSize: 14, color: Colors.light.text },
    summaryWarn: { fontSize: 12, lineHeight: 16, color: "#B45309" },

    hint: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
        paddingVertical: Spacing[1],
    },
    hintGlyph: { fontSize: 15, lineHeight: 18, color: Colors.light.coral },
    hintText: { fontSize: 12, lineHeight: 16, color: "#9CA3AF" },

    head: {
        height: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
    },
    grip: { fontSize: 16, lineHeight: 20, color: "#C4C4C4" },
    headTitle: {
        flex: 1,
        fontSize: 16,
        lineHeight: 21,
        color: Colors.light.text,
    },
    reqTag: {
        paddingHorizontal: Spacing[2],
        paddingVertical: 2,
        borderRadius: 999,
        backgroundColor: "#FEE4E2",
    },
    reqText: { fontSize: 10, lineHeight: 14, color: "#B42318" },
    body: { paddingBottom: Spacing[2] },

    thumbWrap: { width: THUMB, height: THUMB },
    thumb: {
        width: THUMB,
        height: THUMB,
        borderRadius: 14,
        borderCurve: "continuous",
        overflow: "hidden",
        backgroundColor: "#F3F4F6",
    },
    thumbImg: { width: "100%", height: "100%" },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.35)",
    },
    overlayFail: { backgroundColor: "rgba(178,35,24,0.55)" },
    retryText: { fontSize: 12, color: "#FFFFFF" },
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
    addTile: {
        width: THUMB,
        height: THUMB,
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1.5,
        borderColor: "#D8D8D8",
        borderStyle: "dashed",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        backgroundColor: "#FCFCFC",
    },
    addPlus: { fontSize: 24, lineHeight: 26, color: "#9CA3AF" },
    addText: { fontSize: 12, color: "#9CA3AF" },
});
