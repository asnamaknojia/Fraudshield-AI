import type { ReactNode } from "react";
import { Logo } from "../../components/layout/Logo";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo />
        <div className="max-w-md">
          <p className="text-3xl font-semibold leading-tight tracking-tight">Every transaction scored, every flag explained.</p>
          <p className="mt-4 text-muted">
            FraudShield combines a transparent rule engine with an experimental XGBoost model so analysts can see why a payment was flagged, not just that it was.
          </p>
          <svg viewBox="0 0 400 90" className="mt-10 w-full" aria-hidden>
            <rect x="0" y="40" width="120" height="8" rx="4" fill="rgb(var(--low) / .25)" />
            <rect x="120" y="40" width="160" height="8" rx="4" fill="rgb(var(--medium) / .25)" />
            <rect x="280" y="40" width="120" height="8" rx="4" fill="rgb(var(--high) / .25)" />
            <rect x="0" y="40" width="300" height="8" rx="4" fill="rgb(var(--accent) / .55)" />
            <line x1="200" x2="200" y1="30" y2="58" stroke="rgb(var(--ink))" strokeWidth="2" />
            <circle cx="300" cy="44" r="7" fill="rgb(var(--accent))" stroke="rgb(var(--surface))" strokeWidth="3" />
            <text x="200" y="22" textAnchor="middle" fontSize="11" fill="rgb(var(--faint))">threshold</text>
            <text x="300" y="80" textAnchor="middle" fontSize="11" fill="rgb(var(--muted))">score 75</text>
          </svg>
        </div>
        <p className="text-xs text-faint">Research prototype. Not a replacement for OTP, 3-D Secure or production fraud controls.</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-sm text-muted">{footer}</div>
        </div>
      </main>
    </div>
  );
}
