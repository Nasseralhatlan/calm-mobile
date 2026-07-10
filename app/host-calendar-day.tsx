import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { HostBookingCard } from "@/components/host/host-booking-card";
import { useHostPlaces } from "@/components/host/place-filter";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import {
    getHostCalendarDay,
    type ApiHostCalendarDayDetail,
} from "@/lib/api";
import { formatBookingDate, formatDateRange } from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";
const DIVIDER = "#EEEEEE";

export default function HostCalendarDayScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const places = useHostPlaces();
    const placeTitle = (id: string) => {
        const p = places.find((x) => x.id === id);
        return p ? pickLang(p.title_ar, p.title_en, p.title) : null;
    };
    const params = useLocalSearchParams<{ date?: string; placeIds?: string }>();
    const date = params.date ?? "";
    const placeIdsKey = params.placeIds ?? "";
    const placeIds = useMemo(
        () => placeIdsKey.split(",").filter(Boolean),
        [placeIdsKey],
    );

    const [data, setData] = useState<ApiHostCalendarDayDetail | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!date) return;
        let active = true;
        setLoading(true);
        // 0 or 1 place → one call; several → one per place (single-place API), merged.
        const request =
            placeIds.length > 1
                ? Promise.all(
                      placeIds.map((id) => getHostCalendarDay({ date, place_id: id })),
                  ).then((results) => ({
                      date,
                      place_id: null,
                      bookings: results.flatMap((r) => r.bookings ?? []),
                      blockings: results.flatMap((r) => r.blockings ?? []),
                  }))
                : getHostCalendarDay({ date, place_id: placeIds[0] });
        request
            .then((res) => {
                if (active) setData(res);
            })
            .catch(() => {})
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [date, placeIds]);

    const bookings = data?.bookings ?? [];
    const blockings = data?.blockings ?? [];
    const isEmpty = !loading && bookings.length === 0 && blockings.length === 0;

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <CircleBackButton onPress={() => router.back()} />
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.headerTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {date ? formatBookingDate(date, locale) : ""}
                    </ThemedText>
                    <View style={styles.iconBtn} />
                </View>
            </SafeAreaView>

            {loading ? (
                <View style={styles.loading}>
                    <ActivityIndicator color={Colors.light.coral} />
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.scroll,
                        { paddingBottom: insets.bottom + Spacing[10] },
                    ]}
                >
                    {bookings.length > 0 ? (
                        <View style={styles.section}>
                            <ThemedText
                                style={[styles.sectionTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                            >
                                {t({ ar: "الحجوزات", en: "Bookings" })}
                            </ThemedText>
                            <View style={{ gap: Spacing[3] }}>
                                {bookings.map((b) => (
                                    <HostBookingCard key={b.id} booking={b} />
                                ))}
                            </View>
                        </View>
                    ) : null}

                    {blockings.length > 0 ? (
                        <View style={styles.section}>
                            <ThemedText
                                style={[styles.sectionTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                            >
                                {t({ ar: "الأيام المحجوبة", en: "Blocked" })}
                            </ThemedText>
                            <View style={styles.card}>
                                {blockings.map((b, i) => (
                                    <View key={b.id}>
                                        {i > 0 ? <View style={styles.divider} /> : null}
                                        <View style={[styles.blockRow, { flexDirection: "row" }]}>
                                            <View style={styles.blockDot} />
                                            <View style={{ flex: 1 }}>
                                                {placeTitle(b.place_id) ? (
                                                    <ThemedText
                                                        numberOfLines={1}
                                                        style={[styles.blockPlace, { fontFamily: fontFamilyFor("bold", locale) }]}
                                                    >
                                                        {placeTitle(b.place_id)}
                                                    </ThemedText>
                                                ) : null}
                                                <ThemedText
                                                    style={[styles.blockRange, { fontFamily: fontFamilyFor(placeTitle(b.place_id) ? "medium" : "bold", locale) }]}
                                                >
                                                    {formatDateRange(b.start_date, b.end_date, locale)}
                                                </ThemedText>
                                                {b.reason ? (
                                                    <ThemedText
                                                        style={[styles.blockReason, { fontFamily: fontFamilyFor("regular", locale) }]}
                                                    >
                                                        {b.reason}
                                                    </ThemedText>
                                                ) : null}
                                            </View>
                                            <View style={styles.sourceBadge}>
                                                <ThemedText
                                                    style={[styles.sourceText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                                >
                                                    {b.source === "ical"
                                                        ? t({ ar: "مُزامن", en: "Synced" })
                                                        : t({ ar: "يدوي", en: "Manual" })}
                                                </ThemedText>
                                            </View>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        </View>
                    ) : null}

                    {isEmpty ? (
                        <View style={styles.empty}>
                            <ThemedText
                                style={[styles.emptyText, { fontFamily: fontFamilyFor("regular", locale) }]}
                            >
                                {t({ ar: "لا حجوزات في هذا اليوم.", en: "Nothing on this day." })}
                            </ThemedText>
                        </View>
                    ) : null}
                </ScrollView>
            )}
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
        paddingTop: Spacing[4],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: TEXT_PRIMARY },
    iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },

    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    scroll: { padding: Spacing[5], gap: Spacing[5] },
    section: { gap: Spacing[3] },
    sectionTitle: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingHorizontal: Spacing[4],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 18,
        elevation: 3,
    },
    blockRow: { alignItems: "center", gap: Spacing[3], paddingVertical: Spacing[4] },
    blockDot: { width: 10, height: 10, borderRadius: 3, backgroundColor: "#9CA3AF" },
    blockPlace: { fontSize: 14.5, lineHeight: 19, color: TEXT_PRIMARY, marginBottom: 1 },
    blockRange: { fontSize: 13.5, lineHeight: 18, color: TEXT_SECONDARY },
    blockReason: { fontSize: 13, lineHeight: 18, color: TEXT_SECONDARY, marginTop: 1 },
    sourceBadge: {
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: "#F1F1F1",
    },
    sourceText: { fontSize: 10, lineHeight: 13, color: TEXT_SECONDARY },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: DIVIDER },

    empty: { paddingVertical: Spacing[16], alignItems: "center" },
    emptyText: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted, textAlign: "center" },
});
