import Svg, { Rect } from "react-native-svg";

interface IconProps {
    size?: number;
    color?: string;
}

/** Two bars — used for "Make inactive" (pause a live listing). */
export function PauseIcon({ size = 24, color = "#000000" }: IconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect
                x="6"
                y="2"
                width="5"
                height="20"
                rx="2"
                stroke={color}
                strokeWidth={1.5}
            />
            <Rect
                x="13"
                y="2"
                width="5"
                height="20"
                rx="2"
                stroke={color}
                strokeWidth={1.5}
            />
        </Svg>
    );
}
