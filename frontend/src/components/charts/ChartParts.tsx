import type { ReactNode } from "react";
import { Skeleton } from "../common/States";
import { useChartTheme } from "./useChartTheme";

export function ChartFrame({ loading, empty, emptyText = "No data in the loaded window yet.", height = 260, children }: {
  loading?: boolean; empty?: boolean; emptyText?: string; height?: number; children: ReactNode;
}) {
  if (loading) return <Skeleton className="w-full" />;
  if (empty) return <div className="grid place-items-center text-sm text-faint" style={{ height }}>{emptyText}</div>;
  return <div style={{ height }} className="w-full">{children}</div>;
}

export function useAxisProps() {
  const c = useChartTheme();
  return {
    c,
    axis: { stroke: c.faint, tick: { fill: c.faint, fontSize: 11 }, tickLine: false, axisLine: { stroke: c.line } },
    grid: { stroke: c.line, strokeDasharray: "3 3", vertical: false },
    tooltip: {
      contentStyle: { background: c.surface, border: `1px solid ${c.line}`, borderRadius: 8, fontSize: 12, color: c.ink },
      labelStyle: { color: c.muted, marginBottom: 4 },
      itemStyle: { color: c.ink, padding: 0 },
      cursor: { fill: c.raised, opacity: 0.6 },
    },
    legend: { wrapperStyle: { fontSize: 12, color: c.muted } },
  };
}

export const shortDay = (k: string) => {
  const [, m, d] = k.split("-");
  return `${Number(d)}/${Number(m)}`;
};
