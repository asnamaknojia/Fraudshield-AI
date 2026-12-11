import { z } from "zod";
import { api, parse } from "./apiClient";
import {
  RiskAssessmentRecordSchema, RiskAssessmentSchema, TransactionSchema, type TransactionCreate,
} from "../types/api";

export const transactionService = {
  async list(limit: number, signal?: AbortSignal) {
    const { data } = await api.get("/api/transactions", { params: { limit }, signal });
    return parse(z.array(TransactionSchema), data, "transactions");
  },
  async get(id: string, signal?: AbortSignal) {
    const { data } = await api.get(`/api/transactions/${encodeURIComponent(id)}`, { signal });
    return parse(TransactionSchema, data, "transaction");
  },
  async assessments(id: string, signal?: AbortSignal) {
    const { data } = await api.get(`/api/transactions/${encodeURIComponent(id)}/assessments`, { signal });
    return parse(z.array(RiskAssessmentRecordSchema), data, "risk assessments");
  },
  async analyze(payload: TransactionCreate) {
    const { data } = await api.post("/api/transactions/analyze", payload);
    return parse(RiskAssessmentSchema, data, "risk assessment");
  },
};
