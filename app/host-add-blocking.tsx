import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { useHostPlaces } from "@/components/host/place-filter";
import { PressableScale } from "@/components/pressable-scale";
import { WhenContent, type DateRange } from "@/components/search/when-content";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { bumpBlockingsRevision } from "@/data/blockings-revision";
import { ApiError, createPlaceBlocking } from "@/lib/api";
import { dateKey } from "@/lib/date-key";
import { formatDateRange } from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";

export default function HostAddBlockingScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const isRTL = locale === "ar";
    const places = useHostPlaces();
    const params = useLocalSearchParams<{ placeId?: string }>();

    const [placeId, setPlaceId] = useState<string | null>(params.placeId || null);
    const [range, setRange] = useState<DateRange>({ start: null, end: null });
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fall back to the first listing until one is explicitly picked.
    const activePlaceId = placeId ?? places[0]?.id ?? null;
    const canSubmit = !!activePlaceId && !!range.start && !submitting;

    const submit = () => {
        if (!activePlaceId || !range.start) return;
        setSubmitting(true);
        setError(null);
        const start = dateKey(range.start);
        const end = dateKey(range.end ?? range.start);
        createPlaceBlocking(activePlaceId, {
            start_date: start,
            end_date: end,
            reason: reason.trim() || null,
        })
            .then(() => {
                bumpBlockingsRevision();
                router.back();
            })
            .catch((e) => {
                if (e instanceof ApiError && e.status === 422) {
                    const errs = (e.payload as { errors?: Record<string, string[]> })?.errors;
                    const first = errs ? Object.values(errs)[0] : null;
                    setError(
                        Array.isArray(first) && first[0]
                            ? first[0]
                            : t({ ar: "تواريخ غير صالحة.", en: "Invalid dates." }),
                    );
                } else {
                    setError(
                        t({
                            ar: "تعذر حجب التواريخ. حاول مرة أخرى.",
                            en: "Couldn't block these dates. Try again.",
                        }),
                    );
                }
            })
            .finally(() => setSubmitting(false));
    };

    const rangeSummary = range.start
        ? formatDateRange(dateKey(range.start), dateKey(range.end ?? range.start), locale)
        : null;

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
                        {t({ ar: "حجب تواريخ", en: "Block dates" })}
                    </ThemedText>
                    <View style={styles.spacer} />
                </View>
            </SafeAreaView>

            <View style={styles.top}>
                <ThemedText style={[styles.label, { fontFamily: fontFamilyFor("bold", locale) }]}>
                    {t({ ar: "العقار", en: "Place" })}
                </ThemedText>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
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

                <View style={styles.reasonWrap}>
                    <TextInput
                        value={reason}
                        onChangeText={setReason}
                        textAlign={isRTL ? "right" : "left"}
                        style={[
                            styles.reason,
                            { fontFamily: fontFamilyFor("medium", locale) },
                        ]}
                    />
                    {!reason ? (
                        <View
                            pointerEvents="none"
                            style={styles.reasonPlaceholderBox}
                        >
                            <ThemedText
                                numberOfLines={1}
                                style={[
                                    styles.reasonPlaceholder,
                                    {
                                        fontFamily: fontFamilyFor("medium", locale),
                                        textAlign: isRTL ? "right" : "left",
                                        writingDirection: isRTL ? "rtl" : "ltr",
                                    },
                                ]}
                            >
                                {t({
                                    ar: "السبب (اختياري) — مثال: صيانة",
                                    en: "Reason (optional) — e.g. Maintenance",
                                })}
                            </ThemedText>
                        </View>
                    ) : null}
                </View>
            </View>

            <View style={styles.calendar}>
                <WhenContent range={range} onChange={setRange} />
            </View>

            <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing[4] }]}>
                {error ? (
                    <ThemedText style={[styles.error, { fontFamily: fontFamilyFor("medium", locale) }]}>
                        {error}
                    </ThemedText>
                ) : null}
                <PressableScale
                    scaleTo={0.97}
                    haptic="forward"
                    disabled={!canSubmit}
                    onPress={submit}
                    style={[styles.submitBtn, { opacity: canSubmit ? 1 : 0.4 }]}
                >
                    {submitting ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <ThemedText style={[styles.submitText, { fontFamily: fontFamilyFor("bold", locale) }]}>
                            {rangeSummary
                                ? t({ ar: `حجب ${rangeSummary}`, en: `Block ${rangeSummary}` })
                                : t({ ar: "اختر التواريخ", en: "Select dates" })}
                        </ThemedText>
                    )}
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

    top: { paddingHorizontal: Spacing[5], paddingTop: Spacing[4], gap: Spacing[2] },
    label: { fontSize: 13, lineHeight: 18, color: "#6B7280" },
    chipsRow: { gap: Spacing[2], paddingVertical: Spacing[1] },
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

    reasonWrap: { marginTop: Spacing[2], position: "relative" },
    reason: {
        height: 46,
        paddingHorizontal: Spacing[4],
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: "#E8E8E8",
        backgroundColor: "#FAFAFA",
        fontSize: 14,
        color: Colors.light.text,
    },
    reasonPlaceholderBox: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        paddingHorizontal: Spacing[4],
        justifyContent: "center",
    },
    reasonPlaceholder: { width: "100%", fontSize: 14, color: "#9CA3AF" },

    // WhenContent has no internal side padding — it relies on this wrapper
    // (same as booking/[id]/dates.tsx). Keep it in sync with `styles.top`.
    calendar: {
        flex: 1,
        marginTop: Spacing[2],
        paddingHorizontal: Spacing[5],
    },

    footer: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
        gap: Spacing[2],
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: DIVIDER,
        backgroundColor: Colors.light.background,
    },
    error: { fontSize: 13, lineHeight: 18, color: "#DC2626", textAlign: "center" },
    submitBtn: {
        height: 54,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        alignItems: "center",
        justifyContent: "center",
    },
    submitText: { fontSize: 15, lineHeight: 20, color: "#FFFFFF" },
});
