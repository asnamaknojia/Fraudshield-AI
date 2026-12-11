import { alertService } from "../services/alertService";
import { transactionService } from "../services/transactionService";
import { useCallback, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useAsync } from "./useAsync";

export const ANALYTICS_WINDOW = Math.max(10, Number(import.meta.env.VITE_ANALYTICS_WINDOW) || 500);

/**
 * Loads the most recent N transactions (scoped by the backend to the caller for customers)
 * and only alerts the current user is authorized to see. The backend has no aggregate
 * endpoint, so all statistics are computed client-side over this window.
 */
export function useMonitoringData() {
  const { isAnalyst } = useAuth();
  const txns = useAsync((s) => transactionService.list(ANALYTICS_WINDOW, s), []);
  const alerts = useAsync((s) => isAnalyst
    ? alertService.list(ANALYTICS_WINDOW, s)
    : alertService.mine(ANALYTICS_WINDOW, s), []);

  // Refresh live account activity and analyst alerts every five seconds.
  // Pause background requests while the browser tab is hidden.
  const reload = useCallback(() => {
    txns.reload();
    alerts.reload();
  }, [txns.reload, alerts.reload]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reload]);

  return {
    txns,
    alerts,
    canSeeAlerts: isAnalyst,
    loading: txns.loading || alerts.loading,
    reload,
  };
}
