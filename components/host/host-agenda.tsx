import { useFocusEffect } from "expo-router";
import {
    forwardRef,
    useCallback,
    useImperativeHandle,
    useMemo,
    useState,
} from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { HostBookingCard } from "@/components/host/host-booking-card";
import { SkeletonBlock } from "@/components/skeleton-block";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { getHostBookings, type ApiHostBookingItem } from "@/lib/api";
import { dateKey, riyadhToday } from "@/lib/date-key";
import { toLocaleDigits } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_MUTED = "#9CA3AF";

function weekdayShort(date: Date, locale: "ar" | "en"): string {
    const opts: Intl.DateTimeFormatOptions = { weekday: "short" };
    try {
        return new Intl.DateTimeFormat(
            locale === "ar" ? "ar-SA-u-ca-gregory" : "en-US",
            opts,
        ).format(date);
    } catch {
        return new Intl.DateTimeFormat("en-US", opts).format(date);
    }
}

type Row = { booking: ApiHostBookingItem; showDate: boolean };

export interface HostAgendaHandle {
    refresh: () => Promise<void>;
}

/**
 * Agenda / list view for the Bookings tab — ongoing + upcoming bookings in
 * chronological order, with the day on the start (left) and the booking card on
 * the end (right), the date shown once per day. Cancelled bookings are omitted.
 */
export const HostAgenda = forwardRef<HostAgendaHandle, { placeIds: string[] }>(
    function HostAgenda({ placeIds }, ref) {
    const { locale } = useLocale();
    const t = useT();
    const { token } = useAuthState();
    const isRTL = locale === "ar";

    const [items, setItems] = useState<ApiHostBookingItem[]>([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(
        async (p: number, replace: boolean) => {
            // The API filters by a single place; for a multi-select we fetch all
            // and filter client-side below.
            const single = placeIds.length === 1 ? placeIds[0] : undefined;
            const res = await getHostBookings({ page: p, per_page: 30, place_id: single });
            setItems((prev) => (replace ? res.items : [...prev, ...res.items]));
            setPage(res.pagination.page);
            setHasMore(res.pagination.has_more);
            setLoaded(true);
        },
        [placeIds],
    );

    useFocusEffect(
        useCallback(() => {
            if (!token) return;
            load(1, true).catch(() => {});
        }, [token, load]),
    );

    // Let the Bookings header's refresh button reload the list too.
    useImperativeHandle(ref, () => ({ refresh: () => load(1, true) }), [load]);

    const onRefresh = useCallback(async () => {
        if (!token) return;
        setRefreshing(true);
        try {
            await load(1, true);
        } catch {
            // keep current data on failure
        } finally {
            setRefreshing(false);
        }
    }, [token, load]);

    const onEndReached = useCallback(() => {
        if (loadingMore || !hasMore) return;
        setLoadingMore(true);
        load(page + 1, false)
            .catch(() => {})
            .finally(() => setLoadingMore(false));
    }, [loadingMore, hasMore, page, load]);

    const todayKey = useMemo(() => dateKey(riyadhToday()), []);

    // Ongoing + upcoming, chronological; multi-place filter applied client-side.
    const rows: Row[] = useMemo(() => {
        const filtered = items
            .filter((b) => placeIds.length <= 1 || placeIds.includes(b.place.id))
            .filter((b) => !/cancel/i.test(b.status))
            .filter((b) => b.end_date >= todayKey)
            .sort((a, b) => a.start_date.localeCompare(b.start_date));
        return filtered.map((booking, i) => ({
            booking,
            showDate: i === 0 || booking.start_date !== filtered[i - 1].start_date,
        }));
    }, [items, placeIds, todayKey]);

    const renderItem = useCallback(
        ({ item }: { item: Row }) => {
            const date = new Date(`${item.booking.start_date}T00:00:00`);
            const isToday = item.booking.start_date === todayKey;
            return (
                <View
                    style={[styles.row, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                >
                    <View style={styles.dateCol}>
                        {item.showDate ? (
                            <>
                                <ThemedText
                                    style={[
                                        styles.weekday,
                                        isToday && styles.todayText,
                                        { fontFamily: fontFamilyFor("medium", locale) },
                                    ]}
                                >
                                    {weekdayShort(date, locale)}
                                </ThemedText>
                                <View style={[styles.dayCircle, isToday && styles.dayCircleToday]}>
                                    <ThemedText
                                        style={[
                                            styles.dayNum,
                                            isToday && styles.dayNumToday,
                                            { fontFamily: fontFamilyFor("bold", locale) },
                                        ]}
                                    >
                                        {toLocaleDigits(date.getDate(), locale)}
                                    </ThemedText>
                                </View>
                            </>
                        ) : null}
                    </View>
                    <View style={styles.cardCol}>
                        <HostBookingCard booking={item.booking} />
                    </View>
                </View>
            );
        },
        [isRTL, locale, todayKey],
    );

    if (!loaded) {
        return (
            <View style={styles.skeletonWrap}>
                <SkeletonBlock style={styles.rowSkel} />
                <SkeletonBlock style={styles.rowSkel} />
                <SkeletonBlock style={styles.rowSkel} />
            </View>
        );
    }

    return (
        <FlatList
            data={rows}
            keyExtractor={(r) => r.booking.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            style={styles.list}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={styles.content}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
                <View style={styles.emptyWrap}>
                    <ThemedText
                        style={[
                            styles.emptyText,
                            { fontFamily: fontFamilyFor("regular", locale), textAlign: "center" },
                        ]}
                    >
                        {t({ ar: "لا حجوزات قادمة.", en: "No upcoming bookings." })}
                    </ThemedText>
                </View>
            }
            ListFooterComponent={
                loadingMore ? (
                    <View style={styles.footer}>
                        <Spinner size={20} color={Colors.light.coral} trackColor="rgba(0,0,0,0.1)" />
                    </View>
                ) : undefined
            }
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={Colors.light.coral}
                    colors={[Colors.light.coral]}
                />
            }
        />
    );
});

const styles = StyleSheet.create({
    list: { flex: 1 },
    content: { paddingHorizontal: Spacing[4], paddingBottom: Spacing[20], gap: Spacing[3], flexGrow: 1 },
    row: { alignItems: "flex-start", gap: Spacing[2] },
    dateCol: { width: 46, alignItems: "center", paddingTop: Spacing[2] },
    weekday: { fontSize: 11, lineHeight: 15, color: TEXT_MUTED, textTransform: "uppercase" },
    dayCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 2,
    },
    dayCircleToday: { backgroundColor: Colors.light.coral },
    dayNum: { fontSize: 17, lineHeight: 22, color: "#111111" },
    dayNumToday: { color: "#FFFFFF" },
    todayText: { color: Colors.light.coral },
    cardCol: { flex: 1 },

    skeletonWrap: { flex: 1, paddingHorizontal: Spacing[4], paddingTop: Spacing[2], gap: Spacing[3] },
    rowSkel: { height: 96, borderRadius: 20 },

    emptyWrap: { alignItems: "center", justifyContent: "center", paddingVertical: Spacing[12] },
    emptyText: { fontSize: 14, lineHeight: 21, color: Colors.light.textMuted },
    footer: { paddingVertical: Spacing[4], alignItems: "center" },
});
