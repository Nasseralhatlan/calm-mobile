import { StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Colors } from "@/constants/theme";

// Very light brand glow from the top edge, fading into white. Absolutely
// positioned — render it first so content sits on top.
export function TopGlow({
    height = 360,
    color = Colors.light.coral,
}: {
    height?: number;
    color?: string;
}) {
    return (
        <Svg
            pointerEvents="none"
            style={styles.glow}
            width="100%"
            height={height}
        >
            <Defs>
                <LinearGradient id="topGlow" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={color} stopOpacity="0.2" />
                    <Stop offset="0.55" stopColor={color} stopOpacity="0.06" />
                    <Stop offset="1" stopColor={color} stopOpacity="0" />
                </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height={height} fill="url(#topGlow)" />
        </Svg>
    );
}

const styles = StyleSheet.create({
    glow: { position: "absolute", top: 0, left: 0, right: 0 },
});
