import { Image } from "expo-image";
import { Stack } from "expo-router";
import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { itemImage } from "@/constants/occasion-art";
import { OCCASION_ITEMS, occasionItemPrice } from "@/constants/occasions";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { getOccasionItemSheet } from "@/data/occasion-item-sheet";
import { formatSarRange } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

// Details sheet for one styling piece on the occasion suggestions list.
export default function OccasionItemSheet() {
    const t = useT();
    const { locale } = useLocale();
    const cfg = getOccasionItemSheet();
    const item = OCCASION_ITEMS.find((i) => i.key === cfg?.item);
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);

    if (!cfg || !item) return <Stack.Screen options={{ headerShown: false }} />;
    const price = occasionItemPrice(item, cfg.guestsRange);

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <View style={styles.art}>
                <Image
                    source={itemImage(item.key, cfg.themeKey)}
                    style={styles.image}
                    contentFit="contain"
                />
            </View>
            <ThemedText style={[styles.title, { fontFamily: font("bold") }]}>
                {t(item)}
            </ThemedText>
            <ThemedText style={[styles.price, { fontFamily: font("medium") }]}>
                {formatSarRange(price.min, price.max, locale)}
            </ThemedText>
            <ThemedText style={[styles.desc, { fontFamily: font("regular") }]}>
                {t(item.desc)}
            </ThemedText>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[6],
        paddingBottom: Spacing[8],
        alignItems: "center",
        gap: Spacing[2],
    },
    art: {
        width: 168,
        height: 168,
        borderRadius: 32,
        borderCurve: "continuous",
        backgroundColor: "#FAF7F2",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: Spacing[2],
    },
    image: { width: 150, height: 150 },
    title: { fontSize: 20, lineHeight: 26, color: "#000000", textAlign: "center" },
    price: { fontSize: 15, lineHeight: 20, color: "#4A4A4A", textAlign: "center" },
    desc: {
        fontSize: 14,
        lineHeight: 22,
        color: "#6B7280",
        textAlign: "center",
        maxWidth: 340,
        marginTop: Spacing[1],
    },
});
