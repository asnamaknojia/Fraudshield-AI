import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "../common/States";

export function KpiCard({ label, value, sub, icon: Icon, tone = "accent", loading, unavailable }: {
  label: string; value: ReactNode; sub?: ReactNode; icon: LucideIcon;
  tone?: "accent" | "low" | "medium" | "high" | "teal"; loading?: boolean; unavailable?: string;
}) {
  const toneText = { accent: "text-accent", low: "text-low", medium: "text-medium", high: "text-high", teal: "text-teal" }[tone];
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-muted">{label}</p>
        <Icon className={`h-4 w-4 ${unavailable ? "text-faint" : toneText}`} aria-hidden />
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-20" />
        : unavailable ? <p className="mt-2 text-sm text-faint">{unavailable}</p>
        : <p className="mt-2 text-[26px] font-semibold leading-none tracking-tight">{value}</p>}
      {sub && !loading && !unavailable && <p className="mt-2 text-xs text-faint">{sub}</p>}
    </div>
  );
}
