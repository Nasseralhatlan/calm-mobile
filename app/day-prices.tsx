import { Stack } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { getDayPrices } from "@/data/day-prices";
import type { WeekDay } from "@/lib/api";
import { formatPriceSR } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const DIVIDER_COLOR = "#F0F0F0";

// Sun→Sat; Fri/Sat = Saudi weekend (shown in coral).
const WEEKDAY_ROWS: { key: WeekDay; ar: string; en: string; weekend?: boolean }[] = [
    { key: "sunday", ar: "الأحد", en: "Sunday" },
    { key: "monday", ar: "الإثنين", en: "Monday" },
    { key: "tuesday", ar: "الثلاثاء", en: "Tuesday" },
    { key: "wednesday", ar: "الأربعاء", en: "Wednesday" },
    { key: "thursday", ar: "الخميس", en: "Thursday" },
    { key: "friday", ar: "الجمعة", en: "Friday", weekend: true },
    { key: "saturday", ar: "السبت", en: "Saturday", weekend: true },
];

export default function DayPricesScreen() {
    const { locale } = useLocale();
    const t = useT();
    const isRTL = locale === "ar";
    const perDay = getDayPrices();

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView edges={["bottom"]}>
                <ThemedText
                    style={[
                        styles.title,
                        { fontFamily: fontFamilyFor("bold", locale), textAlign: "center" },
                    ]}
                >
                    {t({ ar: "أسعار الأيام", en: "Days pricing" })}
                </ThemedText>
                <View style={styles.list}>
                    {WEEKDAY_ROWS.map((d) => (
                        <View key={d.key} style={styles.row}>
                            <ThemedText
                                style={[
                                    styles.label,
                                    d.weekend && styles.weekend,
                                    {
                                        fontFamily: fontFamilyFor(d.weekend ? "bold" : "medium", locale),
                                        textAlign: "left",
                                        writingDirection: isRTL ? "rtl" : "ltr",
                                    },
                                ]}
                            >
                                {t({ ar: d.ar, en: d.en })}
                            </ThemedText>
                            <ThemedText
                                style={[
                                    styles.price,
                                    d.weekend && styles.weekend,
                                    { fontFamily: fontFamilyFor(d.weekend ? "bold" : "medium", locale) },
                                ]}
                            >
                                {perDay ? formatPriceSR(perDay[d.key]) : "—"}
                            </ThemedText>
                        </View>
                    ))}
                </View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: Colors.light.background,
        paddingHorizontal: Spacing[5],
        paddingTop: Spacing[5],
    },
    title: { fontSize: 20, lineHeight: 26, color: TEXT_PRIMARY, marginBottom: Spacing[3] },
    list: { paddingBottom: Spacing[4] },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: Spacing[3],
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: DIVIDER_COLOR,
    },
    label: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
    price: { fontSize: 15, lineHeight: 20, color: TEXT_PRIMARY },
    weekend: { color: Colors.light.coral },
});
