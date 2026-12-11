import { Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { PageHeader } from "../../components/common/Card";
import { Input, Select } from "../../components/common/Field";
import { Pagination } from "../../components/common/Pagination";
import { EmptyState, ErrorState, TableSkeleton } from "../../components/common/States";
import { TransactionTable, type SortDir } from "../../components/tables/TransactionTable";
import { useDebounce } from "../../hooks/useDebounce";
import { ANALYTICS_WINDOW, useMonitoringData } from "../../hooks/useMonitoringData";
import { dayKey, fmtInt, humanize, parseDate } from "../../utils/format";
import { severityByTxn } from "../../utils/stats";
import { AnalyzeTransactionDialog } from "./AnalyzeTransactionDialog";

const PAGE = 15;

export function TransactionsPage() {
  const { txns, alerts, canSeeAlerts, reload } = useMonitoringData();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [risk, setRisk] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<SortDir>(null);
  const [page, setPage] = useState(1);
  const dq = useDebounce(q.trim().toLowerCase());
  const dialogOpen = params.get("new") === "1";

  const rows = txns.data ?? [];
  const sev = useMemo(() => (alerts.data ? severityByTxn(alerts.data) : undefined), [alerts.data]);
  const types = useMemo(() => [...new Set(rows.map((r) => r.transaction_type))].sort(), [rows]);

  const filtered = useMemo(() => {
    let r = rows.filter((t) => {
      if (dq && !t.id.toLowerCase().includes(dq)) return false;
      if (type && t.transaction_type !== type) return false;
      if (risk && sev) {
        const l = sev.get(t.id);
        if (risk === "NONE" ? !!l : l !== risk) return false;
      }
      const d = parseDate(t.timestamp);
      if (from && (!d || dayKey(d) < from)) return false;
      if (to && (!d || dayKey(d) > to)) return false;
      return true;
    });
    if (sort) r = [...r].sort((a, b) => (sort === "asc" ? a.amount - b.amount : b.amount - a.amount));
    return r;
  }, [rows, dq, type, risk, sev, from, to, sort]);

  useEffect(() => setPage(1), [dq, type, risk, from, to, sort]);
  const active = !!(q || type || risk || from || to);
  const clear = () => { setQ(""); setType(""); setRisk(""); setFrom(""); setTo(""); };

  return (
    <>
      <PageHeader title="Transactions"
        description={canSeeAlerts ? "All scored transactions. Alert level comes from the fraud alerts each transaction raised." : "Your transactions, newest first."}
        actions={<Button onClick={() => setParams({ new: "1" })}><Plus className="h-4 w-4" /> Analyze transaction</Button>} />

      <div className="card">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_auto]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <label htmlFor="txn-q" className="sr-only">Search by transaction ID</label>
            <Input id="txn-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transaction ID" className="pl-9" />
          </div>
          <div>
            <label htmlFor="f-type" className="sr-only">Transaction type</label>
            <Select id="f-type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {types.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="f-risk" className="sr-only">Alert level</label>
            <Select id="f-risk" value={risk} onChange={(e) => setRisk(e.target.value)} disabled={!canSeeAlerts}
              title={canSeeAlerts ? undefined : "Alert levels require analyst access"}>
              <option value="">{canSeeAlerts ? "All alert levels" : "Alert level (analysts)"}</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="NONE">No alert (low)</option>
            </Select>
          </div>
          <div>
            <label htmlFor="f-from" className="sr-only">From date</label>
            <Input id="f-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          </div>
          <div>
            <label htmlFor="f-to" className="sr-only">To date</label>
            <Input id="f-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </div>
          <Button variant="ghost" onClick={clear} disabled={!active}><X className="h-4 w-4" /> Clear</Button>
        </div>

        {txns.error ? <ErrorState error={txns.error} onRetry={reload} />
          : txns.loading || (canSeeAlerts && alerts.loading) ? <TableSkeleton rows={8} cols={7} />
          : rows.length === 0 ? (
            <EmptyState title="No transactions yet" body="Analyze a transaction to record it and see its risk score."
              action={<Button onClick={() => setParams({ new: "1" })}><Plus className="h-4 w-4" /> Analyze transaction</Button>} />
          ) : filtered.length === 0 ? (
            <EmptyState title="No transactions match these filters" action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} />
          ) : (
            <>
              <TransactionTable rows={filtered.slice((page - 1) * PAGE, page * PAGE)} flags={sev}
                amountSort={sort} onSortAmount={() => setSort((s) => (s === null ? "desc" : s === "desc" ? "asc" : null))} />
              <Pagination page={page} pageSize={PAGE} total={filtered.length} onPage={setPage} />
            </>
          )}
      </div>
      {rows.length >= ANALYTICS_WINDOW && (
        <p className="mt-3 text-xs text-faint">Showing the most recent {fmtInt(ANALYTICS_WINDOW)} transactions. The API has no offset parameter, so older records aren't reachable from this list; open them by ID from the search bar.</p>
      )}
      <AnalyzeTransactionDialog open={dialogOpen} onClose={() => setParams({})} onCreated={reload} />
    </>
  );
}
