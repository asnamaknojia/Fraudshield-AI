import { Bell, ChevronRight, Menu, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useAsync } from "../../hooks/useAsync";
import { alertService } from "../../services/alertService";
import { fmtRelative, humanize, initials } from "../../utils/format";
import { SeverityBadge } from "../common/Badges";
import { NAV } from "./nav";

function useOutside<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open, close]);
  return ref;
}

function crumbs(pathname: string) {
  const seg = pathname.split("/").filter(Boolean);
  const root = NAV.find((n) => n.to === `/${seg[0] ?? ""}`) ?? NAV[0]!;
  const list = [{ label: root.label, to: root.to }];
  if (seg[1]) list.push({ label: decodeURIComponent(seg[1]), to: pathname });
  return list;
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false));
  const { data, loading } = useAsync((s) => alertService.list(20, s), []);
  const openAlerts = (data ?? []).filter((a) => a.status.toUpperCase() === "OPEN");
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-md p-2 text-muted hover:bg-raised hover:text-ink"
        aria-label={`Alerts, ${openAlerts.length} open`} aria-expanded={open}>
        <Bell className="h-[18px] w-[18px]" />
        {openAlerts.length > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-high ring-2 ring-surface" />}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-line bg-surface shadow-2xl">
          <div className="border-b border-line px-4 py-2.5 text-sm font-medium">Open alerts</div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? <p className="p-4 text-sm text-muted">Loading…</p>
              : openAlerts.length === 0 ? <p className="p-4 text-sm text-muted">No open alerts among the 20 most recent.</p>
              : openAlerts.slice(0, 6).map((a) => (
                <Link key={a.id} to={`/alerts?focus=${encodeURIComponent(a.id)}`} onClick={() => setOpen(false)}
                  className="block border-b border-line px-4 py-3 last:border-0 hover:bg-raised">
                  <div className="flex items-center justify-between gap-2"><SeverityBadge severity={a.severity} /><span className="text-xs text-faint">{fmtRelative(a.created_at)}</span></div>
                  <p className="mt-1.5 line-clamp-2 text-[13px] text-muted">{a.reason_summary}</p>
                </Link>
              ))}
          </div>
          <Link to="/alerts" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm text-accent hover:bg-raised">View all alerts</Link>
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const { profile, role } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu"
        className="grid h-9 w-9 place-items-center rounded-full bg-raised text-xs font-semibold text-accent ring-1 ring-line hover:ring-accent/60">
        {initials(profile?.full_name ?? "")}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 rounded-lg border border-line bg-surface py-1 shadow-2xl" role="menu">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{profile?.full_name ?? "Signed in"}</p>
            <p className="truncate text-xs text-faint">{profile?.email}</p>
            {role && <p className="mt-1 text-xs text-accent">{humanize(role)}</p>}
          </div>
          <Link role="menuitem" to="/settings" onClick={() => setOpen(false)} className="block px-4 py-2 text-sm text-muted hover:bg-raised hover:text-ink">Profile and settings</Link>
        </div>
      )}
    </div>
  );
}

export function Topbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAnalyst } = useAuth();
  const [q, setQ] = useState("");
  const list = crumbs(pathname);
  const title = list[list.length - 1]!.label;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const id = q.trim();
    if (!id) return;
    navigate(`/transactions/${encodeURIComponent(id)}`);
    setQ("");
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur md:px-6">
      <button className="rounded-md p-2 text-muted hover:bg-raised lg:hidden" onClick={onOpenMobile} aria-label="Open navigation">
        <Menu className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="hidden text-xs text-faint sm:block">
          <ol className="flex items-center gap-1">
            <li>FraudShield</li>
            {list.map((c, i) => (
              <li key={c.to + i} className="flex items-center gap-1">
                <ChevronRight className="h-3 w-3" aria-hidden />
                {i === list.length - 1 ? <span aria-current="page" className="max-w-[16rem] truncate text-muted">{c.label}</span> : <Link to={c.to} className="hover:text-ink">{c.label}</Link>}
              </li>
            ))}
          </ol>
        </nav>
        <p className="truncate text-[15px] font-semibold sm:hidden">{title}</p>
        <p className="hidden truncate text-[15px] font-semibold sm:block">{list.length > 1 ? "Transaction details" : title}</p>
      </div>
      <form onSubmit={submit} role="search" className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
        <label htmlFor="global-search" className="sr-only">Open a transaction by ID</label>
        <input id="global-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Open transaction by ID (txn_…)" className="input w-72 pl-9" />
      </form>
      {isAnalyst && <Notifications />}
      <AccountMenu />
    </header>
  );
}
