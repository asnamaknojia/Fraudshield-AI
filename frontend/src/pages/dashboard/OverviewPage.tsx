import { Activity, AlertOctagon, BellRing, CheckCircle2, Coins, Percent, ShieldAlert, Smartphone, TrendingUp, UserPlus } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { AlertStatus, SeverityBadge } from "../../components/common/Badges";
import { Button } from "../../components/common/Button";
import { Card, PageHeader } from "../../components/common/Card";
import { EmptyState, ErrorState, TableSkeleton, Unavailable } from "../../components/common/States";
import { ChartFrame, shortDay, useAxisProps } from "../../components/charts/ChartParts";
import { KpiCard } from "../../components/dashboard/KpiCard";
import { TransactionTable } from "../../components/tables/TransactionTable";
import { ANALYTICS_WINDOW, useMonitoringData } from "../../hooks/useMonitoringData";
import { useAsync } from "../../hooks/useAsync";
import { demoService } from "../../services/demoService";
import { fmtAmount, fmtCompact, fmtDateTime, fmtInt, fmtPct, fmtRelative, humanize } from "../../utils/format";
import { levelColor } from "../../utils/risk";
import { alertsByDay, byType, dailySeries, flaggedIds, riskDistribution, severityByTxn } from "../../utils/stats";

const ALERT_ONLY = "Fraud alerts are restricted to analyst and admin accounts by the backend, so this view can't be computed for your role.";

