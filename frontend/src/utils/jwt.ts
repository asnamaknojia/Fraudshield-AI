import type { Role } from "../types/api";

export interface SessionClaims { sub: string; role: Role; exp: number }

/** Reads (does not verify) the claims the backend encodes: sub, role, exp. Verification is the server's job. */
export function readClaims(token: string): SessionClaims | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    if (typeof json.sub !== "string" || typeof json.exp !== "number") return null;
    if (!["customer", "analyst", "admin"].includes(json.role)) return null;
    return { sub: json.sub, role: json.role, exp: json.exp };
  } catch {
    return null;
  }
}
export const isExpired = (c: SessionClaims) => c.exp * 1000 <= Date.now();
