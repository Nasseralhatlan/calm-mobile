import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListViewToken as ViewToken,
} from "react-native";
import Animated, {
  FadeOutDown,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, fontFamilyFor, Shadows, Spacing } from "@/constants/theme";
import { useBlockingsRevision } from "@/data/blockings-revision";
import { getHostCalendar, type ApiHostCalendarDay } from "@/lib/api";
import { dateKey, riyadhToday } from "@/lib/date-key";
import { formatMonthYear, toLocaleDigits } from "@/lib/format";
import { useLocale, useRtlText, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#111111";
const TEXT_MUTED = "#C4C4C4";
// Uniform, very-light day tiles (calm). Occupancy shows as dots on top of the
// tile, so a blocked day can still reveal bookings from other places underneath.
const TILE_BG = "#F4F4F5"; // very light gray, same for every day
const TILE_TEXT = "#5B5B5B"; // legible day number on the light tile
const BOOKING_DOT = Colors.light.coral; // one coral dot per booking (up to 3)
const EXTERNAL_DOT = "#6366C7"; // synced / external block marker

// How far back we preload, and the overall month cap (past + forward horizon).
const PAST_MONTHS = 12;
const MAX_MONTHS = 36;
// Approx non-grid height of a month block (title + margins + vertical padding),
// used with the row height to lay months out for reliable initial-scroll.
const MONTH_CHROME = 56;
// Day-tile aspect ratio (width / height). Lower = taller tiles.
const CELL_ASPECT = 0.8;

// Sun→Sat, matching JS getDay() order. Arabic uses the conventional
// single-letter abbreviations (أحد، اثنين، ثلاثاء…).
const WEEKDAYS_EN = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAYS_AR = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

// "Back to today" pill entrance — rises from below (bottom → up) with a spring.
const enterFromBottom = () => {
    "worklet";
    return {
        initialValues: { opacity: 0, transform: [{ translateY: 40 }] },
        animations: {
            opacity: withTiming(1, { duration: 180 }),
            transform: [
                {
                    translateY: withSpring(0, {
                        damping: 14,
                        stiffness: 300,
                        mass: 0.6,
                    }),
                },
            ],
        },
    };
};

function firstOfMonth(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), 1);
}

function weeksInMonth(m: Date): number {
    const firstWeekday = new Date(m.getFullYear(), m.getMonth(), 1).getDay();
    const daysInMonth = new Date(
        m.getFullYear(),
        m.getMonth() + 1,
        0,
    ).getDate();
    return Math.ceil((firstWeekday + daysInMonth) / 7);
}

// Months from `fromDate`'s month through the month containing `toKey`, inclusive.
function buildMonths(fromDate: Date, toKey: string): Date[] {
    const start = firstOfMonth(fromDate);
    const end = firstOfMonth(new Date(`${toKey}T00:00:00`));
    const arr: Date[] = [];
    let cur = start;
    while (cur <= end && arr.length < MAX_MONTHS) {
        arr.push(cur);
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    }
    return arr;
}

// Combine several places' sparse day maps: sum the counts, OR the block flags.
function mergeDayMaps(
    maps: Record<string, ApiHostCalendarDay>[],
): Record<string, ApiHostCalendarDay> {
    const out: Record<string, ApiHostCalendarDay> = {};
    for (const m of maps) {
        for (const key of Object.keys(m)) {
            const v = m[key];
            const cur = out[key];
            out[key] = cur
                ? {
                      bookings: cur.bookings + v.bookings,
                      check_ins: cur.check_ins + v.check_ins,
                      check_outs: cur.check_outs + v.check_outs,
                      manual_block: cur.manual_block || v.manual_block,
                      external_block: cur.external_block || v.external_block,
                  }
                : { ...v };
        }
    }
    return out;
}

// One window's markers for the current filter. No filter → a single call;
// multiple places → one call each (the API is single-place), merged client-side.
async function fetchCalendar(
    placeIds: string[],
    from: string,
    to?: string,
): Promise<{ days: Record<string, ApiHostCalendarDay>; to: string }> {
    if (placeIds.length === 0) {
        const res = await getHostCalendar({ from, to });
        return { days: res.days ?? {}, to: res.to };
    }
    const results = await Promise.all(
        placeIds.map((id) => getHostCalendar({ from, to, place_id: id })),
    );
    const days = mergeDayMaps(results.map((r) => r.days ?? {}));
    const resolvedTo = results.reduce(
        (mx, r) => (r.to > mx ? r.to : mx),
        results[0].to,
    );
    return { days, to: resolvedTo };
}

