import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, PageHeader } from "../../components/common/Card";
import { ErrorState, Skeleton, Unavailable } from "../../components/common/States";
import { ChartFrame, shortDay, useAxisProps } from "../../components/charts/ChartParts";
import { useAsync } from "../../hooks/useAsync";
import { ANALYTICS_WINDOW, useMonitoringData } from "../../hooks/useMonitoringData";
import { mlService } from "../../services/mlService";
import type { ModelMetrics } from "../../types/api";
import { fmtAmount, fmtCompact, fmtInt, fmtPct, humanize } from "../../utils/format";
import { levelColor } from "../../utils/risk";
import { alertsByDay, amountBuckets, byHour, byType, riskDistribution } from "../../utils/stats";

function ModelPerformance({ m }: { m: ModelMetrics }) {
  const [[tn, fp], [fn, tp]] = [m.confusion_matrix[0] ?? [0, 0], m.confusion_matrix[1] ?? [0, 0]] as [number[], number[]];
  const tiles = [
    ["Precision", m.precision, "Of transactions flagged, share that were fraud"],
    ["Recall", m.recall, "Of fraud cases, share the model caught"],
    ["F1 score", m.f1, "Balance of precision and recall"],
    ["ROC AUC", m.roc_auc, "Ranking quality across all thresholds"],
    ["PR AUC", m.pr_auc, "Ranking quality on the rare fraud class"],
  ] as const;
  const cell = (v: number | undefined, label: string, good: boolean) => (
    <div className={`rounded-md p-3 ${good ? "bg-low/10" : "bg-high/10"}`}>
      <p className="text-2xl font-semibold tabular-nums">{fmtInt(v ?? 0)}</p><p className="text-xs text-muted">{label}</p>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map(([k, v, d]) => (
          <div key={k} className="rounded-md bg-raised p-3" title={d}>
            <p className="text-xs text-muted">{k}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v.toFixed(3)}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,320px)_1fr]">
        <div>
          <h3 className="mb-2 text-sm font-medium">Confusion matrix <span className="font-normal text-faint">({fmtInt(m.test_rows)} test rows)</span></h3>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-center text-sm">
            <span /><span className="text-xs text-faint">Predicted legit</span><span className="text-xs text-faint">Predicted fraud</span>
            <span className="self-center text-left text-xs text-faint">Actual legit</span>{cell(tn, "True negatives", true)}{cell(fp, "False positives", false)}
            <span className="self-center text-left text-xs text-faint">Actual fraud</span>{cell(fn, "False negatives", false)}{cell(tp, "True positives", true)}
          </div>
        </div>
        <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-muted">Model</dt><dd>{m.model}</dd></div>
          <div><dt className="text-xs text-muted">Version</dt><dd className="font-mono text-[13px]">{m.model_version}</dd></div>
          <div><dt className="text-xs text-muted">Decision threshold</dt><dd>{m.threshold}</dd></div>
          <div><dt className="text-xs text-muted">Training rows</dt><dd>{fmtInt(m.train_rows)}</dd></div>
          <div><dt className="text-xs text-muted">Dataset fraud rate</dt><dd>{fmtPct(m.fraud_rate)}</dd></div>
          <div><dt className="text-xs text-muted">Features</dt><dd>{m.features.length}</dd></div>
          <div className="col-span-full"><dt className="mb-1 text-xs text-muted">Feature set</dt>
            <dd className="flex flex-wrap gap-1.5">{m.features.map((f) => <span key={f} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">{humanize(f)}</span>)}</dd></div>
        </dl>
      </div>
      {m.data_note && <p className="text-xs text-faint">{m.data_note}</p>}
    </div>
  );
}

export function AnalyticsPage() {
  const { txns, alerts, canSeeAlerts } = useMonitoringData();
  const metrics = useAsync((s) => mlService.metrics(s), []);
  const { c, axis, grid, tooltip, legend } = useAxisProps();
  const t = txns.data ?? [];
  const a = alerts.data;
  const busy = txns.loading || (canSeeAlerts && alerts.loading);
  const types = byType(t, a);
  const typeShare = types.map((r) => ({ ...r, rate: r.total ? r.flagged / r.total : 0 }));
  const ALERT_ONLY = "Requires fraud alerts, which the backend restricts to analyst and admin roles.";

  return (
    <>
      <PageHeader title="Analytics" description={`Live figures aggregate the ${fmtInt(ANALYTICS_WINDOW)} most recent records the API returns. Model metrics are offline test-set results.`} />
      {txns.error && <div className="card mb-4"><ErrorState compact error={txns.error} onRetry={txns.reload} /></div>}

      <div className="grid gap-4 lg:grid-cols-2">
        {!canSeeAlerts && (
          <div className="lg:col-span-2">
            <Unavailable title="Fraud trends, flag rates and risk distribution are analyst-only">{ALERT_ONLY} The charts below use your own transactions.</Unavailable>
          </div>
        )}
        {canSeeAlerts && (
        <Card title="Fraud trends" description="Alerts raised per day by severity">
          {alerts.error ? <ErrorState compact error={alerts.error} onRetry={alerts.reload} /> : (
            <ChartFrame loading={alerts.loading} empty={(a ?? []).length === 0} emptyText="No alerts raised yet.">
              <ResponsiveContainer>
                <BarChart data={alertsByDay(a ?? [])} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                  <CartesianGrid {...grid} /><XAxis dataKey="day" tickFormatter={shortDay} {...axis} /><YAxis allowDecimals={false} {...axis} />
                  <Tooltip {...tooltip} /><Legend {...legend} />
                  <Bar dataKey="MEDIUM" name="Medium" stackId="s" fill={c.medium} />
                  <Bar dataKey="HIGH" name="High" stackId="s" fill={c.high} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          )}
        </Card>
        )}

        <Card title="Transaction patterns" description="Activity by hour of day (your local time)">
          <ChartFrame loading={busy} empty={t.length === 0}>
            <ResponsiveContainer>
              <BarChart data={byHour(t, a)} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid {...grid} /><XAxis dataKey="hour" interval={2} {...axis} /><YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} /><Legend {...legend} />
                <Bar dataKey="total" name="All" fill={c.accent} fillOpacity={0.4} radius={[2, 2, 0, 0]} />
                {canSeeAlerts && <Bar dataKey="flagged" name="Flagged" fill={c.high} radius={[2, 2, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </ChartFrame>
        </Card>

        {canSeeAlerts && (

        <Card title="Fraud distribution" description="Flag rate by transaction type">
            <ChartFrame loading={busy} empty={t.length === 0}>
              <ResponsiveContainer>
                <ComposedChart data={typeShare} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                  <CartesianGrid {...grid} /><XAxis dataKey="type" tickFormatter={humanize} {...axis} />
                  <YAxis yAxisId="n" allowDecimals={false} {...axis} />
                  <YAxis yAxisId="r" orientation="right" tickFormatter={(v: number) => fmtPct(v, 0)} domain={[0, 1]} {...axis} />
                  <Tooltip {...tooltip} labelFormatter={humanize} formatter={(v: number, n: string) => (n === "Flag rate" ? fmtPct(v) : fmtInt(v))} />
                  <Legend {...legend} />
                  <Bar yAxisId="n" dataKey="flagged" name="Flagged" fill={c.high} radius={[3, 3, 0, 0]} />
                  <Line yAxisId="r" dataKey="rate" name="Flag rate" stroke={c.accent} strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartFrame>

        </Card>

        )}

        <Card title="Transaction amount analysis" description={t.length ? `Median ${fmtAmount([...t].sort((x, y) => x.amount - y.amount)[Math.floor(t.length / 2)]!.amount)}, total ${fmtCompact(t.reduce((s, x) => s + x.amount, 0))}` : "Distribution of amounts"}>
          <ChartFrame loading={busy} empty={t.length === 0}>
            <ResponsiveContainer>
              <BarChart data={amountBuckets(t)} margin={{ top: 5, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid {...grid} /><XAxis dataKey="label" {...axis} /><YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} />
                <Bar dataKey="count" name="Transactions" fill={c.teal} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartFrame>
        </Card>

        {canSeeAlerts && (
        <Card title="Risk category distribution" description="Highest alert level per transaction" className="lg:col-span-2">
          {busy ? <Skeleton className="h-10" /> : t.length === 0 ? <p className="text-sm text-faint">No data in the loaded window yet.</p> : (() => {
            const dist = riskDistribution(t, a ?? []);
            const total = dist.reduce((s, d) => s + d.count, 0) || 1;
            return (
              <div>
                <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={dist.map((d) => `${d.level} ${d.count}`).join(", ")}>
                  {dist.map((d) => <div key={d.level} style={{ width: `${(d.count / total) * 100}%`, background: levelColor(d.level) }} />)}
                </div>
                <div className="mt-3 flex flex-wrap gap-6 text-sm">
                  {dist.map((d) => (
                    <span key={d.level} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: levelColor(d.level) }} aria-hidden />
                      {humanize(d.level.toLowerCase())}<span className="tabular-nums text-muted">{fmtInt(d.count)} ({fmtPct(d.count / total)})</span>
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-faint">Low includes transactions that raised no alert; the rule engine only creates alerts at medium and above.</p>
              </div>
            );
          })()}
        </Card>
        )}
      </div>

      <Card title="Model performance" className="mt-4"
        description="Phase 2 XGBoost baseline, evaluated once on a held-out synthetic test set (from models/phase2_metrics.json). Not live production performance.">
        {metrics.loading ? <Skeleton className="h-48" />
          : metrics.error ? (metrics.error.status === 404
            ? <Unavailable title="Metrics file not found">Run <code className="font-mono">python -m app.ml.train_model</code> in the backend to generate models/phase2_metrics.json.</Unavailable>
            : <ErrorState compact error={metrics.error} onRetry={metrics.reload} />)
          : metrics.data && <ModelPerformance m={metrics.data} />}
      </Card>
    </>
  );
}
