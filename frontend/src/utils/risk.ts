export type Level = "LOW" | "MEDIUM" | "HIGH";

export function normalizeLevel(s: string | null | undefined): Level | null {
  const u = (s ?? "").toUpperCase();
  return u === "LOW" || u === "MEDIUM" || u === "HIGH" ? u : null;
}

/** Same bands as backend/app/services/risk_engine.py: <=30 LOW, <=70 MEDIUM, else HIGH. */
export const levelForScore = (score: number): Level => (score <= 30 ? "LOW" : score <= 70 ? "MEDIUM" : "HIGH");

export const levelClasses: Record<Level, { text: string; bg: string; ring: string; dot: string }> = {
  LOW: { text: "text-low", bg: "bg-low/10", ring: "ring-low/30", dot: "bg-low" },
  MEDIUM: { text: "text-medium", bg: "bg-medium/10", ring: "ring-medium/30", dot: "bg-medium" },
  HIGH: { text: "text-high", bg: "bg-high/10", ring: "ring-high/30", dot: "bg-high" },
};

export const cssVar = (name: string, alpha = 1) => `rgb(var(--${name}) / ${alpha})`;
export const levelColor = (l: Level) => cssVar(l.toLowerCase());