export interface HostCalendarHandle {
    refresh: () => Promise<void>;
}

export const HostCalendar = forwardRef<
    HostCalendarHandle,
    { placeIds: string[]; topInset?: number }
>(function HostCalendar({ placeIds, topInset = 0 }, ref) {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const listRef = useRef<FlatList<Date>>(null);
    const [showTodayFab, setShowTodayFab] = useState(false);
    const today = useMemo(() => riyadhToday(), []);
    const todayKey = dateKey(today);
    const pastFrom = useMemo(
        () => new Date(today.getFullYear(), today.getMonth() - PAST_MONTHS, 1),
        [today],
    );
    const pastFromKey = dateKey(pastFrom);

    const [days, setDays] = useState<Record<string, ApiHostCalendarDay>>({});
    const [months, setMonths] = useState<Date[]>([]);
    const [loadedTo, setLoadedTo] = useState<string | null>(null);
    const [reachedEnd, setReachedEnd] = useState(false);
    const [loading, setLoading] = useState(true);
    const loadingMore = useRef(false);
    const firstLoaded = useRef(false);
    // Latest "All places" day map — shown instantly on filter change so the grid
    // never blanks; the per-place response then replaces it when it arrives.
    const allDaysRef = useRef<Record<string, ApiHostCalendarDay>>({});
    // Bumps when a block is added/removed → refetch to update manual_block markers.
    const rev = useBlockingsRevision();
    const lastPlaceKey = useRef(placeIds.join(","));

    // Initial load (past + forward windows) + refetch markers when the filter
    // changes or a block is added/removed. Two calls (18-month window cap).
    useEffect(() => {
        let active = true;
        const placeKey = placeIds.join(",");
        const filterChanged = placeKey !== lastPlaceKey.current;
        lastPlaceKey.current = placeKey;
        if (!firstLoaded.current) {
            setLoading(true);
        } else if (filterChanged) {
            // Optimistic on filter change: show the all-places data we already
            // have, then reconcile. (A block refetch keeps the current markers.)
            setDays(allDaysRef.current);
        }
        Promise.all([
            fetchCalendar(placeIds, pastFromKey, todayKey),
            fetchCalendar(placeIds, todayKey),
        ])
            .then(([past, future]) => {
                if (!active) return;
                const merged = { ...past.days, ...future.days };
                setDays(merged);
                if (placeIds.length === 0) allDaysRef.current = merged;
                setLoadedTo(future.to);
                if (!firstLoaded.current)
                    setMonths(buildMonths(pastFrom, future.to));
            })
            .catch(() => {
                if (active && !firstLoaded.current)
                    setMonths(buildMonths(pastFrom, todayKey));
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                    firstLoaded.current = true;
                }
            });
        return () => {
            active = false;
        };
    }, [placeIds, todayKey, pastFromKey, pastFrom, rev]);

    const loadMore = useCallback(() => {
        if (loadingMore.current || reachedEnd || !loadedTo) return;
        if (months.length >= MAX_MONTHS) {
            setReachedEnd(true);
            return;
        }
        loadingMore.current = true;
        fetchCalendar(placeIds, loadedTo)
            .then((res) => {
                setDays((prev) => ({ ...prev, ...res.days }));
                if (placeIds.length === 0) {
                    allDaysRef.current = { ...allDaysRef.current, ...res.days };
                }
                // No forward progress (server clamp) → stop paging.
                if (!res.to || res.to <= loadedTo) {
                    setReachedEnd(true);
                } else {
                    setLoadedTo(res.to);
                    setMonths(buildMonths(pastFrom, res.to));
                }
            })
            .catch(() => {})
            .finally(() => {
                loadingMore.current = false;
            });
    }, [loadedTo, reachedEnd, months.length, placeIds, pastFrom]);

    // Row height derived from the on-screen cell width (7 cols, aspectRatio 0.92),
    // used for getItemLayout so the list can open on today's month.
    const rowHeight = (width - Spacing[3] * 2) / 7 / CELL_ASPECT;
    const layout = useMemo(() => {
        const heights = months.map(
            (m) => MONTH_CHROME + weeksInMonth(m) * rowHeight,
        );
        const offsets: number[] = [];
        let acc = 0;
        for (const h of heights) {
            offsets.push(acc);
            acc += h;
        }
        return { heights, offsets };
    }, [months, rowHeight]);
    const todayIndex = Math.max(
        0,
        months.findIndex(
            (m) =>
                m.getFullYear() === today.getFullYear() &&
                m.getMonth() === today.getMonth(),
        ),
    );

    // Show a "back to today" pill whenever today's month scrolls out of view.
    const onViewRef = useRef(
        ({ viewableItems }: { viewableItems: ViewToken[] }) => {
            const visible = viewableItems.some((vi) => {
                const m = vi.item as Date;
                return (
                    m.getFullYear() === today.getFullYear() &&
                    m.getMonth() === today.getMonth()
                );
            });
            setShowTodayFab(!visible);
        },
    );
    const viewConfigRef = useRef({ itemVisiblePercentThreshold: 20 });

    const goToToday = useCallback(() => {
        listRef.current?.scrollToIndex({
            index: todayIndex,
            animated: true,
            viewPosition: 0,
        });
    }, [todayIndex]);

    const openDay = useCallback(
        (key: string) => {
            router.push({
                pathname: "/host-calendar-day",
                params: { date: key, placeIds: placeIds.join(",") },
            });
        },
        [router, placeIds],
    );

    // Re-fetch the current windows' markers (past + forward) for the active
    // filter, keeping the month list. Exposed so the Bookings header's refresh
    // button can reload without a full-screen spinner.
    const reloadMarkers = useCallback(async () => {
        try {
            const [past, future] = await Promise.all([
                fetchCalendar(placeIds, pastFromKey, todayKey),
                fetchCalendar(placeIds, todayKey),
            ]);
            const merged = { ...past.days, ...future.days };
            setDays(merged);
            if (placeIds.length === 0) allDaysRef.current = merged;
            setLoadedTo(future.to);
        } catch {
            // keep the current markers on failure
        }
    }, [placeIds, pastFromKey, todayKey]);

    useImperativeHandle(ref, () => ({ refresh: reloadMarkers }), [reloadMarkers]);

    if (loading) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={Colors.light.coral} />
            </View>
        );
    }

    const isRTL = locale === "ar";

    return (
        <View
            style={[
                styles.flex,
                { paddingTop: topInset, direction: isRTL ? "rtl" : "ltr" },
            ]}
        >
            <Legend />
            {/* Fixed weekday header — stays put while the months scroll. */}
            <View style={styles.weekdays}>
                {(isRTL ? WEEKDAYS_AR : WEEKDAYS_EN).map((w, i) => (
                    <View key={i} style={styles.weekdayCell}>
                        <ThemedText
                            style={[
                                styles.weekdayText,
                                {
                                    fontFamily: fontFamilyFor(
                                        "regular",
                                        locale,
                                    ),
                                },
                            ]}
                        >
                            {w}
                        </ThemedText>
                    </View>
                ))}
            </View>
            <FlatList
                ref={listRef}
                data={months}
                keyExtractor={(m) => `${m.getFullYear()}-${m.getMonth()}`}
                showsVerticalScrollIndicator={false}
                style={styles.flex}
                contentContainerStyle={styles.scroll}
                onEndReached={loadMore}
                onEndReachedThreshold={0.8}
                initialScrollIndex={todayIndex}
                getItemLayout={(_, index) => ({
                    length: layout.heights[index] ?? 0,
                    offset: layout.offsets[index] ?? 0,
                    index,
                })}
                onScrollToIndexFailed={() => {}}
                onViewableItemsChanged={onViewRef.current}
                viewabilityConfig={viewConfigRef.current}
                renderItem={({ item }) => (
                    <Month
                        month={item}
                        today={today}
                        todayKey={todayKey}
                        days={days}
                        locale={locale}
                        onDay={openDay}
                    />
                )}
            />

            {showTodayFab ? (
                <Animated.View
                    entering={enterFromBottom}
                    exiting={FadeOutDown.duration(160)}
                    pointerEvents="box-none"
                    style={[
                        styles.todayWrap,
                        { bottom: insets.bottom * 0.75 + 64 + Spacing[4] },
                    ]}
                >
                    <PressableScale
                        onPress={goToToday}
                        scaleTo={0.9}
                        haptic="forward"
                        style={styles.todayFab}
                    >
                        <BlurView
                            intensity={45}
                            tint="dark"
                            style={StyleSheet.absoluteFill}
                        />
                        <View style={styles.todayTint} />
                        <View style={styles.todayDot} />
                        <ThemedText
                            style={[
                                styles.todayText,
                                {
                                    fontFamily: fontFamilyFor("medium", locale),
                                },
                            ]}
                        >
                            {t({ ar: "اليوم", en: "Today" })}
                        </ThemedText>
                    </PressableScale>
                </Animated.View>
            ) : null}
        </View>
    );
});

