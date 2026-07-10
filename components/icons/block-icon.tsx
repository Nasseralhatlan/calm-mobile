import Svg, { Circle, Path } from "react-native-svg";

interface IconProps {
    size?: number;
    color?: string;
}

export function BlockIcon({ size = 24, color = "#000000" }: IconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth={1.5} />
            <Path
                d="M16 12L8 12"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
            />
        </Svg>
    );
}
