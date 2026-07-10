import { Image } from "expo-image";
import {
    Stack,
    useFocusEffect,
    useLocalSearchParams,
    useRouter,
} from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { useHostPlaces } from "@/components/host/place-filter";
import { DeleteIcon } from "@/components/icons/delete-icon";
import { PlusIcon } from "@/components/icons/plus-icon";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { bumpBlockingsRevision } from "@/data/blockings-revision";
import {
    deletePlaceBlocking,
    getPlaceBlockings,
    type ApiHostBlocking,
} from "@/lib/api";
import { formatDateRange } from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";
const TEXT_SECONDARY = "#6B7280";

export default function HostBlockedDatesScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const places = useHostPlaces();

    // Opened from a place's "Manage" sheet → pre-select that place.
    const params = useLocalSearchParams<{ placeId?: string }>();
    const [placeId, setPlaceId] = useState<string | null>(
        params.placeId ? params.placeId : null,
    );
    const [blocks, setBlocks] = useState<ApiHostBlocking[]>([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const activePlaceId = placeId ?? places[0]?.id ?? null;

    // Refetch on focus (so a new block from the add modal shows) and on place change.
    useFocusEffect(
        useCallback(() => {
            if (!activePlaceId) {
                setLoading(false);
                return;
            }
            let active = true;
            setLoading(true);
            getPlaceBlockings(activePlaceId)
                .then((res) => {
                    if (active) setBlocks(res.blockings);
                })
                .catch(() => {
                    if (active) setBlocks([]);
                })
                .finally(() => {
                    if (active) setLoading(false);
                });
            return () => {
                active = false;
            };
        }, [activePlaceId]),
    );

    const onDelete = (b: ApiHostBlocking) => {
        if (!activePlaceId || b.source === "ical" || deletingId) return;
        setDeletingId(b.id);
        deletePlaceBlocking(activePlaceId, b.id)
            .then(() => {
                setBlocks((prev) => prev.filter((x) => x.id !== b.id));
                bumpBlockingsRevision();
            })
            .catch(() => {})
            .finally(() => setDeletingId(null));
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <CircleBackButton variant="close" onPress={() => router.back()} />
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.headerTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "الأيام المحجوبة", en: "Blocked dates" })}
                    </ThemedText>
                    <View style={styles.spacer} />
                </View>
            </SafeAreaView>

            {places.length > 0 ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipsBar}
                    contentContainerStyle={styles.chipsRow}
                >
                    {places.map((p) => {
                        const active = p.id === activePlaceId;
                        return (
                            <PressableScale
                                key={p.id}
                                scaleTo={0.96}
                                haptic="select"
                                onPress={() => setPlaceId(p.id)}
                                style={active ? [styles.chip, styles.chipActive] : styles.chip}
                            >
                                <Image
                                    source={p.cover_photo_url ? { uri: p.cover_photo_url } : undefined}
                                    style={styles.chipImg}
                                    contentFit="cover"
                                />
                                <ThemedText
                                    numberOfLines={1}
                                    style={[
                                        active ? styles.chipTextActive : styles.chipText,
                                        { fontFamily: fontFamilyFor(active ? "bold" : "medium", locale) },
                                    ]}
                                >
                                    {pickLang(p.title_ar, p.title_en, p.title)}
                                </ThemedText>
                            </PressableScale>
                        );
                    })}
                </ScrollView>
            ) : null}

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={Colors.light.coral} />
                </View>
            ) : blocks.length === 0 ? (
                <View style={styles.center}>
                    <ThemedText
                        style={[styles.hint, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {t({ ar: "لا أيام محجوبة لهذا العقار.", en: "No blocked dates for this place." })}
                    </ThemedText>
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.list}
                >
                    {blocks.map((b) => (
                        <View key={b.id} style={styles.row}>
                            <View style={styles.rowMain}>
                                <ThemedText
                                    style={[styles.rowRange, { fontFamily: fontFamilyFor("bold", locale) }]}
                                >
                                    {formatDateRange(b.start_date, b.end_date, locale)}
                                </ThemedText>
                                <View style={styles.rowMeta}>
                                    <View style={styles.badge}>
                                        <ThemedText
                                            style={[styles.badgeText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                        >
                                            {b.source === "ical"
                                                ? t({ ar: "مُزامن", en: "Synced" })
                                                : t({ ar: "يدوي", en: "Manual" })}
                                        </ThemedText>
                                    </View>
                                    {b.reason ? (
                                        <ThemedText
                                            numberOfLines={1}
                                            style={[styles.rowReason, { fontFamily: fontFamilyFor("regular", locale) }]}
                                        >
                                            {b.reason}
                                        </ThemedText>
                                    ) : null}
                                </View>
                            </View>

                            {b.source === "ical" ? null : (
                                <PressableScale
                                    scaleTo={0.85}
                                    haptic="tap"
                                    onPress={() => onDelete(b)}
                                    style={styles.deleteBtn}
                                >
                                    {deletingId === b.id ? (
                                        <ActivityIndicator size="small" color="#DC2626" />
                                    ) : (
                                        <DeleteIcon size={18} color="#DC2626" />
                                    )}
                                </PressableScale>
                            )}
                        </View>
                    ))}
                </ScrollView>
            )}

            <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing[4] }]}>
                <PressableScale
                    scaleTo={0.97}
                    haptic="forward"
                    disabled={!activePlaceId}
                    onPress={() =>
                        router.push({
                            pathname: "/host-add-blocking",
                            params: { placeId: activePlaceId ?? "" },
                        })
                    }
                    style={[styles.addBtn, { opacity: activePlaceId ? 1 : 0.4 }]}
                >
                    <PlusIcon size={18} color="#FFFFFF" />
                    <ThemedText style={[styles.addText, { fontFamily: fontFamilyFor("bold", locale) }]}>
                        {t({ ar: "حجب تواريخ", en: "Block dates" })}
                    </ThemedText>
                </PressableScale>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    headerSafe: {
        backgroundColor: Colors.light.background,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER,
    },
    header: {
        paddingHorizontal: Spacing[4],
        paddingTop: Spacing[3],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: Colors.light.text },
    spacer: { width: 40, height: 40 },

    chipsBar: { flexGrow: 0, maxHeight: 62 },
    chipsRow: { paddingHorizontal: Spacing[5], paddingVertical: Spacing[3], gap: Spacing[2], alignItems: "center" },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        height: 40,
        paddingStart: Spacing[2],
        paddingEnd: Spacing[3] + 2,
        borderRadius: 999,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E5E5E5",
        backgroundColor: "#FFFFFF",
        maxWidth: 220,
    },
    chipActive: { backgroundColor: "#000000", borderColor: "#000000" },
    chipImg: { width: 26, height: 26, borderRadius: 8, borderCurve: "continuous", backgroundColor: "#F3F4F6" },
    chipText: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: "#4B5563" },
    chipTextActive: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: "#FFFFFF" },

    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: Spacing[8] },
    hint: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted, textAlign: "center" },

    list: { paddingHorizontal: Spacing[5], paddingTop: Spacing[2], paddingBottom: Spacing[6], gap: Spacing[3] },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingVertical: Spacing[4],
        paddingHorizontal: Spacing[4],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 14,
        elevation: 2,
    },
    rowMain: { flex: 1, gap: Spacing[2] },
    rowRange: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    rowMeta: { flexDirection: "row", alignItems: "center", gap: Spacing[2] },
    badge: {
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: "#F1F1F1",
    },
    badgeText: { fontSize: 10, lineHeight: 13, color: TEXT_SECONDARY },
    rowReason: { flex: 1, fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY },
    deleteBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: "#FEECEC",
        alignItems: "center",
        justifyContent: "center",
    },

    footer: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: DIVIDER,
        backgroundColor: Colors.light.background,
    },
    addBtn: {
        height: 54,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[2],
    },
    addText: { fontSize: 15, lineHeight: 20, color: "#FFFFFF" },
});