/** Small key explaining the day-tile markers. */
function LegendItem({
    label,
    font,
    children,
}: {
    label: string;
    font: string;
    children: React.ReactNode;
}) {
    return (
        <View style={styles.legendItem}>
            <View style={styles.legendSwatch}>{children}</View>
            <ThemedText style={[styles.legendText, { fontFamily: font }]}>
                {label}
            </ThemedText>
        </View>
    );
}

function Legend() {
    const { locale } = useLocale();
    const t = useT();
    const font = fontFamilyFor("medium", locale);
    return (
        <View style={styles.legend}>
            <LegendItem label={t({ ar: "متاح", en: "Available" })} font={font}>
                <View style={styles.legendTile} />
            </LegendItem>
            <LegendItem label={t({ ar: "حجز", en: "Booking" })} font={font}>
                <View style={[styles.legendDot, styles.legendDotBooking]} />
            </LegendItem>
            <LegendItem label={t({ ar: "محجوب", en: "Blocked" })} font={font}>
                <View style={styles.legendTile}>
                    <View style={styles.legendStrike} />
                </View>
            </LegendItem>
            <LegendItem label={t({ ar: "مُزامن", en: "Synced" })} font={font}>
                <View style={[styles.legendDot, styles.legendDotExternal]} />
            </LegendItem>
            <LegendItem label={t({ ar: "اليوم", en: "Today" })} font={font}>
                <View style={[styles.legendTile, styles.legendTileToday]} />
            </LegendItem>
        </View>
    );
}

