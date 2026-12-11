import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { LevelBadge, Tag } from "../../components/common/Badges";
import { Card } from "../../components/common/Card";
import { RiskRail, RULE_BANDS } from "../../components/common/RiskRail";
import { EmptyState, ErrorState, Skeleton } from "../../components/common/States";
import { useAuth } from "../../context/AuthContext";
import { useAsync } from "../../hooks/useAsync";
import { transactionService } from "../../services/transactionService";
import { fmtAmount, fmtDateTime, humanize } from "../../utils/format";
import { levelForScore, normalizeLevel } from "../../utils/risk";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-4 py-2.5 text-sm"><dt className="text-muted">{k}</dt><dd className="text-right">{children}</dd></div>;
}

export function TransactionDetailPage() {
  const { id = "" } = useParams();
  const { isAnalyst } = useAuth();
  const txn = useAsync((s) => transactionService.get(id, s), [id]);
  const hist = useAsync((s) => transactionService.assessments(id, s), [id]);
  const latest = hist.data?.[0];

  const back = <Link to="/transactions" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Transactions</Link>;

  if (txn.error) {
    return <>{back}<div className="card">{txn.error.status === 404
      ? <EmptyState title="Transaction not found" body={<>No transaction with ID <span className="font-mono">{id}</span> exists, or it isn't visible to your account.</>} />
      : <ErrorState error={txn.error} onRetry={txn.reload} />}</div></>;
  }

  const t = txn.data;
  const level = latest ? normalizeLevel(latest.risk_category) ?? levelForScore(latest.final_risk_score) : null;

  return (
    <>
      {back}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-mono text-xl font-medium">{id}</h1>
          <p className="mt-1 text-sm text-muted">{t ? `${humanize(t.transaction_type)} on ${fmtDateTime(t.timestamp)}` : <Skeleton className="h-4 w-48" />}</p>
        </div>
        {t && <p className="text-3xl font-semibold tabular-nums">{fmtAmount(t.amount)}</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card title="Transaction">
          {!t ? <div className="space-y-3">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-5" />)}</div> : (
            <dl className="divide-y divide-line">
              <Row k="Customer">{isAnalyst ? <Link to={`/users?id=${encodeURIComponent(t.user_id)}`} className="font-mono text-[13px] text-accent hover:underline">{t.user_id}</Link> : <span className="id">{t.user_id}</span>}</Row>
              <Row k="Type">{humanize(t.transaction_type)}</Row>
              <Row k="Location">{t.location ?? <span className="text-faint">Not provided</span>}</Row>
              <Row k="Device">{t.is_new_device ? <Tag tone="accent">New to this customer</Tag> : <span className="text-muted">Known or not provided</span>}</Row>
              <Row k="Beneficiary">{t.is_new_beneficiary ? <Tag tone="accent">New to this customer</Tag> : <span className="text-muted">Known or not provided</span>}</Row>
              <Row k="Velocity (prior 24h)">{t.transaction_velocity}</Row>
              <Row k="Ground-truth label">{t.is_fraud === null ? <span className="text-faint">Unlabelled</span> : t.is_fraud ? "Fraud" : "Legitimate"}</Row>
            </dl>
          )}
          <p className="mt-3 text-xs text-faint">Device type and fingerprint aren't included in the transaction API response; only the new-device flag is.</p>
        </Card>

        <Card title="Risk assessment" description="Experimental XGBoost model + transparent risk rules" actions={level ? <LevelBadge level={level} /> : undefined}>
          {hist.loading ? <div className="space-y-3"><Skeleton className="h-10 w-32" /><Skeleton className="h-3" /><Skeleton className="h-24" /></div>
            : hist.error ? <ErrorState compact error={hist.error} onRetry={hist.reload} />
            : !latest ? <EmptyState title="Not scored" body="No risk assessment is stored for this transaction." />
            : (
              <div className="space-y-6">
                <div>
                  <p className="text-4xl font-semibold">{latest.final_risk_score.toFixed(0)}<span className="text-lg text-faint"> / 100</span></p>
                  <div className="mt-4"><RiskRail value={latest.final_risk_score / 100} bands={RULE_BANDS} label="Combined risk score" /></div>
                </div>
                <div className="rounded-md border-l-2 border-accent bg-raised px-4 py-3 text-sm"><p className="text-xs text-muted">Recommended action</p><p className="mt-0.5 font-medium">{latest.recommended_action}</p></div>
                <div>
                  <h3 className="mb-2 text-sm font-medium">Why it scored this way</h3>
                  <ul className="space-y-2">
                    {latest.contributing_factors.map((f) => (
                      <li key={f.label} className="flex items-center gap-3 text-sm">
                        <span className="flex-1 text-muted">{f.label}</span>
                        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-raised" aria-hidden><span className="block h-full bg-medium" style={{ width: `${Math.min(100, Math.abs(f.points) / 30 * 100)}%` }} /></span>
                        <span className="w-10 text-right tabular-nums">{f.points > 0 ? "+" : ""}{f.points}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-medium">Component scores</h3>
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(latest.component_scores).map(([k, v]) => (
                      <div key={k} className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">{humanize(k)}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
                    ))}
                  </dl>
                  <p className="mt-2 text-xs text-faint">The XGBoost model is experimental and trained on synthetic data. Scam-language and network signals are not yet integrated.</p>
                </div>
                {hist.data!.length > 1 && <p className="text-xs text-faint">{hist.data!.length} assessments on record; showing the latest ({fmtDateTime(latest.created_at)}).</p>}
              </div>
            )}
        </Card>
      </div>
    </>
  );
}
