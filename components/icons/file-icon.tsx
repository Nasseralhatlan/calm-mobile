import Svg, { Line, Path } from 'react-native-svg';

interface FileIconProps {
  size?: number;
  stroke?: string;
  strokeWidth?: number;
}

// A document/page icon with a folded corner — used for opening a finance
// document (invoice / credit note) PDF.
export function FileIcon({
  size = 20,
  stroke = '#000000',
  strokeWidth = 2,
}: FileIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M14 3v5h5"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line
        x1="9"
        y1="13"
        x2="15"
        y2="13"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Line
        x1="9"
        y1="17"
        x2="13"
        y2="17"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}
