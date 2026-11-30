import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { TopGlow } from "@/components/top-glow";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { itemImage } from "@/constants/occasion-art";
import {
    OCCASION_ITEMS,
    occasionItemPrice,
    type OccasionItemInfo,
    type OccasionItemKey,
    type OccasionTheme,
} from "@/constants/occasions";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { setOccasionItemSheet } from "@/data/occasion-item-sheet";
import { formatSarRange } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

/**
 * Suggestions after the build sequence: the styling pieces as a list the guest
 * can trim (tap the circle) and read up on (tap the row → details sheet), with
 * an estimated price per piece and a running total. Only the page itself
 * animates in; rows stay still.
 */
export function OccasionPreview({
    theme,
    accent,
    guestsRange,
    selected,
    onToggle,
    onBack,
    onNext,
}: {
    theme?: OccasionTheme;
    accent: string;
    guestsRange?: string | null;
    selected: OccasionItemKey[];
    onToggle: (key: OccasionItemKey) => void;
    onBack: () => void;
    onNext: () => void;
}) {
    const t = useT();
    const router = useRouter();
    const { locale, isRTL } = useLocale();
    const insets = useSafeAreaInsets();
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const ctaBarHeight = 54 + Spacing[4] * 2 + insets.bottom;

    const total = OCCASION_ITEMS.filter((i) => selected.includes(i.key)).reduce(
        (acc, i) => {
            const p = occasionItemPrice(i, guestsRange);
            return { min: acc.min + p.min, max: acc.max + p.max };
        },
        { min: 0, max: 0 },
    );
    const none = selected.length === 0;

    const openItem = (item: OccasionItemInfo) => {
        setOccasionItemSheet({
            item: item.key,
            themeKey: theme?.key,
            guestsRange,
        });
        router.push("/occasion-item");
    };

    return (
        <Animated.View entering={FadeIn.duration(260)} style={styles.container}>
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

                <View>
                    <ThemedText
                        style={[styles.title, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t({
                            ar: "اقتراحاتنا لمناسبتك 🎉",
                            en: "Our suggestions for your occasion 🎉",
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
                            ar: "هذي القطع اللي نقترحها بألوان ثيمك. اضغط على أي قطعة تشوف تفاصيلها، وشيل اللي ما تبيه.",
                            en: "Here are the pieces we suggest in your colours. Tap one for details, and remove anything you don't want.",
                        })}
                    </ThemedText>
                </View>

                {theme ? (
                    <View style={styles.themeChip}>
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
                        <ThemedText
                            style={[styles.themeChipText, { fontFamily: font("medium") }]}
                        >
                            {t({ ar: "ثيم", en: "Theme" })}{" "}
                            {locale === "ar" ? theme.ar : theme.en}
                        </ThemedText>
                    </View>
                ) : null}

                <View style={styles.list}>
                    {OCCASION_ITEMS.map((item) => (
                        <ItemRow
                            key={item.key}
                            item={item}
                            themeKey={theme?.key}
                            guestsRange={guestsRange}
                            included={selected.includes(item.key)}
                            onOpen={() => openItem(item)}
                            onToggle={() => onToggle(item.key)}
                        />
                    ))}
                </View>

                <View style={styles.totalCard}>
                    <View style={styles.totalRow}>
                        <ThemedText
                            style={[styles.totalLabel, rtlText, { fontFamily: font("medium") }]}
                        >
                            {t({ ar: "التكلفة التقديرية", en: "Estimated cost" })}
                        </ThemedText>
                        <ThemedText style={[styles.totalValue, { fontFamily: font("bold") }]}>
                            {none ? "—" : formatSarRange(total.min, total.max, locale)}
                        </ThemedText>
                    </View>
                    <ThemedText
                        style={[styles.totalNote, rtlText, { fontFamily: font("regular") }]}
                    >
                        {t({
                            ar: "السعر النهائي يتحدد بعد ما نخطط معك التفاصيل بالضبط.",
                            en: "The final price is set once we plan the exact details with you.",
                        })}
                    </ThemedText>
                </View>
            </ScrollView>

            <View
                style={[styles.ctaBar, { paddingBottom: insets.bottom + Spacing[4] }]}
            >
                <PressableScale
                    onPress={onNext}
                    disabled={none}
                    scaleTo={0.97}
                    haptic="forward"
                    style={[styles.cta, none && styles.ctaDisabled]}
                >
                    <ThemedText style={[styles.ctaText, { fontFamily: font("bold") }]}>
                        {none
                            ? t({ ar: "اختر قطعة وحدة على الأقل", en: "Pick at least one piece" })
                            : t({ ar: "التالي", en: "Next" })}
                    </ThemedText>
                </PressableScale>
            </View>
        </Animated.View>
    );
}

function ItemRow({
    item,
    themeKey,
    guestsRange,
    included,
    onOpen,
    onToggle,
}: {
    item: OccasionItemInfo;
    themeKey?: string;
    guestsRange?: string | null;
    included: boolean;
    onOpen: () => void;
    onToggle: () => void;
}) {
    const t = useT();
    const { locale, isRTL } = useLocale();
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const price = occasionItemPrice(item, guestsRange);

    return (
        <PressableScale onPress={onOpen} scaleTo={0.98} haptic="tap" style={styles.card}>
            <View style={[styles.row, !included && styles.removed]}>
                <View style={styles.thumb}>
                    <Image
                        source={itemImage(item.key, themeKey)}
                        style={styles.thumbImage}
                        contentFit="contain"
                    />
                </View>
                <View style={styles.rowText}>
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.itemName, rtlText, { fontFamily: font("bold") }]}
                    >
                        {t(item)}
                    </ThemedText>
                    <ThemedText
                        numberOfLines={1}
                        style={[
                            styles.itemPrice,
                            rtlText,
                            { fontFamily: font("medium") },
                            !included && styles.struck,
                        ]}
                    >
                        {formatSarRange(price.min, price.max, locale)}
                    </ThemedText>
                    <View style={styles.moreRow}>
                        <ThemedText style={[styles.moreText, { fontFamily: font("medium") }]}>
                            {t({ ar: "التفاصيل", en: "Details" })}
                        </ThemedText>
                        <IconSymbol
                            name={isRTL ? "chevron.left" : "chevron.right"}
                            size={12}
                            color="#8A8A8A"
                        />
                    </View>
                </View>
            </View>
            <PressableScale
                onPress={onToggle}
                scaleTo={0.85}
                haptic="select"
                hitSlop={10}
                style={[styles.toggle, included ? styles.toggleOn : styles.toggleOff]}
            >
                <IconSymbol
                    name={included ? "checkmark" : "plus"}
                    size={16}
                    color={included ? "#FFFFFF" : Colors.light.text}
                />
            </PressableScale>
        </PressableScale>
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

    themeChip: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: Spacing[2],
        paddingVertical: 6,
        paddingStart: 6,
        paddingEnd: Spacing[3],
        borderRadius: 999,
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    swatches: { flexDirection: "row" },
    swatch: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        borderColor: "#FFFFFF",
    },
    swatchOverlap: { marginStart: -7 },
    themeChipText: { fontSize: 13, lineHeight: 18, color: Colors.light.text },

    list: { gap: Spacing[3] },
    card: {
        flexDirection: "row",
        alignItems: "center",
        paddingEnd: Spacing[4],
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: "#FFFFFF",
        ...cardShadow,
    },
    row: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        padding: Spacing[3],
    },
    removed: { opacity: 0.45 },
    thumb: {
        width: 76,
        height: 76,
        borderRadius: 18,
        borderCurve: "continuous",
        backgroundColor: "#FAF7F2",
        alignItems: "center",
        justifyContent: "center",
    },
    thumbImage: { width: 68, height: 68 },
    rowText: { flex: 1, gap: 2 },
    itemName: { fontSize: 16, lineHeight: 22, color: Colors.light.text },
    itemPrice: { fontSize: 14, lineHeight: 19, color: "#4A4A4A" },
    struck: { textDecorationLine: "line-through", color: "#9A9A9A" },
    moreRow: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 2 },
    moreText: { fontSize: 12, lineHeight: 16, color: "#8A8A8A" },
    toggle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    toggleOn: { backgroundColor: "#111111" },
    toggleOff: { borderWidth: 1.5, borderColor: "#CFCFCF", backgroundColor: "#FFFFFF" },

    totalCard: {
        padding: Spacing[4],
        gap: Spacing[2],
        borderRadius: 22,
        borderCurve: "continuous",
        backgroundColor: "#FAF7F2",
    },
    totalRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: Spacing[3],
    },
    totalLabel: { fontSize: 14, lineHeight: 20, color: "#6A6A6A" },
    totalValue: { fontSize: 17, lineHeight: 23, color: Colors.light.text },
    totalNote: { fontSize: 12, lineHeight: 18, color: "#8A8A8A" },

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
    ctaDisabled: { backgroundColor: "#CFCFCF" },
    ctaText: { color: "#FFFFFF", fontSize: 16, lineHeight: 21 },
});
