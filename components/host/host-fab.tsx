import { BlurView } from "expo-blur";
import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/pressable-scale";
import { Shadows } from "@/constants/theme";
import type { HapticKind } from "@/lib/haptics";

/** Round, black-blurred floating button — matches the guest↔host switch FAB. */
export function HostFab({
  onPress,
  children,
  size = 52,
  haptic = "forward",
}: {
  onPress?: () => void;
  children: React.ReactNode;
  size?: number;
  haptic?: HapticKind;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.9}
      haptic={haptic}
      style={[styles.fab, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFillObject} />
      <View style={styles.tint} />
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fab: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...Shadows.modal,
  },
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(24, 24, 24, 0.55)",
  },
});
