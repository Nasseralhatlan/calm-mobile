import Svg, { Path } from "react-native-svg";

interface ChevronDownIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function ChevronDownIcon({
  size = 24,
  color = "#000000",
  strokeWidth = 1.5,
}: ChevronDownIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 8L11.6237 15.57C11.8229 15.7976 12.1771 15.7976 12.3763 15.57L19 8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}
