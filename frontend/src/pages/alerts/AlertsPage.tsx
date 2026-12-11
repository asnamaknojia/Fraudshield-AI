import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertStatus, SeverityBadge } from "../../components/common/Badges";
import { Button } from "../../components/common/Button";
import { PageHeader } from "../../components/common/Card";
import { Input, Select } from "../../components/common/Field";
import { Modal } from "../../components/common/Modal";
import { Pagination } from "../../components/common/Pagination";
import { RiskRail, RULE_BANDS } from "../../components/common/RiskRail";
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from "../../components/common/States";
import { useAsync } from "../../hooks/useAsync";
import { useDebounce } from "../../hooks/useDebounce";
import { ANALYTICS_WINDOW } from "../../hooks/useMonitoringData";
import { alertService } from "../../services/alertService";
import { transactionService } from "../../services/transactionService";
import type { Alert } from "../../types/api";
import { fmtDateTime, fmtInt, humanize } from "../../utils/format";
import { levelClasses, normalizeLevel, type Level } from "../../utils/risk";

const PAGE = 12;
const TABS: { key: "" | Level; label: string }[] = [
  { key: "", label: "All" }, { key: "HIGH", label: "High" }, { key: "MEDIUM", label: "Medium" }, { key: "LOW", label: "Low" },
];

