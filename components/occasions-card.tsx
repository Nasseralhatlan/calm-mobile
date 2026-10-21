import { Image } from "expo-image";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withSpring,
} from "react-native-reanimated";

import { PressableScale } from "@/components/pressable-scale";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { useLocale, useT } from "@/lib/i18n";

// Replace these three with the real occasion photos (keep the filenames).
const DECK = [
    require("@/assets/occasions/1.jpg"),
    require("@/assets/occasions/2.jpg"),
    require("@/assets/occasions/3.jpg"),
];

const SPRING = { damping: 13, stiffness: 130 };

// A fanned "deck" of occasion photos — the two behind rotate out when it mounts.
function StackedDeck() {
    const back = useSharedValue(0);
    const mid = useSharedValue(0);

    useEffect(() => {
        mid.value = withDelay(80, withSpring(17, SPRING));
        back.value = withDelay(150, withSpring(-19, SPRING));
    }, [back, mid]);

    const backStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${back.value}deg` }],
    }));
    const midStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${mid.value}deg` }],
    }));

    return (
        <View style={styles.stack}>
            <View style={styles.layer}>
                <Animated.View style={[styles.frame, backStyle]}>
                    <Image
                        source={DECK[2]}
                        style={styles.frameImg}
                        contentFit="cover"
                    />
                </Animated.View>
            </View>
            <View style={styles.layer}>
                <Animated.View style={[styles.frame, midStyle]}>
                    <Image
                        source={DECK[1]}
                        style={styles.frameImg}
                        contentFit="cover"
                    />
                </Animated.View>
            </View>
            <View style={styles.layer}>
                <View style={styles.frame}>
                    <Image
                        source={DECK[0]}
                        style={styles.frameImg}
                        contentFit="cover"
                    />
                </View>
            </View>
        </View>
    );
}

// Single Home card (styled like the "continue your last search" card) that
// promotes the occasions experience. Presentational — caller wires `onPress`.
export function OccasionsCard({ onPress }: { onPress: () => void }) {
    const { locale, isRTL } = useLocale();
    const t = useT();

    return (
        <View style={styles.wrap}>
            <PressableScale
                scaleTo={0.985}
                haptic="forward"
                onPress={onPress}
                style={[styles.card, { flexDirection: "row" }]}
            >
                <View style={styles.textCol}>
                    <ThemedText
                        numberOfLines={1}
                        style={[
                            styles.title,
                            {
                                fontFamily: fontFamilyFor("bold", locale),
                                textAlign: "left",
                                writingDirection: isRTL ? "rtl" : "ltr",
                            },
                        ]}
                    >
                        {t({ ar: "خدمة المناسبات", en: "Occasion services" })}
                    </ThemedText>

                    <ThemedText
                        numberOfLines={2}
                        style={[
                            styles.desc,
                            {
                                fontFamily: fontFamilyFor("regular", locale),
                                textAlign: "left",
                                writingDirection: isRTL ? "rtl" : "ltr",
                            },
                        ]}
                    >
                        {t({
                            ar: "نجهّز لك مناسبتك من الألف إلى الياء. أخبرنا بما تريد ونتكفّل بالباقي.",
                            en: "We plan your whole occasion. Tell us what you want and we'll handle the rest.",
                        })}
                    </ThemedText>

                    <View style={[styles.ctaRow, { flexDirection: "row" }]}>
                        <ThemedText
                            style={[
                                styles.ctaText,
                                { fontFamily: fontFamilyFor("bold", locale) },
                            ]}
                        >
                            {t({ ar: "ابدأ", en: "Start" })}
                        </ThemedText>
                        <IconSymbol
                            name="chevron.left"
                            size={13}
                            color={Colors.light.coral}
                            style={
                                isRTL
                                    ? undefined
                                    : { transform: [{ rotate: "180deg" }] }
                            }
                        />
                    </View>
                </View>

                <StackedDeck />
            </PressableScale>
        </View>
    );
}

const FRAME_IMG = 66;

const styles = StyleSheet.create({
    wrap: { paddingHorizontal: Spacing[5] },
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 26,
        borderCurve: "continuous",
        paddingVertical: Spacing[4],
        paddingHorizontal: Spacing[5],
        alignItems: "center",
        gap: Spacing[3],
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.07,
        shadowRadius: 20,
        elevation: 3,
    },
    textCol: { flex: 1, gap: Spacing[1] + 1 },
    title: { fontSize: 15, lineHeight: 20, color: "#000000" },
    desc: { fontSize: 12, lineHeight: 16, color: Colors.light.textMuted },
    ctaRow: { alignItems: "center", gap: Spacing[1] + 2, marginTop: 3 },
    ctaText: { fontSize: 12, lineHeight: 16, color: Colors.light.coral },

    stack: { width: 92, height: 92 },
    layer: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
    },
    frame: {
        backgroundColor: "#FFFFFF",
        padding: 3,
        borderRadius: 20,
        borderCurve: "continuous",
        transformOrigin: "50% 100%",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.16,
        shadowRadius: 10,
        elevation: 5,
    },
    frameImg: {
        width: FRAME_IMG,
        height: FRAME_IMG,
        borderRadius: 17,
        borderCurve: "continuous",
        backgroundColor: "#F3F4F6",
    },
});
