import { CheckCircle2, Moon, RefreshCw, Sun, XCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/common/Button";
import { Card, PageHeader } from "../../components/common/Card";
import { ConfirmDialog } from "../../components/common/Modal";
import { Skeleton } from "../../components/common/States";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useAsync } from "../../hooks/useAsync";
import { API_BASE_URL, api } from "../../services/apiClient";
import { healthService } from "../../services/healthService";
import { fmtAmount, humanize } from "../../utils/format";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-between gap-2 py-2.5 text-sm"><dt className="text-muted">{k}</dt><dd className="text-right">{children}</dd></div>;
}

export function SettingsPage() {
  const { profile, role, claims, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const health = useAsync((s) => healthService.check(s), []);
  const openapi = useAsync(async (s) => (await api.get("/openapi.json", { signal: s })).data as { info?: { title?: string; version?: string } }, []);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profile" description="From your user profile. Editing isn't supported by the API yet.">
          {!profile ? <Skeleton className="h-28" /> : (
            <dl className="divide-y divide-line">
              <Row k="Full name">{profile.full_name}</Row>
              <Row k="Email">{profile.email}</Row>
              <Row k="Role">{role ? humanize(role) : "—"}</Row>
              <Row k="User ID"><span className="id">{profile.id}</span></Row>
              {role === "customer" && <Row k="Average transaction">{fmtAmount(profile.avg_transaction_amount)}</Row>}
            </dl>
          )}
        </Card>

        <Card title="Account and session">
          <dl className="divide-y divide-line">
            <Row k="Session expires">{claims ? new Date(claims.exp * 1000).toLocaleString() : "—"}</Row>
            <Row k="Session storage">This browser tab only</Row>
            <Row k="Password change">Not available in the API yet</Row>
          </dl>
          <Button variant="secondary" className="mt-4" onClick={() => setConfirm(true)}>Sign out</Button>
        </Card>

        <Card title="Appearance" description="Saved in this browser.">
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
            {(["dark", "light"] as const).map((t) => (
              <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}
                className={`flex items-center gap-3 rounded-md border px-4 py-3 text-sm transition-colors ${theme === t ? "border-accent bg-accent/10" : "border-line hover:border-accent/40"}`}>
                {t === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}{humanize(t)}
              </button>
            ))}
          </div>
        </Card>

        <Card title="Backend connection" actions={<Button variant="ghost" size="sm" onClick={() => { health.reload(); openapi.reload(); }}><RefreshCw className="h-3.5 w-3.5" /> Check again</Button>}>
          <dl className="divide-y divide-line">
            <Row k="API base URL"><span className="font-mono text-[13px]">{API_BASE_URL}</span></Row>
            <Row k="Status">
              {health.loading ? <Skeleton className="h-4 w-24" />
                : health.error ? <span className="inline-flex items-center gap-1.5 text-high"><XCircle className="h-4 w-4" />Unreachable</span>
                : <span className="inline-flex items-center gap-1.5 text-low"><CheckCircle2 className="h-4 w-4" />{humanize(health.data!.status)} · {health.data!.latencyMs} ms</span>}
            </Row>
            <Row k="Environment">{health.data?.env ?? "—"}</Row>
            <Row k="API version">{openapi.data?.info?.version ?? "—"}</Row>
          </dl>
          {health.error && <p className="mt-2 text-xs text-high">{health.error.message}</p>}
        </Card>

        <Card title="About" className="lg:col-span-2">
          <dl className="grid gap-x-8 sm:grid-cols-2">
            <Row k="Application">FraudShield AI frontend 0.1.0</Row>
            <Row k="Risk scoring">Experimental XGBoost + transparent risk rules</Row>
            <Row k="ML model">Phase 2 XGBoost baseline, synthetic data</Row>
            <Row k="Intended use">Research and demonstration only</Row>
          </dl>
        </Card>
      </div>
      <ConfirmDialog open={confirm} title="Sign out?" body="You'll need to sign in again to continue." confirmLabel="Sign out"
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); logout(); }} />
    </>
  );
}
