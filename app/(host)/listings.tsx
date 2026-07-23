import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
    FlatList,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HostFab } from "@/components/host/host-fab";
import { HostHeader, HOST_HEADER_HEIGHT } from "@/components/host/host-header";
import { PressableScale } from "@/components/pressable-scale";
import { SkeletonBlock } from "@/components/skeleton-block";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useAuthState } from "@/data/auth-state";
import { hostPlaceStatusBadge } from "@/data/host-place-actions";
import { getHostListings, type ApiHostListing } from "@/lib/api";
import { formatSarInt, toLocaleDigits } from "@/lib/format";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const MIN_SKELETON_MS = 400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GridItem = ApiHostListing | { id: "__spacer__"; __spacer: true };

function isSpacer(i: GridItem): i is { id: "__spacer__"; __spacer: true } {
    return "__spacer" in i;
}

// Effective unit capacity as a badge — always shown (units_count is never < 1).
// Arabic uses proper singular/dual/plural forms.
function unitsLabel(n: number, locale: "ar" | "en"): string {
    if (locale !== "ar") return `${n} ${n === 1 ? "unit" : "units"}`;
    const num = toLocaleDigits(n, "ar");
    if (n === 1) return "وحدة";
    if (n === 2) return "وحدتان";
    if (n >= 3 && n <= 10) return `${num} وحدات`;
    return `${num} وحدة`;
}

