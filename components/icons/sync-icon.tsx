import Svg, { Path } from "react-native-svg";

interface IconProps {
    size?: number;
    color?: string;
}

export function SyncIcon({ size = 24, color = "#000000" }: IconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
                d="M13.8033 6.62939L17.9707 7.81707C18.2912 7.90843 18.6097 7.66646 18.6077 7.33313L18.581 2.99988"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
            />
            <Path
                d="M18 7C16.5479 4.98014 14.1776 4 11.5 4C7.08172 4 4 7.75699 4 12.1753C4 12.4968 4.01897 12.8139 4.05585 13.1255"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
            />
            <Path
                d="M10.1974 17.4961L6.02999 16.3084C5.70942 16.2171 5.39091 16.459 5.39296 16.7924L5.41966 21.1256"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
            />
            <Path
                d="M6.00064 17.1255C7.45276 19.1453 9.82308 20.1255 12.5006 20.1255C16.9189 20.1255 20.0006 16.3685 20.0006 11.9502C20.0006 11.6287 19.9817 11.3116 19.9448 10.9999"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
            />
        </Svg>
    );
}
