/** SQLite returns naive datetimes that the backend writes in UTC; treat tz-less strings as UTC. */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const money = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const int = new Intl.NumberFormat();

/** Backend amounts have no currency field, so amounts are shown as plain numbers. */
export const fmtAmount = (n: number) => money.format(n);
export const fmtCompact = (n: number) => compact.format(n);
export const fmtInt = (n: number) => int.format(n);
export const fmtPct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`;

export function fmtDateTime(s: string | null | undefined) {
  const d = parseDate(s);
  return d ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}
export function fmtShortDateTime(s: string | null | undefined) {
  const d = parseDate(s);
  return d ? d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}
/** Avoids showing 0% / 100% for probabilities that only round there. */
export function fmtProbability(p: number) {
  if (p >= 0.9995 && p < 1) return ">99.9%";
  if (p > 0 && p < 0.0001) return "<0.01%";
  return fmtPct(p, p < 0.01 ? 2 : 1);
}
export function fmtRelative(s: string | null | undefined) {
  const d = parseDate(s);
  if (!d) return "—";
  const sec = Math.round((Date.now() - d.getTime()) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} h ago`;
  return `${Math.floor(sec / 86400)} d ago`;
}
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const humanize = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
