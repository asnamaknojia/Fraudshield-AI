import { api, parse } from "./apiClient";
import { DemoSummarySchema, DemoTransactionSchema } from "../types/api";
import { z } from "zod";

export const demoService = {
  async summary(signal?: AbortSignal) {
    const { data } = await api.get("/api/demo/summary", { signal });
    return parse(DemoSummarySchema, data, "synthetic demo summary");
  },
  async transactions(limit = 8, signal?: AbortSignal) {
    const { data } = await api.get("/api/demo/transactions", { params: { limit }, signal });
    return parse(z.array(DemoTransactionSchema), data, "synthetic demo transactions");
  },
};
