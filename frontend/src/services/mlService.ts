import { api, parse } from "./apiClient";
import { ModelMetricsSchema, PredictionSchema, type PredictionInput } from "../types/api";

export const mlService = {
  async predict(input: PredictionInput, signal?: AbortSignal) {
    const { data } = await api.post("/api/ml/predict", input, { signal });
    return parse(PredictionSchema, data, "prediction");
  },
  async metrics(signal?: AbortSignal) {
    const { data } = await api.get("/api/ml/metrics", { signal });
    return parse(ModelMetricsSchema, data, "model metrics");
  },
};
