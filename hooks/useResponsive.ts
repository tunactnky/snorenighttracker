import { useWindowDimensions } from "react-native";

const MAX_CONTENT_WIDTH = 600;

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const contentWidth = isTablet ? Math.min(width * 0.7, MAX_CONTENT_WIDTH) : width;
  const horizontalPadding = isTablet ? (width - contentWidth) / 2 : 24;

  return {
    width,
    height,
    isTablet,
    contentWidth,
    horizontalPadding,
  };
}
