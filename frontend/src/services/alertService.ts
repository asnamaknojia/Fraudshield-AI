import { z } from "zod";
import { api, parse } from "./apiClient";
import { AlertSchema } from "../types/api";

export const alertService = {
  async list(limit: number, signal?: AbortSignal) {
    const { data } = await api.get("/api/alerts", { params: { limit }, signal });
    return parse(z.array(AlertSchema), data, "alerts");
  },
  async mine(limit: number, signal?: AbortSignal) {
    const { data } = await api.get("/api/alerts/mine", { params: { limit }, signal });
    return parse(z.array(AlertSchema), data, "your alerts");
  },
};
