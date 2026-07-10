import { StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import { PressableScale } from "@/components/pressable-scale";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

/** White, floating (shadowed) circular button — back chevron or close X. */
export function CircleBackButton({
  onPress,
  variant = "back",
}: {
  onPress: () => void;
  variant?: "back" | "close";
}) {
  const { locale } = useLocale();
  const isRTL = locale === "ar";
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} haptic="back" style={styles.btn}>
      {variant === "close" ? (
        <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
          <Path
            d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
            stroke={Colors.light.text}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      ) : (
        <IconSymbol
          name={isRTL ? "chevron.right" : "chevron.left"}
          size={20}
          color={Colors.light.text}
        />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
});
