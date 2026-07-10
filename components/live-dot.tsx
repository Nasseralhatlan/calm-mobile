import { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

/** A small dot that softly pulses (opacity + scale) to read as a "live" status. */
export function LiveDot({
  color,
  size = 6,
  pulse = true,
}: {
  color: string;
  size?: number;
  pulse?: boolean;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!pulse) return;
    p.value = withRepeat(
      withTiming(1, { duration: 850, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [p, pulse]);
  const style = useAnimatedStyle(() =>
    pulse
      ? { opacity: 0.45 + 0.55 * p.value, transform: [{ scale: 0.8 + 0.35 * p.value }] }
      : {},
  );
  return (
    <Animated.View
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]}
    />
  );
}
