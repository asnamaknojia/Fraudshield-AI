/** Pure aggregations over data actually returned by the API. Nothing here invents values. */
import type { Alert, Transaction } from "../types/api";
import { dayKey, parseDate } from "./format";
import { normalizeLevel } from "./risk";

export function flaggedIds(alerts: Alert[]) {
  return new Set(alerts.map((a) => a.transaction_id));
}

/** Highest alert severity per transaction id. */
export function severityByTxn(alerts: Alert[]) {
  const rank = { LOW: 1, MEDIUM: 2, HIGH: 3 } as const;
  const m = new Map<string, "LOW" | "MEDIUM" | "HIGH">();
  for (const a of alerts) {
    const l = normalizeLevel(a.severity);
    if (!l) continue;
    const prev = m.get(a.transaction_id);
    if (!prev || rank[l] > rank[prev]) m.set(a.transaction_id, l);
  }
  return m;
}

export function dailySeries(txns: Transaction[], alerts: Alert[] | null) {
  const flagged = alerts ? flaggedIds(alerts) : null;
  const m = new Map<string, { day: string; total: number; flagged: number; clear: number; volume: number }>();
  for (const t of txns) {
    const d = parseDate(t.timestamp);
    if (!d) continue;
    const k = dayKey(d);
    const row = m.get(k) ?? { day: k, total: 0, flagged: 0, clear: 0, volume: 0 };
    row.total += 1;
    row.volume += t.amount;
    if (flagged) flagged.has(t.id) ? (row.flagged += 1) : (row.clear += 1);
    m.set(k, row);
  }
  return [...m.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function alertsByDay(alerts: Alert[]) {
  const m = new Map<string, { day: string; HIGH: number; MEDIUM: number; LOW: number }>();
  for (const a of alerts) {
    const d = parseDate(a.created_at);
    const l = normalizeLevel(a.severity);
    if (!d || !l) continue;
    const k = dayKey(d);
    const row = m.get(k) ?? { day: k, HIGH: 0, MEDIUM: 0, LOW: 0 };
    row[l] += 1;
    m.set(k, row);
  }
  return [...m.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function byType(txns: Transaction[], alerts: Alert[] | null) {
  const flagged = alerts ? flaggedIds(alerts) : null;
  const m = new Map<string, { type: string; total: number; flagged: number; volume: number }>();
  for (const t of txns) {
    const row = m.get(t.transaction_type) ?? { type: t.transaction_type, total: 0, flagged: 0, volume: 0 };
    row.total += 1;
    row.volume += t.amount;
    if (flagged?.has(t.id)) row.flagged += 1;
    m.set(t.transaction_type, row);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

/** Every scored transaction gets LOW/MEDIUM/HIGH; only MEDIUM/HIGH create alerts, so un-alerted ones are LOW. */
export function riskDistribution(txns: Transaction[], alerts: Alert[]) {
  const sev = severityByTxn(alerts);
  const out = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  for (const t of txns) out[sev.get(t.id) ?? "LOW"] += 1;
  return [
    { level: "LOW" as const, count: out.LOW },
    { level: "MEDIUM" as const, count: out.MEDIUM },
    { level: "HIGH" as const, count: out.HIGH },
  ];
}

export function amountBuckets(txns: Transaction[]) {
  const edges = [0, 100, 500, 1000, 5000, 10000, 50000, Infinity];
  const labels = ["<100", "100–500", "500–1k", "1k–5k", "5k–10k", "10k–50k", "50k+"];
  const rows = labels.map((label) => ({ label, count: 0 }));
  for (const t of txns) {
    const i = edges.findIndex((e, idx) => t.amount >= e && t.amount < edges[idx + 1]!);
    if (i >= 0) rows[i]!.count += 1;
  }
  return rows;
}

export function byHour(txns: Transaction[], alerts: Alert[] | null) {
  const flagged = alerts ? flaggedIds(alerts) : null;
  const rows = Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, "0")}:00`, total: 0, flagged: 0 }));
  for (const t of txns) {
    const d = parseDate(t.timestamp);
    if (!d) continue;
    const r = rows[d.getHours()]!;
    r.total += 1;
    if (flagged?.has(t.id)) r.flagged += 1;
  }
  return rows;
}
