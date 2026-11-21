import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
    Easing,
    FadeIn,
    Keyframe,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

import { Spinner } from "@/components/spinner";
import { ThemedText } from "@/components/themed-text";
import { Colors, Spacing, fontFamilyFor } from "@/constants/theme";
import { fireHaptic } from "@/lib/haptics";
import { useLocale, useT } from "@/lib/i18n";

const CORAL = Colors.light.coral;
const STAGE_MS = 1800;

export const BUILD_STAGES = [
    {
        key: "colors",
        ar: "نطبّق الألوان المختارة على الثيم",
        en: "Applying your colours to the theme",
        image: require("@/assets/occasions/build/colors.png"),
    },
    {
        key: "stand",
        ar: "نجهّز تنسيق ستاند التصوير",
        en: "Styling the photo stand",
        image: require("@/assets/occasions/build/photo-stand.png"),
    },
    {
        key: "dining",
        ar: "نجهّز تنسيق طاولة الطعام",
        en: "Styling the dining table",
        image: require("@/assets/occasions/build/dining-table.png"),
    },
    {
        key: "venue",
        ar: "نضبط تنسيق المكان",
        en: "Arranging the venue",
        image: require("@/assets/occasions/build/venue.png"),
    },
    {
        key: "cake",
        ar: "نجهّز تنسيق طاولة الكيكة",
        en: "Styling the cake table",
        image: require("@/assets/occasions/build/cake-table.png"),
    },
] as const;

// Carousel-style shift: the current item slides out toward the start side
// while the next slides in from the end side (mirrored under RTL).
function shiftKeyframes(isRTL: boolean, distance: number, scale: number) {
    const d = isRTL ? -distance : distance;
    const enter = new Keyframe({
        0: { opacity: 0, transform: [{ translateX: d }, { scale }] },
        100: {
            opacity: 1,
            transform: [{ translateX: 0 }, { scale: 1 }],
            easing: Easing.out(Easing.cubic),
        },
    }).duration(480);
    const exit = new Keyframe({
        0: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
        100: {
            opacity: 0,
            transform: [{ translateX: -d }, { scale }],
            easing: Easing.in(Easing.cubic),
        },
    }).duration(360);
    return { enter, exit };
}

/**
 * "We're styling your occasion" sequence, rendered inside the planning form:
 * header copy, then a centred icon → text → loader that shifts through the
 * five stages before calling `onDone`.
 */
export function OccasionBuilding({
    onDone,
    startDelay = 0,
}: {
    onDone: () => void;
    /** Wait before the first stage advances (lets the form animate out). */
    startDelay?: number;
}) {
    const t = useT();
    const { locale, isRTL } = useLocale();
    const [stage, setStage] = useState(0);

    const icon = useMemo(() => shiftKeyframes(isRTL, 90, 0.8), [isRTL]);
    const label = useMemo(() => shiftKeyframes(isRTL, 36, 1), [isRTL]);

    useEffect(() => {
        const timer = setTimeout(
            () => {
                if (stage < BUILD_STAGES.length - 1) {
                    fireHaptic("select");
                    setStage((s) => s + 1);
                } else {
                    Haptics.notificationAsync(
                        Haptics.NotificationFeedbackType.Success,
                    ).catch(() => {});
                    onDone();
                }
            },
            STAGE_MS + (stage === 0 ? startDelay : 0),
        );
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stage]);

    const rtlText = {
        textAlign: "left" as const,
        writingDirection: isRTL ? ("rtl" as const) : ("ltr" as const),
    };
    const font = (w: "bold" | "medium" | "regular") => fontFamilyFor(w, locale);
    const current = BUILD_STAGES[stage];

    return (
        <View style={styles.wrap}>
            <Animated.View entering={FadeIn.duration(320).delay(startDelay)}>
                <ThemedText
                    style={[styles.title, rtlText, { fontFamily: font("bold") }]}
                >
                    {t({
                        ar: "نجهّز تنسيق مناسبتك ✨",
                        en: "Styling your occasion ✨",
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
                        ar: "لحظات ونوريك كيف بتكون مناسبتك بالألوان اللي اخترتها",
                        en: "Just a moment, we'll show you how your occasion looks in the colours you picked",
                    })}
                </ThemedText>
            </Animated.View>

            <Animated.View
                entering={FadeIn.duration(360).delay(startDelay + 120)}
                style={styles.center}
            >
                <View style={styles.iconSlot}>
                    <Animated.View
                        key={current.key}
                        entering={icon.enter}
                        exiting={icon.exit}
                        style={styles.layer}
                    >
                        <Image
                            source={current.image}
                            style={styles.icon}
                            contentFit="contain"
                        />
                    </Animated.View>
                </View>

                <View style={styles.textSlot}>
                    <Animated.View
                        key={current.key}
                        entering={label.enter}
                        exiting={label.exit}
                        style={styles.layer}
                    >
                        <ThemedText
                            style={[styles.stageText, { fontFamily: font("bold") }]}
                        >
                            {t(current)}
                        </ThemedText>
                    </Animated.View>
                </View>

                <Spinner
                    size={24}
                    color={CORAL}
                    trackColor="rgba(248,131,121,0.18)"
                />

                <View style={styles.dots}>
                    {BUILD_STAGES.map((s, i) => (
                        <StageDot key={s.key} on={i <= stage} />
                    ))}
                </View>
            </Animated.View>
        </View>
    );
}

function StageDot({ on }: { on: boolean }) {
    const v = useSharedValue(on ? 1 : 0);
    useEffect(() => {
        v.value = withTiming(on ? 1 : 0, {
            duration: 300,
            easing: Easing.out(Easing.cubic),
        });
    }, [on, v]);
    const style = useAnimatedStyle(() => ({
        width: 6 + v.value * 12,
        backgroundColor: on ? CORAL : "#E4E4E4",
    }));
    return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
    wrap: { flex: 1, gap: Spacing[5] },
    title: { fontSize: 21, lineHeight: 29, color: Colors.light.text },
    subtitle: {
        marginTop: Spacing[1] + 2,
        fontSize: 14,
        lineHeight: 21,
        color: "#6A6A6A",
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing[5],
        paddingBottom: Spacing[16],
    },
    iconSlot: { width: "100%", height: 200 },
    textSlot: { width: "100%", height: 28 },
    layer: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
    },
    icon: { width: 200, height: 200 },
    stageText: {
        fontSize: 16,
        lineHeight: 22,
        color: Colors.light.text,
        textAlign: "center",
    },
    dots: { flexDirection: "row", gap: 6, alignItems: "center" },
    dot: { height: 6, borderRadius: 3 },
});
