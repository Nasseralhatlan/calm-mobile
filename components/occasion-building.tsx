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
const STAGE_MS = 1100;

// What we're "doing" while the plan is prepared. Deliberately about the work,
// not the pieces — the suggestions are revealed on the next screen.
const BUILD_STAGES = [
    {
        key: "requirements",
        image: require("@/assets/occasions/loading/requirements.png"),
        ar: "نجمع متطلباتك",
        en: "Collecting your requirements",
    },
    {
        key: "options",
        image: require("@/assets/occasions/loading/options.png"),
        ar: "نبحث في كل الخيارات",
        en: "Looking up all the options",
    },
    {
        key: "compare",
        image: require("@/assets/occasions/loading/compare.png"),
        ar: "نقارن مع أفضل مناسبات الناس",
        en: "Comparing with people's best occasions",
    },
    {
        key: "touches",
        image: require("@/assets/occasions/loading/touches.png"),
        ar: "نضيف لمساتنا",
        en: "Adding our touches",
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
    }).duration(320);
    const exit = new Keyframe({
        0: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
        100: {
            opacity: 0,
            transform: [{ translateX: -d }, { scale }],
            easing: Easing.in(Easing.cubic),
        },
    }).duration(220);
    return { enter, exit };
}

/**
 * "We're preparing your occasion" sequence, rendered inside the planning form:
 * header copy, then a centred icon → text → loader that shifts through the
 * stages before calling `onDone`.
 */
export function OccasionBuilding({
    onDone,
    startDelay = 0,
    accent = CORAL,
}: {
    onDone: () => void;
    /** Wait before the first stage advances (lets the form animate out). */
    startDelay?: number;
    /** Theme colour for the loader and progress dots. */
    accent?: string;
}) {
    const t = useT();
    const { locale, isRTL } = useLocale();
    const [stage, setStage] = useState(0);

    const icon = useMemo(() => shiftKeyframes(isRTL, 70, 0.8), [isRTL]);
    const label = useMemo(() => shiftKeyframes(isRTL, 30, 1), [isRTL]);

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
            <Animated.View entering={FadeIn.duration(260).delay(startDelay)}>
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
                        ar: "لحظات ونوريك اقتراحاتنا لمناسبتك بالألوان اللي اخترتها",
                        en: "Just a moment, we'll show you our suggestions in the colours you picked",
                    })}
                </ThemedText>
            </Animated.View>

            <Animated.View
                entering={FadeIn.duration(260).delay(startDelay + 80)}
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
                            style={styles.art}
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
                    color={accent}
                    trackColor="rgba(0,0,0,0.08)"
                />

                <View style={styles.dots}>
                    {BUILD_STAGES.map((s, i) => (
                        <StageDot key={s.key} on={i <= stage} color={accent} />
                    ))}
                </View>
            </Animated.View>
        </View>
    );
}

function StageDot({ on, color }: { on: boolean; color: string }) {
    const v = useSharedValue(on ? 1 : 0);
    useEffect(() => {
        v.value = withTiming(on ? 1 : 0, {
            duration: 220,
            easing: Easing.out(Easing.cubic),
        });
    }, [on, v]);
    const style = useAnimatedStyle(() => ({
        width: 6 + v.value * 12,
        backgroundColor: on ? color : "#E4E4E4",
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
    iconSlot: { width: "100%", height: 168 },
    textSlot: { width: "100%", height: 28 },
    layer: {
        ...StyleSheet.absoluteFill,
        alignItems: "center",
        justifyContent: "center",
    },
    art: { width: 168, height: 168 },
    stageText: {
        fontSize: 16,
        lineHeight: 22,
        color: Colors.light.text,
        textAlign: "center",
    },
    dots: { flexDirection: "row", gap: 6, alignItems: "center" },
    dot: { height: 6, borderRadius: 3 },
});