function Month({
    month,
    today,
    todayKey,
    days,
    locale,
    onDay,
}: {
    month: Date;
    today: Date;
    todayKey: string;
    days: Record<string, ApiHostCalendarDay>;
    locale: "ar" | "en";
    onDay: (key: string) => void;
}) {
    const rtl = useRtlText();
    // Force Gregorian in Arabic (ar-SA → Hijri) so the title matches the
    // Gregorian day grid, and render Arabic-Indic digits like the rest of the UI.
    const label = formatMonthYear(dateKey(month), locale);
    const daysInMonth = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        0,
    ).getDate();
    const firstWeekday = new Date(
        month.getFullYear(),
        month.getMonth(),
        1,
    ).getDay();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
        cells.push(new Date(month.getFullYear(), month.getMonth(), d));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

    return (
        <View style={styles.month}>
            <ThemedText
                style={[
                    styles.monthTitle,
                    rtl,
                    { fontFamily: fontFamilyFor("bold", locale) },
                ]}
            >
                {label}
            </ThemedText>
            {weeks.map((week, wi) => (
                <View key={wi} style={styles.week}>
                    {week.map((date, ci) => {
                        if (!date) return <View key={ci} style={styles.cell} />;
                        const key = dateKey(date);
                        const s = days[key];
                        const past = date.getTime() < today.getTime();
                        const isToday = key === todayKey;
                        const manual = !!s?.manual_block;
                        const external = !!s?.external_block;
                        const bookingCount = s?.bookings ?? 0;
                        const showMarkers = bookingCount > 0 || external;
                        return (
                            <Pressable
                                key={ci}
                                style={styles.cell}
                                onPress={() => onDay(key)}
                            >
                                <View
                                    style={[
                                        styles.block,
                                        isToday && styles.blockToday,
                                    ]}
                                >
                                    <ThemedText
                                        style={[
                                            styles.dayText,
                                            {
                                                fontFamily: fontFamilyFor(
                                                    isToday ? "bold" : "medium",
                                                    locale,
                                                ),
                                            },
                                            past && styles.dayTextPast,
                                            isToday && styles.dayTextToday,
                                            manual && styles.dayStrike,
                                        ]}
                                    >
                                        {toLocaleDigits(date.getDate(), locale)}
                                    </ThemedText>
                                    {showMarkers ? (
                                        <View style={styles.markers}>
                                            {external ? (
                                                <View style={styles.extDot} />
                                            ) : null}
                                            {bookingCount > 0 ? (
                                                <View
                                                    style={[
                                                        styles.badge,
                                                        past &&
                                                            styles.badgePast,
                                                    ]}
                                                >
                                                    <ThemedText
                                                        style={[
                                                            styles.badgeText,
                                                            {
                                                                fontFamily:
                                                                    fontFamilyFor(
                                                                        "bold",
                                                                        locale,
                                                                    ),
                                                            },
                                                        ]}
                                                    >
                                                        {toLocaleDigits(
                                                            bookingCount,
                                                            locale,
                                                        )}
                                                    </ThemedText>
                                                </View>
                                            ) : null}
                                        </View>
                                    ) : null}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    scroll: { paddingHorizontal: Spacing[3], paddingBottom: Spacing[16] },
    weekdays: {
        flexDirection: "row",
        paddingHorizontal: Spacing[3],
        paddingTop: Spacing[2],
        paddingBottom: Spacing[2],
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "#F0F0F0",
    },
    weekdayCell: { flex: 1, alignItems: "center" },
    weekdayText: {
        fontSize: 11,
        lineHeight: 16,
        color: Colors.light.textMuted,
    },
    month: { paddingVertical: Spacing[3] },
    monthTitle: {
        fontSize: 15,
        lineHeight: 20,
        color: TEXT_PRIMARY,
        marginBottom: Spacing[3],
    },
    week: { flexDirection: "row" },
    cell: { flex: 1, aspectRatio: CELL_ASPECT, padding: 2 },
    block: {
        flex: 1,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: TILE_BG,
        alignItems: "center",
        justifyContent: "center",
    },
    blockToday: { borderWidth: 1.5, borderColor: TEXT_PRIMARY },
    dayText: { fontSize: 15, lineHeight: 20, color: TILE_TEXT },
    dayTextPast: { color: TEXT_MUTED },
    dayTextToday: { color: TEXT_PRIMARY },
    dayStrike: { textDecorationLine: "line-through" },
    markers: {
        position: "absolute",
        bottom: 6,
        flexDirection: "row",
        gap: 3,
        alignItems: "center",
    },
    badge: {
        minWidth: 17,
        height: 17,
        borderRadius: 8.5,
        paddingHorizontal: 3.5,
        backgroundColor: BOOKING_DOT,
        alignItems: "center",
        justifyContent: "center",
    },
    badgePast: { backgroundColor: "#E7C4BE" },
    badgeText: { fontSize: 10, lineHeight: 12, color: "#FFFFFF" },
    extDot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: EXTERNAL_DOT,
    },

    todayWrap: { position: "absolute", left: Spacing[5] },
    todayFab: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[2],
        height: 52,
        paddingHorizontal: Spacing[5],
        borderRadius: 26,
        overflow: "hidden",
        ...Shadows.modal,
    },
    todayTint: {
        ...StyleSheet.absoluteFill,
        backgroundColor: "rgba(24, 24, 24, 0.55)",
    },
    todayDot: {
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: Colors.light.coral,
    },
    todayText: { fontSize: 13.5, lineHeight: 18, color: "#FFFFFF" },

    legend: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        paddingStart: Spacing[6],
        paddingEnd: Spacing[5],
        paddingBottom: Spacing[3],
        gap: Spacing[3],
    },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendSwatch: {
        width: 14,
        height: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    legendTile: {
        width: 14,
        height: 14,
        borderRadius: 5,
        borderCurve: "continuous",
        backgroundColor: TILE_BG,
        alignItems: "center",
        justifyContent: "center",
    },
    legendTileToday: { borderWidth: 1.5, borderColor: TEXT_PRIMARY },
    legendStrike: {
        position: "absolute",
        width: 10,
        height: 1.5,
        backgroundColor: "#8A8A8A",
    },
    legendDot: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        backgroundColor: EXTERNAL_DOT,
    },
    legendDotBooking: { backgroundColor: BOOKING_DOT },
    legendDotExternal: { backgroundColor: EXTERNAL_DOT },
    legendText: { fontSize: 11, lineHeight: 15, color: "#6B7280" },
});
