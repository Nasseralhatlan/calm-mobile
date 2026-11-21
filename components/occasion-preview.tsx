import { Image } from "expo-image";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EntranceItem } from "@/components/entrance-item";
import { BUILD_STAGES } from "@/components/occasion-building";
import { PressableScale } from "@/components/pressable-scale";
import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { OccasionTheme } from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useLocale, useT } from "@/lib/i18n";

// The design pieces shown as suggestions (every build stage except "colours").
const PIECES = BUILD_STAGES.filter((s) => s.key !== "colors");
const PIECE_LABEL: Record<string, { ar: string; en: string }> = {
    stand: { ar: "ستاند التصوير", en: "Photo stand" },
    dining: { ar: "طاولة الطعام", en: "Dining table" },
    venue: { ar: "تنسيق المكان", en: "Venue styling" },
    cake: { ar: "طاولة الكيكة", en: "Cake table" },
};

/**
 * First look at the styled occasion after the build sequence. Placeholder for
 * the real per-item mock-ups (which the user will be able to customise).
 */
export function OccasionPreview({
    theme,
    accent,
    submitting,
    error,
    onBack,
    onSend,
}: {
    theme?: OccasionTheme;
    accent: string;
    submitting: boolean;
    error: string | null;
    onBack: () => void;
    onSend: () => void;
}) {
    const t = useT();
    const { locale, isRTL } = useLocale();
    const insets = useSafeAreaInsets();
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const ctaBarHeight = 54 + Spacing[4] * 2 + insets.bottom;

    return (
        <View style={styles.container}>
            <TopGlow color={accent} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scroll,
                    {
                        paddingTop: insets.top + Spacing[2],
                        paddingBottom: ctaBarHeight + Spacing[6],
                    },
                ]}
            >
                <View style={styles.topRow}>
                    <PressableScale
                        onPress={onBack}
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
                </View>

                <EntranceItem delay={0}>
                    <ThemedText
                        style={[styles.title, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t({
                            ar: "تنسيق مناسبتك جاهز 🎉",
                            en: "Your occasion styling is ready 🎉",
                        })}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.subtitle,
                            rtlText,
                            { fontFamily: font("regular") },
                        ]}
                    >
                        {t({
                            ar: "هذي فكرة أولية بالألوان اللي اخترتها، وقريب تقدر تعدّل كل تصميم: تغيّر الألوان، تضيف أو تشيل.",
                            en: "Here's a first look in your colours. Soon you'll be able to customise each design: change colours, add or remove items.",
                        })}
                    </ThemedText>
                </EntranceItem>

                {theme ? (
                    <EntranceItem delay={80}>
                        <View style={styles.paletteCard}>
                            <View style={styles.swatches}>
                                {theme.colors.map((c, i) => (
                                    <View
                                        key={c + i}
                                        style={[
                                            styles.swatch,
                                            i > 0 && styles.swatchOverlap,
                                            {
                                                backgroundColor: c,
                                                zIndex: theme.colors.length - i,
                                            },
                                        ]}
                                    />
                                ))}
                            </View>
                            <View style={styles.paletteText}>
                                <ThemedText
                                    style={[
                                        styles.paletteLabel,
                                        rtlText,
                                        { fontFamily: font("regular") },
                                    ]}
                                >
                                    {t({ ar: "ثيم الألوان", en: "Colour theme" })}
                                </ThemedText>
                                <ThemedText
                                    style={[
                                        styles.paletteName,
                                        rtlText,
                                        { fontFamily: font("bold") },
                                    ]}
                                >
                                    {locale === "ar" ? theme.ar : theme.en}
                                </ThemedText>
                            </View>
                        </View>
                    </EntranceItem>
                ) : null}

                <View style={styles.grid}>
                    {PIECES.map((p, i) => (
                        <EntranceItem
                            key={p.key}
                            delay={140 + i * 70}
                            style={styles.cell}
                        >
                            <View style={styles.card}>
                                <Image
                                    source={p.image}
                                    style={styles.cardImage}
                                    contentFit="contain"
                                />
                                <ThemedText
                                    numberOfLines={1}
                                    style={[
                                        styles.cardLabel,
                                        { fontFamily: font("bold") },
                                    ]}
                                >
                                    {t(PIECE_LABEL[p.key])}
                                </ThemedText>
                                {theme ? (
                                    <View style={styles.dots}>
                                        {theme.colors.slice(0, 3).map((c, j) => (
                                            <View
                                                key={c + j}
                                                style={[
                                                    styles.dot,
                                                    { backgroundColor: c },
                                                ]}
                                            />
                                        ))}
                                    </View>
                                ) : null}
                            </View>
                        </EntranceItem>
                    ))}
                </View>

                {error ? (
                    <ThemedText
                        style={[styles.error, rtlText, { fontFamily: font("medium") }]}
                    >
                        {error}
                    </ThemedText>
                ) : null}
            </ScrollView>

            <View
                style={[styles.ctaBar, { paddingBottom: insets.bottom + Spacing[4] }]}
            >
                <PressableScale
                    onPress={onSend}
                    disabled={submitting}
                    scaleTo={0.97}
                    haptic="forward"
                    style={styles.cta}
                >
                    {submitting ? (
                        <Spinner
                            size={20}
                            color="#FFFFFF"
                            trackColor="rgba(255,255,255,0.25)"
                        />
                    ) : (
                        <ThemedText
                            style={[styles.ctaText, { fontFamily: font("bold") }]}
                        >
                            {t({ ar: "أرسل الطلب", en: "Send request" })}
                        </ThemedText>
                    )}
                </PressableScale>
            </View>
        </View>
    );
}

const cardShadow = Platform.select({
    ios: {
        shadowColor: "#7A3A33",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
    },
    android: { elevation: 5 },
});

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#FFFFFF" },
    scroll: { paddingHorizontal: Spacing[5], gap: Spacing[5] },
    topRow: { flexDirection: "row" },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255, 255, 255, 0.7)",
    },
    title: { fontSize: 21, lineHeight: 29, color: Colors.light.text },
    subtitle: {
        marginTop: Spacing[1] + 2,
        fontSize: 14,
        lineHeight: 21,
        color: "#6A6A6A",
    },

    paletteCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[4],
        padding: Spacing[4],
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    swatches: { flexDirection: "row" },
    swatch: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 2.5,
        borderColor: "#FFFFFF",
        ...Platform.select({
            ios: {
                shadowColor: "#000000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.12,
                shadowRadius: 4,
            },
            android: { elevation: 2 },
        }),
    },
    swatchOverlap: { marginStart: -10 },
    paletteText: { flex: 1 },
    paletteLabel: { fontSize: 12, lineHeight: 16, color: "#8A8A8A" },
    paletteName: { fontSize: 16, lineHeight: 22, color: Colors.light.text },

    grid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[4] },
    cell: { width: "46%", flexGrow: 1 },
    card: {
        alignItems: "center",
        gap: Spacing[2],
        paddingTop: Spacing[3],
        paddingBottom: Spacing[4],
        paddingHorizontal: Spacing[3],
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    cardImage: { width: "100%", height: 130 },
    cardLabel: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    dots: { flexDirection: "row", gap: 5 },
    dot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.08)",
    },

    error: { fontSize: 13, lineHeight: 19, color: "#C62828" },
    ctaBar: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        paddingTop: Spacing[4],
        paddingHorizontal: Spacing[5],
        backgroundColor: "#FFFFFF",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "#EEEEEE",
    },
    cta: {
        minHeight: 54,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#111111",
    },
    ctaText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },
});
