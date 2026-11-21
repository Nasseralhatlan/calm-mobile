import { Stack, useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { OCCASION_TYPES } from "@/constants/occasions";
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
import { formatInstantDate, toLocaleDigits } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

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
                    {t({ ar: "طلبات المناسبات", en: "Occasion requests" })}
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
                    title={{ ar: "طلبات المناسبات", en: "Occasion requests" }}
                    message={{
                        ar: "سجّل دخولك لعرض طلبات مناسباتك ومتابعتها.",
                        en: "Sign in to view and follow your occasion requests.",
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
                        {t({ ar: "لا توجد طلبات بعد", en: "No requests yet" })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.emptyBody,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({
                            ar: "ابدأ طلب مناسبة جديدة من الصفحة الرئيسية.",
                            en: "Start a new occasion request from the home page.",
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

    // "other" → the guest's own words; otherwise the localized type label.
    const typeDef = OCCASION_TYPES.find((o) => o.key === item.occasion_type);
    const title =
        item.occasion_type === "other"
            ? item.details?.occasion_type_other?.trim() ||
              t({ ar: "مناسبة أخرى", en: "Other occasion" })
            : typeDef
              ? t({ ar: typeDef.ar, en: typeDef.en })
              : item.occasion_type;

    const guests = item.details?.guests;
    const guestsLine =
        typeof guests === "number" && guests > 0
            ? `${toLocaleDigits(guests, locale)} ${t({ ar: "ضيف", en: "guests" })}`
            : null;
    const dateLine = formatInstantDate(item.created_at, locale);
    const sub = [guestsLine, dateLine].filter(Boolean).join("  ·  ");

    const tone = statusTone(item.status);

    return (
        <PressableScale
            onPress={onPress}
            scaleTo={0.985}
            haptic="select"
            style={styles.card}
        >
            <View style={[styles.cardTop, { flexDirection: "row" }]}>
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
                            {
                                color: tone.fg,
                                fontFamily: fontFamilyFor("bold", locale),
                            },
                        ]}
                    >
                        {item.status_label}
                    </ThemedText>
                </View>
            </View>
            {sub ? (
                <ThemedText
                    style={[
                        styles.cardSub,
                        rtlText,
                        { fontFamily: fontFamilyFor("regular", locale) },
                    ]}
                >
                    {sub}
                </ThemedText>
            ) : null}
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
        borderRadius: 18,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        padding: Spacing[4],
        gap: Spacing[2],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 14,
        elevation: 2,
    },
    cardTop: {
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[2],
    },
    cardTitle: { flex: 1, fontSize: 15, lineHeight: 20, color: "#000000" },
    statusChip: {
        flexShrink: 0,
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
        borderCurve: "continuous",
    },
    statusText: { fontSize: 11, lineHeight: 15 },
    cardSub: { fontSize: 13, lineHeight: 18, color: Colors.light.textMuted },

    footerSpin: { paddingVertical: Spacing[4], alignItems: "center" },
});
