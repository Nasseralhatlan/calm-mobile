import { Stack, useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Image } from "expo-image";
import { FlatList, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import {
    getOccasionRequestsCache,
    setOccasionRequestsCache,
} from "@/data/occasion-requests-cache";
import { setSelectedOccasionRequest } from "@/data/selected-occasion-request";
import { useTrackView } from "@/hooks/use-track-view";
import { AnalyticsEvent } from "@/lib/analytics";
import { getOccasionRequests, type ApiOccasionRequest } from "@/lib/api";
import { formatBookingDate, formatInstantDate } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";
import {
    OCCASION_STEPS,
    occasionRequestView,
} from "@/lib/occasion-request-view";

const PER_PAGE = 20;

// status_label is server-localized; we only pick a chip tone from the raw status.
function statusTone(status: string): { bg: string; fg: string } {
    const s = (status || "").toLowerCase();
    if (/(complete|done|closed)/.test(s)) return { bg: "#DCFCE7", fg: "#15803D" };
    if (/(cancel|reject|declin)/.test(s)) return { bg: "#FEE2E2", fg: "#B91C1C" };
    if (/(new|pending)/.test(s)) return { bg: "#FEF3C7", fg: "#B45309" };
    return { bg: "#DBEAFE", fg: "#1D4ED8" }; // contacted / ongoing / scheduled / …
}

// `embedded` = rendered as the "My orders" tab of the occasions app: no back
// button, and the list clears the floating tab bar.
export default function OccasionRequestsScreen({
    embedded = false,
}: {
    embedded?: boolean;
} = {}) {
    const router = useRouter();
    const t = useT();
    const { locale, isRTL } = useLocale();
    const insets = useSafeAreaInsets();
    const { isAuthed } = useAuthState();

    useTrackView(AnalyticsEvent.viewOccasionsList);

    const seed = getOccasionRequestsCache();
    const [items, setItems] = useState<ApiOccasionRequest[]>(seed.items);
    const [page, setPage] = useState(seed.page);
    const [hasMore, setHasMore] = useState(seed.hasMore);
    const [loading, setLoading] = useState(!seed.loaded);
    const [loadingMore, setLoadingMore] = useState(false);
    const loadingRef = useRef(false);
    // Keep a ref of items so pagination appends without stale closures.
    const itemsRef = useRef<ApiOccasionRequest[]>(seed.items);

    const load = useCallback(async (nextPage: number) => {
        if (loadingRef.current) return;
        loadingRef.current = true;
        try {
            const res = await getOccasionRequests({
                page: nextPage,
                per_page: PER_PAGE,
            });
            const merged =
                nextPage === 1 ? res.items : [...itemsRef.current, ...res.items];
            itemsRef.current = merged;
            setItems(merged);
            setPage(res.pagination.page);
            setHasMore(res.pagination.has_more);
            setOccasionRequestsCache({
                items: merged,
                page: res.pagination.page,
                hasMore: res.pagination.has_more,
                loaded: true,
            });
        } finally {
            loadingRef.current = false;
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            if (!isAuthed) return;
            let active = true;
            (async () => {
                try {
                    await load(1);
                } catch {
                    // keep whatever the cache had
                } finally {
                    if (active) setLoading(false);
                }
            })();
            return () => {
                active = false;
            };
        }, [isAuthed, load]),
    );

    const onEndReached = () => {
        if (loading || loadingMore || !hasMore) return;
        setLoadingMore(true);
        load(page + 1).finally(() => setLoadingMore(false));
    };

    const header = (
        <View style={[styles.header, { paddingTop: insets.top + Spacing[2] }]}>
            {embedded ? (
                <View style={styles.backBtn} />
            ) : (
                <PressableScale
                    onPress={() => router.back()}
                    scaleTo={0.88}
                    haptic="back"
                    style={styles.backBtn}
                >
                    <IconSymbol
                        name={isRTL ? "chevron.right" : "chevron.left"}
                        size={20}
                        color={Colors.light.text}
                    />
                </PressableScale>
            )}
            <View style={styles.titleSlot} pointerEvents="none">
                <ThemedText
                    style={[
                        styles.headerTitle,
                        { fontFamily: fontFamilyFor("bold", locale) },
                    ]}
                >
                    {t({ ar: "مناسباتي", en: "My occasions" })}
                </ThemedText>
            </View>
        </View>
    );

    if (!isAuthed) {
        return (
            <View style={styles.container}>
                <Stack.Screen options={{ headerShown: false }} />
                {header}
                <SignInPrompt
                    emoji="🎉"
                    title={{ ar: "مناسباتي", en: "My occasions" }}
                    message={{
                        ar: "سجّل دخولك لعرض مناسباتك ومتابعتها.",
                        en: "Sign in to view and follow your occasions.",
                    }}
                />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            {header}

            {loading ? (
                <View style={styles.center}>
                    <Spinner
                        size={26}
                        color={Colors.light.text}
                        trackColor="rgba(0,0,0,0.12)"
                    />
                </View>
            ) : items.length === 0 ? (
                <View style={styles.center}>
                    <ThemedText style={styles.emptyEmoji}>🎉</ThemedText>
                    <ThemedText
                        style={[
                            styles.emptyTitle,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "ما عندك مناسبات بعد", en: "No occasions yet" })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.emptyBody,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({
                            ar: "ابدأ تخطط مناسبتك الجاية من الصفحة الرئيسية.",
                            en: "Start planning your next occasion from the home page.",
                        })}
                    </ThemedText>
                </View>
            ) : (
                <FlatList
                    data={items}
                    keyExtractor={(r) => r.id}
                    renderItem={({ item }) => (
                        <RequestCard
                            item={item}
                            locale={locale}
                            isRTL={isRTL}
                            onPress={() => {
                                setSelectedOccasionRequest(item);
                                router.push("/occasion-request-info" as Href);
                            }}
                        />
                    )}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingHorizontal: Spacing[5],
                        paddingTop: Spacing[2],
                        paddingBottom:
                            insets.bottom +
                            Spacing[8] +
                            (embedded ? insets.bottom * 0.75 + 64 : 0),
                        gap: Spacing[3],
                    }}
                    onEndReached={onEndReached}
                    onEndReachedThreshold={0.4}
                    ListFooterComponent={
                        loadingMore ? (
                            <View style={styles.footerSpin}>
                                <Spinner
                                    size={20}
                                    color={Colors.light.text}
                                    trackColor="rgba(0,0,0,0.12)"
                                />
                            </View>
                        ) : undefined
                    }
                />
            )}
        </View>
    );
}

