import { levelClasses, normalizeLevel, type Level } from "../../utils/risk";
import { humanize } from "../../utils/format";

export function LevelBadge({ level, label }: { level: Level; label?: string }) {
  const c = levelClasses[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${c.bg} ${c.text} ${c.ring}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} aria-hidden />
      {label ?? humanize(level.toLowerCase())}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const l = normalizeLevel(severity);
  return l ? <LevelBadge level={l} /> : <Tag>{severity}</Tag>;
}

export function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" }) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs ${tone === "accent" ? "bg-accent/10 text-accent" : "bg-raised text-muted"}`}>
      {children}
    </span>
  );
}

/** Alert status exactly as stored by the backend (OPEN | REVIEWED | CLOSED). */
export function AlertStatus({ status }: { status: string }) {
  const open = status.toUpperCase() === "OPEN";
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${open ? "text-accent" : "text-muted"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-accent" : "bg-faint"}`} aria-hidden />
      {humanize(status.toLowerCase())}
    </span>
  );
}
