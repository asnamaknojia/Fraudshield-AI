import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { GuestOnly, RequireAuth, RequireRole } from "./components/layout/Guards";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AIDetectionPage } from "./pages/ai-detection/AIDetectionPage";
import { AlertsPage } from "./pages/alerts/AlertsPage";
import { AnalyticsPage } from "./pages/analytics/AnalyticsPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { OverviewPage } from "./pages/dashboard/OverviewPage";
import { NotFoundPage } from "./pages/errors/ErrorPages";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { TransactionDetailPage } from "./pages/transactions/TransactionDetailPage";
import { TransactionsPage } from "./pages/transactions/TransactionsPage";
import { UsersPage } from "./pages/users/UsersPage";

const STAFF = ["analyst", "admin"] as const;

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
            <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
              <Route index element={<OverviewPage />} />
              <Route path="transactions" element={<TransactionsPage />} />
              <Route path="transactions/:id" element={<TransactionDetailPage />} />
              <Route path="alerts" element={<RequireRole roles={[...STAFF]}><AlertsPage /></RequireRole>} />
              <Route path="ai-detection" element={<AIDetectionPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="users" element={<RequireRole roles={[...STAFF]}><UsersPage /></RequireRole>} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="overview" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
