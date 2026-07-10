import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { CircleBackButton } from "@/components/host/circle-back-button";
import { useHostPlaces } from "@/components/host/place-filter";
import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { getPlaceFilter, setPlaceFilter } from "@/data/host-place-filter";
import { pickLang, useLocale, useT } from "@/lib/i18n";

const DIVIDER = "#EEEEEE";

export default function HostPlaceFilterScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const places = useHostPlaces();
    const [draft, setDraft] = useState<string[]>(getPlaceFilter());

    const toggle = (id: string) =>
        setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

    const apply = () => {
        setPlaceFilter(draft);
        router.back();
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <SafeAreaView edges={["top"]} style={styles.headerSafe}>
                <View style={styles.header}>
                    <CircleBackButton variant="close" onPress={() => router.back()} />
                    <ThemedText
                        numberOfLines={1}
                        style={[styles.headerTitle, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "تصفية حسب العقار", en: "Filter by place" })}
                    </ThemedText>
                    <View style={styles.spacer} />
                </View>
            </SafeAreaView>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.list}
            >
                <Pressable onPress={() => setDraft([])} style={styles.row}>
                    <View style={styles.allIcon}>
                        <ThemedText style={styles.allIconText}>∗</ThemedText>
                    </View>
                    <ThemedText
                        style={[styles.rowTitle, { fontFamily: fontFamilyFor("medium", locale) }]}
                    >
                        {t({ ar: "كل العقارات", en: "All places" })}
                    </ThemedText>
                    <View style={[styles.check, draft.length === 0 && styles.checkOn]}>
                        {draft.length === 0 ? <Checkmark /> : null}
                    </View>
                </Pressable>

                {places.map((p) => {
                    const selected = draft.includes(p.id);
                    return (
                        <Pressable key={p.id} onPress={() => toggle(p.id)} style={styles.row}>
                            <Image
                                source={p.cover_photo_url ? { uri: p.cover_photo_url } : undefined}
                                style={styles.cover}
                                contentFit="cover"
                            />
                            <ThemedText
                                numberOfLines={1}
                                style={[styles.rowTitle, { fontFamily: fontFamilyFor("medium", locale) }]}
                            >
                                {pickLang(p.title_ar, p.title_en, p.title)}
                            </ThemedText>
                            <View style={[styles.check, selected && styles.checkOn]}>
                                {selected ? <Checkmark /> : null}
                            </View>
                        </Pressable>
                    );
                })}
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing[4] }]}>
                <PressableScale
                    scaleTo={0.96}
                    haptic="tap"
                    onPress={() => setDraft([])}
                    style={styles.clearBtn}
                >
                    <ThemedText style={[styles.clearText, { fontFamily: fontFamilyFor("bold", locale) }]}>
                        {t({ ar: "مسح", en: "Clear" })}
                    </ThemedText>
                </PressableScale>
                <PressableScale
                    scaleTo={0.97}
                    haptic="select"
                    onPress={apply}
                    style={styles.applyBtn}
                >
                    <ThemedText style={[styles.applyText, { fontFamily: fontFamilyFor("bold", locale) }]}>
                        {t({ ar: "تطبيق", en: "Apply" })}
                    </ThemedText>
                </PressableScale>
            </View>
        </View>
    );
}

function Checkmark() {
    return (
        <Svg width={13} height={13} viewBox="0 0 13 13" fill="none">
            <Path
                d="M2.5 6.8L5.2 9.5L10.5 3.5"
                stroke="#FFFFFF"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </Svg>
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
        paddingTop: Spacing[3],
        paddingBottom: Spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerTitle: { flex: 1, textAlign: "center", fontSize: 16, lineHeight: 21, color: Colors.light.text },
    spacer: { width: 40, height: 40 },

    list: { paddingHorizontal: Spacing[5], paddingTop: Spacing[2], paddingBottom: Spacing[4] },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        paddingVertical: Spacing[3],
    },
    cover: {
        width: 46,
        height: 46,
        borderRadius: 12,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
    allIcon: {
        width: 46,
        height: 46,
        borderRadius: 12,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
        alignItems: "center",
        justifyContent: "center",
    },
    allIconText: { fontSize: 20, lineHeight: 24, color: "#6B7280" },
    rowTitle: { flex: 1, fontSize: 15, lineHeight: 20, color: Colors.light.text },
    check: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: "#D8D8D8",
        alignItems: "center",
        justifyContent: "center",
    },
    checkOn: { backgroundColor: "#000000", borderColor: "#000000" },

    footer: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing[3],
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[3],
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: DIVIDER,
        backgroundColor: Colors.light.background,
    },
    clearBtn: {
        height: 52,
        paddingHorizontal: Spacing[5],
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
        alignItems: "center",
        justifyContent: "center",
    },
    clearText: { fontSize: 15, lineHeight: 20, color: Colors.light.text },
    applyBtn: {
        flex: 1,
        height: 52,
        borderRadius: 16,
        borderCurve: "continuous",
        backgroundColor: "#000000",
        alignItems: "center",
        justifyContent: "center",
    },
    applyText: { fontSize: 15, lineHeight: 20, color: "#FFFFFF" },
});