function PlaceGridCard({ listing }: { listing: ApiHostListing }) {
    const { locale, isRTL } = useLocale();
    const t = useT();
    const router = useRouter();

    const badge = hostPlaceStatusBadge(listing);
    // Drafts can be missing a title / city / area entirely.
    const title =
        pickLang(listing.title_ar, listing.title_en, listing.title) ||
        t({ ar: "مسودة بدون اسم", en: "Untitled draft" });

    // Edit chip / long-press open the "manage place" modal (support-style).
    const openOptions = () =>
        router.push({
            pathname: "/host-place-options",
            params: {
                id: listing.id,
                review_status: listing.review_status,
                status: listing.status,
                title,
                cover: listing.cover_photo_url ?? undefined,
            },
        });
    const cityName = listing.city
        ? pickLang(listing.city.name_ar, listing.city.name_en)
        : null;
    const areaName = listing.city_area
        ? pickLang(listing.city_area.name_ar, listing.city_area.name_en)
        : null;
    const location = [areaName, cityName].filter(Boolean).join(" · ");

    // Tapping previews the listing as a customer sees it (works pre-publish).
    const openPreview = () =>
        router.push({
            pathname: "/listing/[id]",
            params: { id: listing.id, preview: "1" },
        });

    return (
        <PressableScale
            scaleTo={0.98}
            haptic="forward"
            onPress={openPreview}
            onLongPress={openOptions}
            style={styles.card}
        >
            <View style={styles.imageWrap}>
                {listing.cover_photo_url ? (
                    <Image
                        source={{ uri: listing.cover_photo_url }}
                        style={styles.image}
                        contentFit="cover"
                        transition={200}
                    />
                ) : (
                    <View style={styles.imageFallback}>
                        <ThemedText style={styles.fallbackGlyph}>
                            {listing.type?.icon ?? "🏡"}
                        </ThemedText>
                    </View>
                )}
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <ThemedText
                        style={[
                            styles.badgeText,
                            { color: badge.fg, fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t(badge.label)}
                    </ThemedText>
                </View>
                <PressableScale
                    scaleTo={0.9}
                    haptic="select"
                    onPress={openOptions}
                    style={styles.editChip}
                >
                    <ThemedText
                        style={[
                            styles.editChipText,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "إدارة", en: "Manage" })}
                    </ThemedText>
                </PressableScale>
            </View>

            <View style={styles.meta}>
                <ThemedText
                    numberOfLines={1}
                    style={[styles.title, { fontFamily: fontFamilyFor("medium", locale) }]}
                >
                    {title}
                </ThemedText>
                {location ? (
                    <ThemedText
                        numberOfLines={1}
                        style={[
                            styles.sub,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {location}
                    </ThemedText>
                ) : null}
                <View style={[styles.priceRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.price, { fontFamily: fontFamilyFor("medium", locale) }]}
                    >
                        {formatSarInt(listing.price)}
                    </ThemedText>
                    <View style={styles.unitsBadge}>
                        <ThemedText
                            numberOfLines={1}
                            style={[styles.unitsBadgeText, { fontFamily: fontFamilyFor("bold", locale) }]}
                        >
                            {unitsLabel(listing.units_count, locale)}
                        </ThemedText>
                    </View>
                </View>
                {listing.review_status === "rejected" && listing.rejection_reason ? (
                    <ThemedText
                        numberOfLines={2}
                        style={[
                            styles.reject,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {listing.rejection_reason}
                    </ThemedText>
                ) : null}
            </View>
        </PressableScale>
    );
}

function CardSkeleton() {
    return (
        <View style={styles.card}>
            <SkeletonBlock style={styles.image} />
            <View style={styles.meta}>
                <SkeletonBlock style={{ width: "70%", height: 13 }} />
                <SkeletonBlock style={{ width: "50%", height: 11 }} />
            </View>
        </View>
    );
}

export default function HostListings() {
    const t = useT();
    const { locale } = useLocale();
    const router = useRouter();
    const { token } = useAuthState();
    const insets = useSafeAreaInsets();
    const headerHeight = insets.top + HOST_HEADER_HEIGHT;

    const [items, setItems] = useState<ApiHostListing[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const loadedOnce = useRef(false);

    // The endpoint is unpaginated — one fetch returns every listing.
    const load = useCallback(async () => {
        setItems(await getHostListings());
        loadedOnce.current = true;
    }, []);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await load();
        } catch {
            // keep the current list on a failed refresh
        } finally {
            setRefreshing(false);
        }
    }, [load]);

    useFocusEffect(
        useCallback(() => {
            if (!token) return;
            let active = true;
            const firstLoad = !loadedOnce.current;
            if (firstLoad) setLoading(true);
            const work = firstLoad
                ? Promise.all([load(), sleep(MIN_SKELETON_MS)]).then(
                      () => undefined,
                  )
                : load();
            work.catch(() => {}).finally(() => {
                if (active) setLoading(false);
            });
            return () => {
                active = false;
            };
        }, [load, token]),
    );

    const contentPad = {
        paddingTop: headerHeight + Spacing[4],
        paddingBottom: insets.bottom + Spacing[16],
    };

    // The header is a translucent overlay the list scrolls under, so the pull-to-
    // refresh spinner would sit at y=0 behind it. On iOS a top contentInset makes
    // the spinner land below the header; Android uses progressViewOffset. (Same
    // approach as the guest home.)
    const refreshTop = contentPad.paddingTop;
    const iosScroll =
        Platform.OS === "ios"
            ? {
                  contentInset: { top: refreshTop },
                  contentOffset: { x: 0, y: -refreshTop },
                  scrollIndicatorInsets: { top: refreshTop },
              }
            : null;
    const refreshCtl = (
        <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.light.coral}
            colors={[Colors.light.coral]}
            progressViewOffset={Platform.OS === "ios" ? 0 : refreshTop}
        />
    );

    // Pad an odd last row so the lone card doesn't stretch full width.
    const gridData: GridItem[] =
        items.length % 2 === 1
            ? [...items, { id: "__spacer__", __spacer: true }]
            : items;

    return (
        <View style={styles.container}>
            <HostHeader title={t({ ar: "عقاراتي", en: "My listings" })} />

            {loading ? (
                <FlatList
                    data={[0, 1, 2, 3, 4, 5]}
                    keyExtractor={(i) => `s${i}`}
                    numColumns={2}
                    renderItem={() => <CardSkeleton />}
                    scrollEnabled={false}
                    showsVerticalScrollIndicator={false}
                    columnWrapperStyle={styles.column}
                    contentContainerStyle={[styles.scroll, contentPad]}
                />
            ) : items.length === 0 ? (
                <ScrollView
                    contentContainerStyle={styles.flexGrow}
                    showsVerticalScrollIndicator={false}
                    {...iosScroll}
                    refreshControl={refreshCtl}
                >
                    <View
                        style={[
                            styles.empty,
                            {
                                paddingTop:
                                    Platform.OS === "ios"
                                        ? Spacing[16]
                                        : headerHeight + Spacing[16],
                            },
                        ]}
                    >
                    <ThemedText
                        style={[
                            styles.emptyTitle,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "لا توجد عقارات", en: "No listings yet" })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.emptyBody,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({
                            ar: "أضف عقارك الأول وابدأ باستقبال الحجوزات.",
                            en: "Add your first place and start taking bookings.",
                        })}
                    </ThemedText>
                    <PressableScale
                        scaleTo={0.97}
                        haptic="forward"
                        onPress={() => router.push("/place-wizard")}
                        style={styles.emptyBtn}
                    >
                        <ThemedText
                            style={[
                                styles.emptyBtnText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "أضف عقارًا", en: "Add a place" })}
                        </ThemedText>
                    </PressableScale>
                    </View>
                </ScrollView>
            ) : (
                <FlatList
                    data={gridData}
                    keyExtractor={(l) => l.id}
                    numColumns={2}
                    renderItem={({ item }) =>
                        isSpacer(item) ? (
                            <View style={styles.spacer} />
                        ) : (
                            <PlaceGridCard listing={item} />
                        )
                    }
                    showsVerticalScrollIndicator={false}
                    columnWrapperStyle={styles.column}
                    {...iosScroll}
                    contentContainerStyle={[
                        styles.scroll,
                        {
                            paddingTop:
                                Platform.OS === "ios" ? 0 : refreshTop,
                            paddingBottom: contentPad.paddingBottom,
                        },
                    ]}
                    refreshControl={refreshCtl}
                    removeClippedSubviews
                    initialNumToRender={8}
                    windowSize={5}
                />
            )}

            {!loading ? (
                <View
                    style={[
                        styles.fab,
                        { bottom: insets.bottom * 0.75 + 64 + Spacing[4] },
                    ]}
                    pointerEvents="box-none"
                >
                    <HostFab onPress={() => router.push("/place-wizard")}>
                        <ThemedText style={styles.fabPlus}>+</ThemedText>
                    </HostFab>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.light.background },
    flexGrow: { flexGrow: 1 },
    scroll: { paddingHorizontal: Spacing[5], gap: Spacing[4] },
    column: { gap: Spacing[3] },
    empty: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: Spacing[8],
        gap: Spacing[3],
    },
    emptyTitle: {
        fontSize: 18,
        lineHeight: 24,
        color: TEXT_PRIMARY,
        textAlign: "center",
    },
    emptyBody: {
        fontSize: 14,
        lineHeight: 21,
        color: Colors.light.textMuted,
        textAlign: "center",
    },
    emptyBtn: {
        marginTop: Spacing[2],
        height: 50,
        paddingHorizontal: Spacing[8],
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: Colors.light.coral,
        alignItems: "center",
        justifyContent: "center",
    },
    emptyBtnText: { fontSize: 15, color: "#FFFFFF" },

    card: { flex: 1 },
    spacer: { flex: 1 },
    imageWrap: {
        width: "100%",
        aspectRatio: 1,
        borderRadius: 20,
        borderCurve: "continuous",
        overflow: "hidden",
        backgroundColor: "#F3F4F6",
    },
    image: { width: "100%", aspectRatio: 1, borderRadius: 20 },
    imageFallback: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F3F4F6",
    },
    fallbackGlyph: { fontSize: 40, lineHeight: 46 },
    badge: {
        position: "absolute",
        top: Spacing[2],
        insetInlineStart: Spacing[2],
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 3,
        borderRadius: 999,
    },
    badgeText: { fontSize: 10, lineHeight: 13 },
    editChip: {
        position: "absolute",
        top: Spacing[2],
        insetInlineEnd: Spacing[2],
        paddingHorizontal: Spacing[3],
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.92)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 2,
    },
    editChipText: { fontSize: 11, lineHeight: 15, color: "#111111" },

    meta: { paddingTop: Spacing[2], gap: 3 },
    title: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY },
    sub: { fontSize: 12, lineHeight: 16, color: "#6B7280" },
    priceRow: { alignItems: "center", justifyContent: "space-between", gap: Spacing[2] },
    price: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: TEXT_PRIMARY },
    unitsBadge: {
        flexShrink: 0,
        paddingHorizontal: Spacing[2],
        paddingVertical: 2,
        borderRadius: 999,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    unitsBadgeText: { fontSize: 10, lineHeight: 14, color: "#6B7280" },
    reject: { marginTop: 2, fontSize: 11, lineHeight: 15, color: "#B42318" },

    // Physical `right` so the add button stays bottom-right in both languages.
    fab: { position: "absolute", right: Spacing[5] },
    fabPlus: { color: "#FFFFFF", fontSize: 30, lineHeight: 34, marginTop: -2 },
});