export function OverviewPage() {
  const { txns, alerts, canSeeAlerts, reload } = useMonitoringData();
  const demo = useAsync((signal) => demoService.summary(signal), [], canSeeAlerts);
  const demoRows = useAsync((signal) => demoService.transactions(8, signal), [], canSeeAlerts);
  const refreshAll = () => { reload(); if (canSeeAlerts) { demo.reload(); demoRows.reload(); } };

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && canSeeAlerts) {
        demo.reload();
        demoRows.reload();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [canSeeAlerts, demo.reload, demoRows.reload]);
  const { c, axis, grid, tooltip, legend } = useAxisProps();
  const t = txns.data ?? [];
  const a = alerts.data;

  const s = useMemo(() => {
    const ids = new Set(t.map((x) => x.id));
    const flagged = a ? [...flaggedIds(a)].filter((id) => ids.has(id)).length : null;
    return {
      total: t.length,
      flagged,
      clear: flagged === null ? null : t.length - flagged,
      rate: flagged === null || t.length === 0 ? null : flagged / t.length,
      high: a ? a.filter((x) => x.severity.toUpperCase() === "HIGH").length : null,
      open: a ? a.filter((x) => x.status.toUpperCase() === "OPEN").length : null,
      daily: dailySeries(t, a),
      types: byType(t, a),
      dist: a ? riskDistribution(t, a) : [],
      trend: a ? alertsByDay(a) : [],
      sev: a ? severityByTxn(a) : undefined,
      volume: t.reduce((acc, x) => acc + x.amount, 0),
      max: t.reduce((m, x) => Math.max(m, x.amount), 0),
      newDevice: t.filter((x) => x.is_new_device).length,
      newPayee: t.filter((x) => x.is_new_beneficiary).length,
    };
  }, [t, a]);

  const loadingAlerts = canSeeAlerts && alerts.loading;
  const alertErr = alerts.error ? "Alerts failed to load" : undefined;
  const windowNote = t.length >= ANALYTICS_WINDOW ? `Most recent ${fmtInt(ANALYTICS_WINDOW)} loaded` : "All transactions visible to you";

  if (txns.error) return (<><PageHeader title="Overview" /><div className="card"><ErrorState error={txns.error} onRetry={reload} /></div></>);

  const noData = !txns.loading && t.length === 0;

  return (
    <>
      <PageHeader
        title="Overview"
        description={canSeeAlerts ? "Near-live picture of scored transactions and alerts; data refreshes every five seconds while this tab is open." : "Your recent transactions, risk assessments and personal alerts; data refreshes every five seconds while this tab is open."}
        actions={<Button variant="secondary" onClick={refreshAll}>Refresh</Button>}
      />

      {canSeeAlerts ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <KpiCard label="Transactions" icon={Activity} value={fmtInt(s.total)} sub={windowNote} loading={txns.loading} />
          <KpiCard label="Flagged" icon={ShieldAlert} tone="high" value={fmtInt(s.flagged ?? 0)} sub="Raised a medium or high alert" loading={txns.loading || loadingAlerts} unavailable={alertErr} />
          <KpiCard label="Not flagged" icon={CheckCircle2} tone="low" value={fmtInt(s.clear ?? 0)} sub="Scored low, no alert" loading={txns.loading || loadingAlerts} unavailable={alertErr} />
          <KpiCard label="Flag rate" icon={Percent} tone="medium" value={s.rate === null ? "—" : fmtPct(s.rate)} sub="Flagged ÷ transactions" loading={txns.loading || loadingAlerts} unavailable={alertErr} />
          <KpiCard label="High-risk alerts" icon={AlertOctagon} tone="high" value={fmtInt(s.high ?? 0)} sub="Score above 70" loading={loadingAlerts} unavailable={alertErr} />
          <KpiCard label="Open alerts" icon={BellRing} tone="accent" value={fmtInt(s.open ?? 0)} sub="Status OPEN" loading={loadingAlerts} unavailable={alertErr} />
        </div>
       ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7">
          <KpiCard label="Transactions" icon={Activity} value={fmtInt(s.total)} sub={windowNote} loading={txns.loading} />
          <KpiCard label="Total volume" icon={Coins} tone="teal" value={fmtCompact(s.volume)} sub="Sum of amounts" loading={txns.loading} />
          <KpiCard label="Average amount" icon={TrendingUp} value={s.total ? fmtAmount(s.volume / s.total) : "—"} loading={txns.loading} />
          <KpiCard label="Largest" icon={TrendingUp} tone="medium" value={s.total ? fmtAmount(s.max) : "—"} sub="Single transaction" loading={txns.loading} />
          <KpiCard label="Flagged" icon={ShieldAlert} tone="high" value={fmtInt(s.flagged ?? 0)} sub="Your medium/high-risk transactions" loading={txns.loading || alerts.loading} />
          <KpiCard label="From a new device" icon={Smartphone} tone="medium" value={fmtInt(s.newDevice)} sub="A rule-engine risk signal" loading={txns.loading} />
          <KpiCard label="To a new payee" icon={UserPlus} tone="medium" value={fmtInt(s.newPayee)} sub="A rule-engine risk signal" loading={txns.loading} />
        </div>
      )}

      {!canSeeAlerts && !!alerts.data?.length && (
        <Card title="Your fraud alerts" description="These alerts are linked only to your own submitted transactions." className="mt-4">
          <div className="divide-y divide-line">
            {alerts.data.slice(0, 5).map((alert) => (
              <Link key={alert.id} to={`/transactions/${encodeURIComponent(alert.transaction_id)}`} className="flex flex-wrap items-center gap-3 py-3 hover:bg-raised/40">
                <SeverityBadge severity={alert.severity} />
                <span className="min-w-0 flex-1 truncate text-sm">{alert.reason_summary}</span>
                <span className="text-xs text-muted">{fmtDateTime(alert.created_at)}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {canSeeAlerts && (
        <Card title="Synthetic demo dataset" description="Clearly separated research examples. These records are not real customer transactions and are not included in the customer transaction charts." className="mt-4">
          {demo.error ? <ErrorState compact error={demo.error} onRetry={demo.reload} /> : demo.loading ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><div className="h-16 animate-pulse rounded bg-raised" /><div className="h-16 animate-pulse rounded bg-raised" /><div className="h-16 animate-pulse rounded bg-raised" /><div className="h-16 animate-pulse rounded bg-raised" /></div>
          ) : demo.data ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div><p className="text-xs text-muted">Synthetic transactions</p><p className="mt-1 text-2xl font-semibold tabular-nums">{fmtInt(demo.data.total_transactions)}</p></div>
              <div><p className="text-xs text-muted">Synthetic fraud cases</p><p className="mt-1 text-2xl font-semibold tabular-nums">{fmtInt(demo.data.fraud_cases)}</p></div>
              <div><p className="text-xs text-muted">Synthetic fraud rate</p><p className="mt-1 text-2xl font-semibold tabular-nums">{demo.data.fraud_rate_percent.toFixed(2)}%</p></div>
              <div><p className="text-xs text-muted">Average synthetic amount</p><p className="mt-1 text-2xl font-semibold tabular-nums">{fmtAmount(demo.data.average_transaction_amount)}</p></div>
            </div>
          ) : <EmptyState title="No synthetic dataset imported" body="From the backend folder, run python scripts/seed_demo_transactions.py to import the bundled sample dataset." />}
          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium">Recent synthetic examples</h3>
              <span className="rounded bg-raised px-2 py-1 text-[11px] font-medium tracking-wide text-muted">SYNTHETIC — NOT CUSTOMER DATA</span>
            </div>
            {demoRows.error ? <ErrorState compact error={demoRows.error} onRetry={demoRows.reload} /> : demoRows.loading ? (
              <div className="h-24 animate-pulse rounded bg-raised" />
            ) : !demoRows.data?.length ? <p className="text-sm text-faint">No synthetic rows imported yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3 font-medium">Example ID</th><th className="py-2 pr-3 font-medium">Date</th><th className="py-2 pr-3 font-medium">Type</th><th className="py-2 pr-3 text-right font-medium">Amount</th><th className="py-2 text-right font-medium">Synthetic label</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {demoRows.data.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2 pr-3 font-mono text-xs text-muted">{row.id}</td>
                        <td className="py-2 pr-3 text-muted">{fmtDateTime(row.timestamp)}</td>
                        <td className="py-2 pr-3">{humanize(row.transaction_type)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtAmount(row.amount)}</td>
                        <td className={`py-2 text-right font-medium ${row.is_fraud ? "text-high" : "text-low"}`}>{row.is_fraud ? "Fraud" : "Legitimate"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>
      )}

      {canSeeAlerts && alerts.error && <div className="card mt-4"><ErrorState compact error={alerts.error} onRetry={alerts.reload} /></div>}

      {noData ? (
        <div className="card mt-6">
          <EmptyState title="No transactions yet"
            body="Dashboards update automatically as customer transactions are submitted and scored."
            action={<Link to="/transactions?new=1" className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg hover:bg-accent/90">Analyze a transaction</Link>} />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 xl:grid-cols-3">
            <Card title="Transaction activity" description="Transactions per day" className={canSeeAlerts ? "xl:col-span-2" : "xl:col-span-3"}>
              <ChartFrame loading={txns.loading} empty={s.daily.length === 0}>
                <ResponsiveContainer>
                  <AreaChart data={s.daily} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="actFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={c.accent} stopOpacity={0.3} /><stop offset="100%" stopColor={c.accent} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...grid} />
                    <XAxis dataKey="day" tickFormatter={shortDay} {...axis} />
                    <YAxis allowDecimals={false} {...axis} />
                    <Tooltip {...tooltip} />
                    <Area type="monotone" dataKey="total" name="Transactions" stroke={c.accent} strokeWidth={2} fill="url(#actFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartFrame>
            </Card>

            {canSeeAlerts && (

            <Card title="Risk category distribution" description="Highest alert level per transaction">
                <ChartFrame loading={txns.loading || alerts.loading} empty={s.total === 0}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={s.dist} dataKey="count" nameKey="level" innerRadius="58%" outerRadius="82%" paddingAngle={2} stroke="none">
                        {s.dist.map((d) => <Cell key={d.level} fill={levelColor(d.level)} />)}
                      </Pie>
                      <Tooltip {...tooltip} formatter={(v: number, n: string) => [fmtInt(v), humanize(n.toLowerCase())]} />
                      <Legend {...legend} formatter={(v: string) => humanize(v.toLowerCase())} />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartFrame>

            </Card>

            )}
          </div>

          <div className={`mt-4 grid gap-4 ${canSeeAlerts ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
            {canSeeAlerts && (
            <Card title="Flagged vs not flagged" description="Per day">
                <ChartFrame loading={txns.loading || alerts.loading} empty={s.daily.length === 0} height={230}>
                  <ResponsiveContainer>
                    <BarChart data={s.daily} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                      <CartesianGrid {...grid} />
                      <XAxis dataKey="day" tickFormatter={shortDay} {...axis} />
                      <YAxis allowDecimals={false} {...axis} />
                      <Tooltip {...tooltip} />
                      <Legend {...legend} />
                      <Bar dataKey="clear" name="Not flagged" stackId="a" fill={c.low} fillOpacity={0.75} />
                      <Bar dataKey="flagged" name="Flagged" stackId="a" fill={c.high} radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartFrame>
            </Card>
            )}
            {!canSeeAlerts && (
              <Card title="Volume by day" description="Sum of transaction amounts">
                <ChartFrame loading={txns.loading} empty={s.daily.length === 0} height={230}>
                  <ResponsiveContainer>
                    <BarChart data={s.daily} margin={{ top: 5, right: 4, left: -10, bottom: 0 }}>
                      <CartesianGrid {...grid} />
                      <XAxis dataKey="day" tickFormatter={shortDay} {...axis} />
                      <YAxis tickFormatter={(v: number) => fmtCompact(v)} {...axis} />
                      <Tooltip {...tooltip} formatter={(v: number) => fmtAmount(v)} />
                      <Bar dataKey="volume" name="Volume" fill={c.teal} radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartFrame>
              </Card>
            )}
            <Card title={canSeeAlerts ? "Flags by transaction type" : "Transactions by type"}>
              <ChartFrame loading={txns.loading || (canSeeAlerts && alerts.loading)} empty={s.types.length === 0} height={230}>
                <ResponsiveContainer>
                  <BarChart data={s.types} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                    <CartesianGrid {...grid} />
                    <XAxis dataKey="type" tickFormatter={humanize} {...axis} />
                    <YAxis allowDecimals={false} {...axis} />
                    <Tooltip {...tooltip} labelFormatter={humanize} />
                    <Legend {...legend} />
                    <Bar dataKey="total" name="All" fill={c.accent} fillOpacity={0.35} radius={[3, 3, 0, 0]} />
                    {canSeeAlerts && <Bar dataKey="flagged" name="Flagged" fill={c.high} radius={[3, 3, 0, 0]} />}
                  </BarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </Card>
            {canSeeAlerts && (
            <Card title="Detection trend" description="Alerts raised per day by severity">
                <ChartFrame loading={alerts.loading} empty={s.trend.length === 0} emptyText="No alerts raised yet." height={230}>
                  <ResponsiveContainer>
                    <BarChart data={s.trend} margin={{ top: 5, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid {...grid} />
                      <XAxis dataKey="day" tickFormatter={shortDay} {...axis} />
                      <YAxis allowDecimals={false} {...axis} />
                      <Tooltip {...tooltip} />
                      <Legend {...legend} />
                      <Bar dataKey="MEDIUM" name="Medium" stackId="t" fill={c.medium} maxBarSize={48} />
                      <Bar dataKey="HIGH" name="High" stackId="t" fill={c.high} radius={[3, 3, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartFrame>
            </Card>
            )}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <Card title="Recent transactions" className="xl:col-span-2" bodyClassName=""
              actions={<Link to="/transactions" className="text-sm text-accent hover:underline">View all</Link>}>
              {txns.loading ? <TableSkeleton rows={6} cols={5} /> : <TransactionTable rows={t.slice(0, 8)} flags={s.sev} compact />}
            </Card>
            <Card title={canSeeAlerts ? "Recent fraud alerts" : "Risk scores"} bodyClassName=""
              actions={canSeeAlerts ? <Link to="/alerts" className="text-sm text-accent hover:underline">View all</Link> : undefined}>
              {!canSeeAlerts ? (
                <div className="space-y-3 p-5 text-sm text-muted">
                  <Unavailable title="Alert-based views are analyst-only">{ALERT_ONLY}</Unavailable>
                  <p>Open any transaction to see its own risk score, the factors behind it and the recommended action.</p>
                </div>
              ) : alerts.loading ? <TableSkeleton rows={5} cols={2} />
                : (a ?? []).length === 0 ? <EmptyState title="No alerts" body="Medium and high scores create alerts automatically." />
                : (
                  <ul className="divide-y divide-line">
                    {(a ?? []).slice(0, 6).map((x) => (
                      <li key={x.id}>
                        <Link to={`/alerts?focus=${encodeURIComponent(x.id)}`} className="block px-5 py-3 hover:bg-raised/60">
                          <div className="flex items-center justify-between gap-2">
                            <SeverityBadge severity={x.severity} />
                            <span className="text-xs text-faint">{fmtRelative(x.created_at)}</span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-[13px] text-muted">{x.reason_summary}</p>
                          <div className="mt-1.5 flex items-center justify-between"><span className="id">{x.transaction_id}</span><AlertStatus status={x.status} /></div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
