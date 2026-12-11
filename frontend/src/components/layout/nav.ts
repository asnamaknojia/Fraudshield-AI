import { Activity, BarChart3, BellRing, BrainCircuit, LayoutDashboard, Settings, Users, type LucideIcon } from "lucide-react";
import type { Role } from "../../types/api";

export interface NavItem { to: string; label: string; icon: LucideIcon; roles: Role[] }

const ALL: Role[] = ["customer", "analyst", "admin"];
const STAFF: Role[] = ["analyst", "admin"];

/** Roles mirror backend guards: /api/alerts uses require_analyst; customers only see their own data elsewhere. */
export const NAV: NavItem[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, roles: ALL },
  { to: "/transactions", label: "Transactions", icon: Activity, roles: ALL },
  { to: "/alerts", label: "Fraud alerts", icon: BellRing, roles: STAFF },
  { to: "/ai-detection", label: "AI detection", icon: BrainCircuit, roles: ALL },
  { to: "/analytics", label: "Analytics", icon: BarChart3, roles: ALL },
  { to: "/users", label: "Users", icon: Users, roles: STAFF },
  { to: "/settings", label: "Settings", icon: Settings, roles: ALL },
];
