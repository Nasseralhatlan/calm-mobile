import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { useRouter, type Href } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
    interpolate,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useSharedValue,
} from "react-native-reanimated";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

import { EntranceItem } from "@/components/entrance-item";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import {
    HOME_OCCASION_TYPES,
    type HomeOccasionType,
} from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useTrackView } from "@/hooks/use-track-view";
import { AnalyticsEvent } from "@/lib/analytics";
import { useLocale, useT } from "@/lib/i18n";

const CORAL = Colors.light.coral;
const TOP_GLOW_HEIGHT = 360;
const LOGO_HEIGHT = 36;
// Scroll distance over which the header's blur fades in.
const HEADER_BLUR_RANGE = 24;

export default function OccasionsHome() {
    const router = useRouter();
    const t = useT();
    const { locale, isRTL } = useLocale();
    const insets = useSafeAreaInsets();
    useTrackView(AnalyticsEvent.viewHome);
    // Header floats (blurred) over the scroll, so content starts below it.
    const headerHeight = insets.top + Spacing[3] * 2 + LOGO_HEIGHT;

    // At rest the header is clear so the top glow reads as one gradient; the
    // blur fades in only once content scrolls under it.
    const scrollY = useSharedValue(0);
    const onScroll = useAnimatedScrollHandler((e) => {
        scrollY.value = e.contentOffset.y;
    });
    const headerBgStyle = useAnimatedStyle(() => ({
        opacity: interpolate(
            scrollY.value,
            [0, HEADER_BLUR_RANGE],
            [0, 1],
            "clamp",
        ),
    }));

    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };

    const available = HOME_OCCASION_TYPES.filter((o) => o.available);
    const comingSoon = HOME_OCCASION_TYPES.filter((o) => !o.available);

    const open = (o: HomeOccasionType) =>
        router.push({
            pathname: "/occasion-plan",
            params: { type: o.key },
        } as Href);

    return (
        <View style={styles.container}>
            <TopGlow height={TOP_GLOW_HEIGHT} />

            <Animated.ScrollView
                onScroll={onScroll}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    {
                        paddingTop: headerHeight + Spacing[4],
                        paddingBottom: insets.bottom * 0.75 + 64 + Spacing[10],
                    },
                ]}
                scrollIndicatorInsets={{ top: headerHeight }}
            >
                <EntranceItem delay={0}>
                    <ThemedText
                        style={[
                            styles.title,
                            rtlText,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({
                            ar: "وش نــحــتــفــل فــيــه؟ ✨",
                            en: "What are we celebrating? ✨",
                        })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.subtitle,
                            rtlText,
                            { fontFamily: fontFamilyFor("regular", locale) },
                        ]}
                    >
                        {t({
                            ar: "كل مناسبة تستاهل تكون ذكرى حلوة. اختر مناسبتك وخلّ الباقي علينا.",
                            en: "Every occasion deserves to be a sweet memory. Pick yours and leave the rest to us.",
                        })}
                    </ThemedText>
                </EntranceItem>

                <View style={styles.grid}>
                    {available.map((o, i) => (
                        <EntranceItem
                            key={o.key}
                            delay={80 + i * 60}
                            style={styles.cell}
                        >
                            <PressableScale
                                scaleTo={0.96}
                                haptic="forward"
                                onPress={() => open(o)}
                                style={styles.card}
                            >
                                <Image
                                    source={o.image}
                                    style={styles.cardImageLarge}
                                    contentFit="contain"
                                />
                                <ThemedText
                                    numberOfLines={1}
                                    style={[
                                        styles.cardLabel,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "bold",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {locale === "ar" ? o.ar : o.en}
                                </ThemedText>
                            </PressableScale>
                        </EntranceItem>
                    ))}
                </View>

                <EntranceItem delay={220}>
                    <ThemedText
                        style={[
                            styles.sectionTitle,
                            rtlText,
                            { fontFamily: fontFamilyFor("bold", locale) },
                        ]}
                    >
                        {t({ ar: "قريباً", en: "Coming soon" })}
                    </ThemedText>
                </EntranceItem>

                <View style={styles.grid}>
                    {comingSoon.map((o, i) => (
                        <EntranceItem
                            key={o.key}
                            delay={260 + i * 50}
                            style={styles.cell}
                        >
                            <View style={styles.card}>
                                <Image
                                    source={o.image}
                                    style={[styles.cardImage, styles.dimmed]}
                                    contentFit="contain"
                                />
                                <ThemedText
                                    numberOfLines={1}
                                    style={[
                                        styles.cardLabel,
                                        styles.cardLabelMuted,
                                        {
                                            fontFamily: fontFamilyFor(
                                                "medium",
                                                locale,
                                            ),
                                        },
                                    ]}
                                >
                                    {locale === "ar" ? o.ar : o.en}
                                </ThemedText>
                                <View style={styles.soonPill}>
                                    <ThemedText
                                        style={[
                                            styles.soonText,
                                            {
                                                fontFamily: fontFamilyFor(
                                                    "bold",
                                                    locale,
                                                ),
                                            },
                                        ]}
                                    >
                                        {t({ ar: "قريباً", en: "Soon" })}
                                    </ThemedText>
                                </View>
                            </View>
                        </EntranceItem>
                    ))}
                </View>
            </Animated.ScrollView>

            {/* Blurred header: content scrolls underneath it. */}
            <View style={styles.header} pointerEvents="box-none">
                <Animated.View
                    style={[StyleSheet.absoluteFillObject, headerBgStyle]}
                    pointerEvents="none"
                >
                    <BlurView
                        intensity={60}
                        tint="light"
                        style={StyleSheet.absoluteFillObject}
                    />
                    <View style={styles.headerTint} />
                </Animated.View>
                <SafeAreaView edges={["top"]}>
                    <View style={styles.logoBar}>
                        <Image
                            source={require("@/assets/logo/logo.png")}
                            style={styles.logo}
                            contentFit="contain"
                        />
                    </View>
                </SafeAreaView>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#FFFFFF" },
    header: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        overflow: "hidden",
    },
    headerTint: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(255, 255, 255, 0.55)",
    },
    logoBar: {
        alignItems: "center",
        justifyContent: "center",
        paddingTop: Spacing[3],
        paddingBottom: Spacing[3],
    },
    logo: { width: 90, height: LOGO_HEIGHT },

    scroll: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[4],
        gap: Spacing[5],
    },
    title: { fontSize: 21, lineHeight: 29, color: Colors.light.text },
    subtitle: {
        marginTop: Spacing[1] + 2,
        fontSize: 14,
        lineHeight: 21,
        color: "#6A6A6A",
    },
    sectionTitle: {
        marginTop: Spacing[3],
        fontSize: 18,
        lineHeight: 24,
        color: Colors.light.text,
    },

    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: Spacing[4],
    },
    // flexGrow lets an odd last card ("Other") span the full row.
    cell: { width: "46%", flexGrow: 1 },
    card: {
        borderRadius: 24,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        gap: Spacing[2],
        paddingTop: Spacing[3],
        paddingBottom: Spacing[4],
        paddingHorizontal: Spacing[3],
        ...Platform.select({
            ios: {
                shadowColor: "#7A3A33",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.1,
                shadowRadius: 20,
            },
            android: { elevation: 5 },
        }),
    },
    cardImageLarge: { width: "100%", height: 130 },
    cardImage: { width: "100%", height: 96 },
    dimmed: { opacity: 0.55 },
    cardLabel: { fontSize: 16, lineHeight: 21, color: Colors.light.text },
    cardLabelMuted: { fontSize: 15, color: "#8A8A8A" },
    soonPill: {
        position: "absolute",
        top: Spacing[3],
        start: Spacing[3],
        paddingHorizontal: Spacing[2] + 2,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: CORAL,
        // Soft coral glow around the pill.
        ...Platform.select({
            ios: {
                shadowColor: CORAL,
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.55,
                shadowRadius: 8,
            },
            android: { elevation: 4 },
        }),
    },
    soonText: { fontSize: 11, lineHeight: 14, color: "#FFFFFF" },
});
