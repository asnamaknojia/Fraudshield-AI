import { useMemo } from "react";
import { useTheme } from "../../context/ThemeContext";

const TOKENS = ["accent", "teal", "low", "medium", "high", "muted", "faint", "line", "surface", "raised", "ink"] as const;
type Token = (typeof TOKENS)[number];

/** Resolves theme tokens to concrete colors for Recharts (SVG attributes). */
export function useChartTheme(): Record<Token, string> {
  const { theme } = useTheme();
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    return Object.fromEntries(TOKENS.map((t) => [t, `rgb(${cs.getPropertyValue(`--${t}`).trim().split(/\s+/).join(",")})`])) as Record<Token, string>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
}
