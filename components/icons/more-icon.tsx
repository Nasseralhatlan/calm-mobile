import Svg, { Circle } from "react-native-svg";

interface IconProps {
    size?: number;
    color?: string;
}

/** Horizontal three-dots ("more" / manage) glyph. */
export function MoreIcon({ size = 24, color = "#000000" }: IconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="2" fill={color} />
            <Circle cx="4" cy="12" r="2" fill={color} />
            <Circle cx="20" cy="12" r="2" fill={color} />
        </Svg>
    );
}