function RequestCard({
    item,
    locale,
    isRTL,
    onPress,
}: {
    item: ApiOccasionRequest;
    locale: "ar" | "en";
    isRTL: boolean;
    onPress: () => void;
}) {
    const t = useT();
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const v = occasionRequestView(item);
    const title = typeof v.title === "string" ? v.title : t(v.title);
    const when = v.eventDate
        ? formatBookingDate(v.eventDate, locale)
        : `${t({ ar: "طُلبت", en: "Requested" })} ${formatInstantDate(item.created_at, locale)}`;
    const sub = [when, v.guestsLabel && `${v.guestsLabel} ${t({ ar: "ضيف", en: "guests" })}`]
        .filter(Boolean)
        .join("  ·  ");
    const tone = statusTone(item.status);

    return (
        <PressableScale
            onPress={onPress}
            scaleTo={0.985}
            haptic="select"
            style={styles.card}
        >
            <View style={styles.cardRow}>
                <View style={[styles.thumb, { backgroundColor: v.accent + "1A" }]}>
                    {v.image ? (
                        <Image source={v.image} style={styles.thumbImage} contentFit="contain" />
                    ) : (
                        <ThemedText style={styles.thumbEmoji}>🎉</ThemedText>
                    )}
                </View>
                <View style={styles.cardBody}>
                    <View style={styles.cardTop}>
                        <ThemedText
                            numberOfLines={1}
                            style={[
                                styles.cardTitle,
                                rtlText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {title}
                        </ThemedText>
                        <View style={[styles.statusChip, { backgroundColor: tone.bg }]}>
                            <ThemedText
                                numberOfLines={1}
                                style={[
                                    styles.statusText,
                                    { color: tone.fg, fontFamily: fontFamilyFor("bold", locale) },
                                ]}
                            >
                                {item.status_label}
                            </ThemedText>
                        </View>
                    </View>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.cardSub, rtlText, { fontFamily: fontFamilyFor("regular", locale) }]}
                    >
                        {sub}
                    </ThemedText>
                    <View style={styles.metaRow}>
                        {v.theme ? (
                            <View style={styles.swatches}>
                                {v.theme.colors.slice(0, 3).map((c, i) => (
                                    <View
                                        key={c + i}
                                        style={[styles.swatch, i > 0 && styles.swatchOverlap, { backgroundColor: c, zIndex: 3 - i }]}
                                    />
                                ))}
                            </View>
                        ) : null}
                        {v.awaitingDeposit && item.payment_status_label ? (
                            <View style={styles.payPill}>
                                <ThemedText
                                    numberOfLines={1}
                                    style={[styles.payPillText, { fontFamily: fontFamilyFor("bold", locale) }]}
                                >
                                    {item.payment_status_label}
                                </ThemedText>
                            </View>
                        ) : null}
                        {!v.canceled ? (
                            <View style={styles.progress}>
                                {OCCASION_STEPS.map((step, i) => (
                                    <View
                                        key={step.key}
                                        style={[
                                            styles.seg,
                                            { backgroundColor: i < v.current ? v.accent : "#ECECEC" },
                                        ]}
                                    />
                                ))}
                            </View>
                        ) : null}
                    </View>
                </View>
            </View>
        </PressableScale>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    header: {
        paddingHorizontal: Spacing[5],
        paddingBottom: Spacing[3],
        justifyContent: "flex-end",
        minHeight: 56,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
    },
    titleSlot: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: Spacing[3],
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: { fontSize: 16, lineHeight: 21, color: Colors.light.text },

    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: Spacing[8],
        gap: Spacing[2],
    },
    emptyEmoji: { fontSize: 48, lineHeight: 56, marginBottom: Spacing[2] },
    emptyTitle: { fontSize: 18, lineHeight: 24, color: Colors.light.text },
    emptyBody: {
        fontSize: 14,
        lineHeight: 20,
        color: Colors.light.textMuted,
        textAlign: "center",
    },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 22,
        borderCurve: "continuous",
        padding: Spacing[3],
        ...Platform.select({
            ios: {
                shadowColor: "#7A3A33",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.08,
                shadowRadius: 16,
            },
            android: { elevation: 3 },
        }),
    },
    cardRow: { flexDirection: "row", alignItems: "center", gap: Spacing[3] },
    thumb: {
        width: 76,
        height: 76,
        borderRadius: 18,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
    },
    thumbImage: { width: 66, height: 66 },
    thumbEmoji: { fontSize: 30, lineHeight: 36 },
    cardBody: { flex: 1, gap: 4 },
    cardTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[2],
    },
    cardTitle: { flex: 1, fontSize: 16, lineHeight: 22, color: "#000000" },
    statusChip: {
        flexShrink: 0,
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    statusText: { fontSize: 11, lineHeight: 15 },
    cardSub: { fontSize: 13, lineHeight: 18, color: Colors.light.textMuted },
    metaRow: { flexDirection: "row", alignItems: "center", gap: Spacing[3], marginTop: 4 },
    swatches: { flexDirection: "row" },
    swatch: {
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 1.5,
        borderColor: "#FFFFFF",
    },
    swatchOverlap: { marginStart: -5 },
    payPill: {
        flexShrink: 0,
        paddingHorizontal: Spacing[2],
        paddingVertical: 2,
        borderRadius: 999,
        backgroundColor: "#FEF3C7",
    },
    payPillText: { fontSize: 11, lineHeight: 15, color: "#B45309" },
    progress: { flex: 1, flexDirection: "row", gap: 3 },
    seg: { flex: 1, height: 4, borderRadius: 2 },

    footerSpin: { paddingVertical: Spacing[4], alignItems: "center" },
});
