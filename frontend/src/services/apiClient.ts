import axios, { AxiosError, isCancel } from "axios";
import type { ZodType } from "zod";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const TOKEN_KEY = "fs-session";

/** Token lives in sessionStorage: cleared when the browser tab closes. Never logged or rendered. */
export const tokenStore = {
  get: (): string | null => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string) => { try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* storage unavailable */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } },
};

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;
export const setUnauthorizedHandler = (fn: UnauthorizedHandler | null) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError) => {
    const url = error.config?.url ?? "";
    if (error.response?.status === 401 && !url.includes("/api/auth/")) onUnauthorized?.();
    return Promise.reject(error);
  },
);

export class ApiError extends Error {
  constructor(message: string, public status?: number, public kind: "network" | "http" | "validation" | "cancelled" = "http") {
    super(message);
  }
}

/** Turns any thrown value into a user-readable ApiError. Never includes tokens or request bodies. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (isCancel(err)) return new ApiError("Request cancelled", undefined, "cancelled");
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return new ApiError(`Can't reach the backend at ${API_BASE_URL}. Check that the API server is running and CORS allows this origin.`, undefined, "network");
    }
    const status = err.response.status;
    const detail = (err.response.data as { detail?: unknown } | undefined)?.detail;
    let message: string;
    if (typeof detail === "string") message = detail;
    else if (Array.isArray(detail)) {
      message = detail
        .map((d: { loc?: unknown[]; msg?: string }) => `${(d.loc ?? []).slice(1).join(".") || "request"}: ${d.msg ?? "invalid"}`)
        .join("; ");
    } else message = `Request failed with status ${status}`;
    return new ApiError(message, status, "http");
  }
  return new ApiError(err instanceof Error ? err.message : "Unexpected error");
}

/** Validate a response body against its schema. */
export function parse<T>(schema: ZodType<T>, data: unknown, what: string): T {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new ApiError(`Unexpected ${what} response shape from backend: ${r.error.issues[0]?.path.join(".") || "root"} ${r.error.issues[0]?.message ?? ""}`, undefined, "validation");
  }
  return r.data;
}
