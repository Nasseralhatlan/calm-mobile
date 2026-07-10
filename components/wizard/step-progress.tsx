import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
    interpolateColor,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

import { PressableScale } from "@/components/pressable-scale";
import { Colors } from "@/constants/theme";

const TRACK = "#ECECEC";

function Segment({
    filled,
    active,
    onPress,
}: {
    filled: boolean;
    active: boolean;
    onPress?: () => void;
}) {
    const p = useSharedValue(filled ? 1 : 0);
    useEffect(() => {
        p.value = withTiming(filled ? 1 : 0, { duration: 280 });
    }, [filled, p]);
    const fillStyle = useAnimatedStyle(() => ({
        backgroundColor: interpolateColor(
            p.value,
            [0, 1],
            [TRACK, Colors.light.coral],
        ),
    }));
    return (
        <PressableScale
            scaleTo={0.9}
            haptic="select"
            onPress={onPress}
            disabled={!onPress}
            style={styles.touch}
        >
            <Animated.View
                style={[styles.seg, fillStyle, active && styles.segActive]}
            />
        </PressableScale>
    );
}

/** A row of segments that fill smoothly as the host advances. Tappable to
 * navigate (edit mode: any step; create mode: any already-reached step). Under
 * RTL the row reverses so it fills right-to-left. */
export function StepProgress({
    current,
    total,
    maxReached,
    mode,
    onJump,
}: {
    current: number;
    total: number;
    maxReached: number;
    mode: "create" | "edit";
    onJump: (step: number) => void;
}) {
    return (
        <View style={styles.row}>
            {Array.from({ length: total }, (_, i) => {
                const step = i + 1;
                const reachable = mode === "edit" || step <= maxReached;
                return (
                    <Segment
                        key={step}
                        filled={step <= current}
                        active={step === current}
                        onPress={reachable ? () => onJump(step) : undefined}
                    />
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 20,
    },
    touch: { flex: 1, paddingVertical: 8 },
    seg: {
        height: 5,
        borderRadius: 3,
        backgroundColor: TRACK,
    },
    segActive: { height: 7, borderRadius: 3.5 },
});
