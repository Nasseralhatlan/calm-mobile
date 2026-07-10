import Svg, { Path } from "react-native-svg";

interface IconProps {
    size?: number;
    color?: string;
}

/** Triangle — used for "Make active" (publish a paused listing). */
export function PlayIcon({ size = 24, color = "#000000" }: IconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
                d="M6 18.1136V5.88638C6 4.25963 7.83874 3.31339 9.16248 4.25891L17.7215 10.3725C18.8382 11.1702 18.8382 12.8298 17.7215 13.6275L9.16248 19.7411C7.83874 20.6866 6 19.7404 6 18.1136Z"
                stroke={color}
                strokeWidth={1.5}
            />
        </Svg>
    );
}
