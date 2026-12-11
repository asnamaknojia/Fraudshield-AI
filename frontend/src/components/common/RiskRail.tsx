import { cssVar, type Level } from "../../utils/risk";

/**
 * The signature visual: a horizontal rail showing where a score sits relative to the
 * decision bands (rule engine) or the model's threshold (ML). Values are 0..1.
 */
export function RiskRail({ value, bands, threshold, label }: {
  value: number;
  bands?: { to: number; level: Level }[];
  threshold?: number;
  label: string;
}) {
  const v = Math.min(1, Math.max(0, value));
  const segs = bands ?? [];
  return (
    <div>
      <div className="relative h-3" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={label}>
        <div className="absolute inset-0 flex overflow-hidden rounded-full bg-raised">
          {segs.map((s, i) => {
            const from = i === 0 ? 0 : segs[i - 1]!.to;
            return <div key={s.level} style={{ width: `${(s.to - from) * 100}%`, background: cssVar(s.level.toLowerCase(), 0.22) }} />;
          })}
        </div>
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent/70 transition-[width] duration-700 ease-out" style={{ width: `${v * 100}%` }} />
        {threshold !== undefined && (
          <div className="absolute -inset-y-1.5 w-0.5 bg-ink" style={{ left: `calc(${threshold * 100}% - 1px)` }} title={`Threshold ${Math.round(threshold * 100)}%`} />
        )}
        <div className="absolute -inset-y-1 w-1.5 rounded-full bg-accent shadow-[0_0_0_3px_rgb(var(--surface))] transition-[left] duration-700 ease-out" style={{ left: `calc(${v * 100}% - 3px)` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-faint"><span>0</span><span>50</span><span>100</span></div>
    </div>
  );
}

export const RULE_BANDS = [
  { to: 0.3, level: "LOW" as const },
  { to: 0.7, level: "MEDIUM" as const },
  { to: 1, level: "HIGH" as const },
];
