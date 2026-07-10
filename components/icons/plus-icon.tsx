import Svg, { Path } from "react-native-svg";

interface PlusIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function PlusIcon({
  size = 20,
  color = "#FFFFFF",
  strokeWidth = 2,
}: PlusIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5V19M5 12H19"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}
