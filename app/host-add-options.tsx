import { Stack, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { Spacing, fontFamilyFor } from "@/constants/theme";
import { useLocale, useT } from "@/lib/i18n";

const TEXT_PRIMARY = "#000000";
const TEXT_SECONDARY = "#6B7280";

function CalendarGlyph() {
    return (
        <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
            <Rect x="3.5" y="5" width="17" height="15" rx="3" stroke={TEXT_PRIMARY} strokeWidth={1.6} />
            <Path d="M3.5 9.5h17" stroke={TEXT_PRIMARY} strokeWidth={1.6} />
            <Path d="M8 3v4M16 3v4" stroke={TEXT_PRIMARY} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
    );
}

function BlockGlyph() {
    return (
        <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="8" stroke={TEXT_PRIMARY} strokeWidth={1.6} />
            <Path d="M6.5 6.5l11 11" stroke={TEXT_PRIMARY} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
    );
}

export default function HostAddOptionsScreen() {
    const { locale } = useLocale();
    const t = useT();
    const router = useRouter();

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <ThemedText
                style={[styles.title, { fontFamily: fontFamilyFor("bold", locale), textAlign: "center" }]}
            >
                {t({ ar: "إضافة", en: "Add" })}
            </ThemedText>
            <ThemedText
                style={[styles.subtitle, { fontFamily: fontFamilyFor("regular", locale), textAlign: "center" }]}
            >
                {t({
                    ar: "احجب تواريخ أو زامن تقويم تطبيق آخر.",
                    en: "Block dates or sync another app's calendar.",
                })}
            </ThemedText>

            <View style={styles.row}>
                <PressableScale
                    onPress={() => router.replace("/host-synced-calendars")}
                    scaleTo={0.97}
                    haptic="select"
                    style={styles.cardBtn}
                >
                    <View style={styles.iconCircle}>
                        <CalendarGlyph />
                    </View>
                    <ThemedText
                        style={[styles.cardLabel, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "مزامنة تقويم", en: "Sync calendar" })}
                    </ThemedText>
                </PressableScale>

                <PressableScale
                    onPress={() => router.replace("/host-add-blocking")}
                    scaleTo={0.97}
                    haptic="forward"
                    style={styles.cardBtn}
                >
                    <View style={styles.iconCircle}>
                        <BlockGlyph />
                    </View>
                    <ThemedText
                        style={[styles.cardLabel, { fontFamily: fontFamilyFor("bold", locale) }]}
                    >
                        {t({ ar: "حجب تواريخ", en: "Block dates" })}
                    </ThemedText>
                </PressableScale>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: Spacing[5],
        paddingBottom: Spacing[6],
        paddingHorizontal: Spacing[5],
        alignItems: "center",
    },
    title: { fontSize: 19, lineHeight: 25, color: TEXT_PRIMARY },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
        color: TEXT_SECONDARY,
        marginTop: Spacing[2],
        marginBottom: Spacing[6],
    },
    row: { flexDirection: "row", gap: Spacing[3], alignSelf: "stretch" },
    cardBtn: {
        flex: 1,
        backgroundColor: "#FFFFFF",
        borderRadius: 22,
        borderCurve: "continuous",
        borderWidth: 0.5,
        borderColor: "#F0F0F0",
        paddingVertical: Spacing[5],
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
        elevation: 3,
    },
    iconCircle: {
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: "#F5F5F5",
        alignItems: "center",
        justifyContent: "center",
    },
    cardLabel: { fontSize: 14, lineHeight: 19, color: TEXT_PRIMARY, textAlign: "center" },
});