function AlertDetail({ alert, onClose }: { alert: Alert | null; onClose: () => void }) {
  const hist = useAsync((s) => transactionService.assessments(alert!.transaction_id, s), [alert?.transaction_id], !!alert);
  const linked = hist.data?.find((h) => h.id === alert?.risk_assessment_id) ?? hist.data?.[0];
  return (
    <Modal open={!!alert} onClose={onClose} title="Alert details" wide
      footer={alert && <Link to={`/transactions/${encodeURIComponent(alert.transaction_id)}`} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg hover:bg-accent/90">Open transaction</Link>}>
      {alert && (
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center gap-3"><SeverityBadge severity={alert.severity} /><AlertStatus status={alert.status} /><span className="ml-auto text-faint">{fmtDateTime(alert.created_at)}</span></div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Alert ID</dt><dd className="id text-ink">{alert.id}</dd></div>
            <div><dt className="text-xs text-muted">Transaction</dt><dd className="id text-ink">{alert.transaction_id}</dd></div>
          </dl>
          <div><p className="text-xs text-muted">Detection reason</p><p className="mt-1">{alert.reason_summary}</p></div>
          {hist.loading ? <Skeleton className="h-24" /> : hist.error ? <ErrorState compact error={hist.error} onRetry={hist.reload} /> : linked ? (
            <>
              <div>
                <p className="text-xs text-muted">Risk score</p>
                <p className="mb-3 text-3xl font-semibold">{linked.final_risk_score.toFixed(0)}<span className="text-base text-faint"> / 100</span></p>
                <RiskRail value={linked.final_risk_score / 100} bands={RULE_BANDS} label="Risk score" />
              </div>
              <div className="rounded-md border-l-2 border-accent bg-raised px-4 py-3"><p className="text-xs text-muted">Recommended action</p><p className="mt-0.5 font-medium">{linked.recommended_action}</p></div>
            </>
          ) : <p className="text-faint">The linked risk assessment couldn't be found.</p>}
          <p className="text-xs text-faint">Alert status is read-only: the backend has no endpoint to review or close alerts yet.</p>
        </div>
      )}
    </Modal>
  );
}

export function AlertsPage() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useAsync((s) => alertService.list(ANALYTICS_WINDOW, s), []);
  const [tab, setTab] = useState<"" | Level>("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounce(q.trim().toLowerCase());
  const rows = data ?? [];

  // Keep the analyst alert queue current without requiring a manual refresh.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reload]);
  const focus = params.get("focus");
  const selected = rows.find((a) => a.id === focus) ?? null;

  const counts = useMemo(() => {
    const c: Record<string, number> = { "": rows.length, HIGH: 0, MEDIUM: 0, LOW: 0 };
    rows.forEach((a) => { const l = normalizeLevel(a.severity); if (l) c[l]! += 1; });
    return c;
  }, [rows]);
  const statuses = useMemo(() => [...new Set(rows.map((a) => a.status))].sort(), [rows]);

  const filtered = useMemo(() => rows.filter((a) => {
    if (tab && normalizeLevel(a.severity) !== tab) return false;
    if (status && a.status !== status) return false;
    if (dq && !`${a.id} ${a.transaction_id} ${a.reason_summary}`.toLowerCase().includes(dq)) return false;
    return true;
  }), [rows, tab, status, dq]);
  useEffect(() => setPage(1), [tab, status, dq]);

  return (
    <>
      <PageHeader title="Fraud alerts" description="Raised automatically when the combined ML and rules score reaches medium (31–70) or high (71–100). This queue refreshes every five seconds while the page is visible."
        actions={<Button variant="secondary" onClick={reload}>Refresh</Button>} />

      <div role="tablist" aria-label="Severity" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(({ key, label }) => {
          const on = tab === key;
          const tone = key ? levelClasses[key] : null;
          return (
            <button key={label} role="tab" aria-selected={on} onClick={() => setTab(key)}
              className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors ${on ? "border-accent/60 bg-accent/10 text-ink" : "border-line text-muted hover:text-ink"}`}>
              {tone && <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden />}
              {label}<span className="tabular-nums text-faint">{loading ? "…" : fmtInt(counts[key] ?? 0)}</span>
            </button>
          );
        })}
      </div>

      <div className="card">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <label htmlFor="alert-q" className="sr-only">Search alerts</label>
            <Input id="alert-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search alert ID, transaction ID or reason" className="pl-9" />
          </div>
          <div>
            <label htmlFor="alert-status" className="sr-only">Status</label>
            <Select id="alert-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((s) => <option key={s} value={s}>{humanize(s.toLowerCase())}</option>)}
            </Select>
          </div>
        </div>
        {error ? <ErrorState error={error} onRetry={reload} />
          : loading ? <TableSkeleton rows={8} cols={6} />
          : filtered.length === 0 ? (
            <EmptyState title={rows.length ? "No alerts match" : "No alerts yet"}
              body={tab === "LOW" ? "The current scoring workflow only raises alerts for medium and high scores, so low-severity alerts are not generated."
                : rows.length ? "Try a different severity, status or search." : "Alerts appear when a scored transaction reaches medium or high risk."} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="border-b border-line bg-bg/40">
                    <tr><th className="th">Severity</th><th className="th">Alert</th><th className="th">Transaction</th><th className="th">Detection reason</th><th className="th">Status</th><th className="th">Raised</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.slice((page - 1) * PAGE, page * PAGE).map((a) => (
                      <tr key={a.id} tabIndex={0} onClick={() => setParams({ focus: a.id })} onKeyDown={(e) => { if (e.key === "Enter") setParams({ focus: a.id }); }}
                        className="cursor-pointer hover:bg-raised/60 focus-visible:bg-raised/60" aria-label={`Open alert ${a.id}`}>
                        <td className="td"><SeverityBadge severity={a.severity} /></td>
                        <td className="td"><span className="id text-ink">{a.id}</span></td>
                        <td className="td"><span className="id">{a.transaction_id}</span></td>
                        <td className="td max-w-[340px] truncate whitespace-nowrap text-muted" title={a.reason_summary}>{a.reason_summary}</td>
                        <td className="td"><AlertStatus status={a.status} /></td>
                        <td className="td text-muted">{fmtDateTime(a.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={PAGE} total={filtered.length} onPage={setPage} />
            </>
          )}
      </div>
      <p className="mt-3 text-xs text-faint">Severity levels come from the backend's AlertSeverity enum (low, medium, high). There is no separate critical tier.</p>
      <AlertDetail alert={selected} onClose={() => setParams({})} />
    </>
  );
}
