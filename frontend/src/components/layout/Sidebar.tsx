import { ChevronsLeft, ChevronsRight, LogOut, X } from "lucide-react";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { humanize, initials } from "../../utils/format";
import { ConfirmDialog } from "../common/Modal";
import { Logo } from "./Logo";
import { NAV } from "./nav";

export function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }: {
  collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onCloseMobile: () => void;
}) {
  const { role, profile, logout } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const items = NAV.filter((n) => role && n.roles.includes(role));
  const mini = collapsed && !mobileOpen;

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-bg/70 backdrop-blur-sm lg:hidden" onClick={onCloseMobile} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line bg-surface transition-[width,transform] duration-200
          ${mini ? "lg:w-[68px]" : "lg:w-60"} w-64 ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <Logo compact={mini} />
          <button className="rounded p-1 text-muted hover:text-ink lg:hidden" onClick={onCloseMobile} aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onCloseMobile}
              title={mini ? label : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive ? "bg-accent/10 text-ink font-medium" : "text-muted hover:bg-raised hover:text-ink"
                } ${mini ? "justify-center px-0" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-accent" aria-hidden />}
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-accent" : ""}`} aria-hidden />
                  <span className={mini ? "sr-only" : ""}>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <div className={`flex items-center gap-3 rounded-md px-2 py-2 ${mini ? "justify-center" : ""}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-accent">
              {initials(profile?.full_name ?? "")}
            </span>
            {!mini && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{profile?.full_name ?? "Signed in"}</span>
                <span className="block text-xs text-faint">{role ? humanize(role) : ""}</span>
              </span>
            )}
          </div>
          <button
            onClick={() => setConfirm(true)}
            className={`mt-1 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted hover:bg-raised hover:text-ink ${mini ? "justify-center px-0" : ""}`}
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden />
            <span className={mini ? "sr-only" : ""}>Sign out</span>
          </button>
          <button
            onClick={onToggle}
            className="mt-1 hidden w-full items-center justify-center rounded-md py-1.5 text-faint hover:bg-raised hover:text-ink lg:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>
      <ConfirmDialog
        open={confirm}
        title="Sign out?"
        body="You'll need to sign in again to view transactions and alerts."
        confirmLabel="Sign out"
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setConfirm(false); logout(); }}
      />
    </>
  );
}
