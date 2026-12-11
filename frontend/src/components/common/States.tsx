import { AlertTriangle, Info, Inbox, RefreshCw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import type { ApiError } from "../../services/apiClient";
import { Button } from "./Button";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-raised ${className}`} aria-hidden />;
}

export function TableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 p-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4">
          {Array.from({ length: cols }).map((_, c) => <Skeleton key={c} className="h-4 flex-1" />)}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-raised p-3 text-faint">{icon ?? <Inbox className="h-5 w-5" />}</div>
      <p className="font-medium">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact }: { error: ApiError; onRetry?: () => void; compact?: boolean }) {
  const Icon = error.kind === "network" ? WifiOff : AlertTriangle;
  return (
    <div role="alert" className={`flex ${compact ? "items-start gap-3 p-4" : "flex-col items-center px-6 py-10 text-center"}`}>
      <Icon className={`h-5 w-5 shrink-0 text-high ${compact ? "mt-0.5" : "mb-3"}`} aria-hidden />
      <div className={compact ? "flex-1" : ""}>
        <p className="font-medium">
          {error.status === 403 ? "You don't have access to this data" : error.kind === "network" ? "Backend unreachable" : "Couldn't load this data"}
        </p>
        <p className="mt-1 text-sm text-muted">{error.message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" className={compact ? "" : "mt-4"} onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </Button>
      )}
    </div>
  );
}

/** Used wherever the backend does not expose the data a metric would need. */
export function Unavailable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-md border border-dashed border-line p-4 text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
      <div>
        <p className="font-medium text-muted">{title}</p>
        <p className="mt-1 text-faint">{children}</p>
      </div>
    </div>
  );
}
