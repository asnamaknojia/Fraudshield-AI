import { api, parse } from "./apiClient";
import { HealthSchema } from "../types/api";

export const healthService = {
  async check(signal?: AbortSignal) {
    const started = performance.now();
    const { data } = await api.get("/api/health", { signal, timeout: 5000 });
    return { ...parse(HealthSchema, data, "health"), latencyMs: Math.round(performance.now() - started) };
  },
};
