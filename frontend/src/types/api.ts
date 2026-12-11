/**
 * Runtime schemas mirroring the FastAPI Pydantic models in backend/app/schemas
 * and backend/app/api. Every response is parsed through these so a contract
 * drift surfaces as a clear error instead of silently broken UI.
 */
import { z } from "zod";

export const RoleSchema = z.enum(["customer", "analyst", "admin"]);
export type Role = z.infer<typeof RoleSchema>;

export const DemoSummarySchema = z.object({
  dataset_label: z.literal("SYNTHETIC_DEMO"),
  total_transactions: z.number(),
  fraud_cases: z.number(),
  legitimate_transactions: z.number(),
  fraud_rate_percent: z.number(),
  average_transaction_amount: z.number(),
  transaction_types: z.record(z.number()),
});
export type DemoSummary = z.infer<typeof DemoSummarySchema>;

export const DemoTransactionSchema = z.object({
  id: z.string(),
  amount: z.number(),
  transaction_type: z.string(),
  merchant_name: z.string().nullable(),
  location: z.string().nullable(),
  timestamp: z.string(),
  is_new_device: z.boolean(),
  is_new_beneficiary: z.boolean(),
  transaction_velocity: z.number(),
  is_fraud: z.boolean(),
  dataset_label: z.literal("SYNTHETIC_DEMO"),
});
export type DemoTransaction = z.infer<typeof DemoTransactionSchema>;

// POST /api/auth/login -> Token
export const TokenSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string(),
});
// POST /api/auth/register -> UserOut
export const UserOutSchema = z.object({
  id: z.string(),
  email: z.string(),
  full_name: z.string(),
  role: z.string(),
});
export type UserOut = z.infer<typeof UserOutSchema>;

// GET /api/users/{id}/profile -> UserProfileOut (note: no role field)
export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  full_name: z.string(),
  avg_transaction_amount: z.number(),
  avg_transaction_velocity: z.number(),
  common_transaction_hour: z.number().nullable(),
  profile_updated_at: z.string().nullable(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

// GET /api/transactions, /api/transactions/{id} -> TransactionOut
export const TransactionSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  amount: z.number(),
  transaction_type: z.string(),
  location: z.string().nullable(),
  timestamp: z.string(),
  is_new_device: z.boolean(),
  is_new_beneficiary: z.boolean(),
  transaction_velocity: z.number(),
  is_fraud: z.boolean().nullable(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const RiskFactorSchema = z.object({ label: z.string(), points: z.number() });
export type RiskFactor = z.infer<typeof RiskFactorSchema>;

// POST /api/transactions/analyze -> RiskAssessmentOut
export const RiskAssessmentSchema = z.object({
  transaction_id: z.string(),
  final_risk_score: z.number(),
  risk_category: z.string(),
  recommended_action: z.string(),
  contributing_factors: z.array(RiskFactorSchema),
  component_scores: z.record(z.number()),
});
export type RiskAssessment = z.infer<typeof RiskAssessmentSchema>;

// GET /api/transactions/{id}/assessments -> RiskAssessmentRecord[]
export const RiskAssessmentRecordSchema = RiskAssessmentSchema.extend({
  id: z.string(),
  created_at: z.string().nullable(),
});
export type RiskAssessmentRecord = z.infer<typeof RiskAssessmentRecordSchema>;

export interface TransactionCreate {
  user_id: string;
  amount: number;
  transaction_type: string;
  merchant_name?: string;
  beneficiary_account_masked?: string;
  device_fingerprint?: string;
  location?: string;
}

// GET /api/alerts -> FraudAlertOut[]
export const AlertSchema = z.object({
  id: z.string(),
  transaction_id: z.string(),
  risk_assessment_id: z.string().optional(),
  severity: z.string(),
  reason_summary: z.string(),
  status: z.string(),
  created_at: z.string(),
});
export type Alert = z.infer<typeof AlertSchema>;

// POST /api/ml/predict
export interface PredictionInput {
  amount: number;
  transaction_type: string;
  device_type: string;
  location: string;
  hour: number;
  day_of_week: number;
  is_weekend: 0 | 1;
  is_new_device: 0 | 1;
  is_new_beneficiary: 0 | 1;
  transaction_velocity: number;
  user_avg_amount: number;
  user_avg_velocity: number;
  location_mismatch: 0 | 1;
}
export const PredictionSchema = z.object({
  fraud_probability: z.number(),
  predicted_is_fraud: z.number(),
  threshold: z.number(),
  model_version: z.string(),
  disclaimer: z.string(),
});
export type Prediction = z.infer<typeof PredictionSchema>;

// GET /api/ml/metrics (contents of models/phase2_metrics.json)
const ClassReport = z.object({ precision: z.number(), recall: z.number(), "f1-score": z.number(), support: z.number() });
export const ModelMetricsSchema = z.object({
  model: z.string(),
  model_version: z.string(),
  rows: z.number(),
  train_rows: z.number(),
  test_rows: z.number(),
  fraud_rate: z.number(),
  threshold: z.number(),
  precision: z.number(),
  recall: z.number(),
  f1: z.number(),
  roc_auc: z.number(),
  pr_auc: z.number(),
  confusion_matrix: z.array(z.array(z.number())),
  classification_report: z.record(z.union([ClassReport, z.number()])).optional(),
  features: z.array(z.string()),
  data_note: z.string().optional(),
});
export type ModelMetrics = z.infer<typeof ModelMetricsSchema>;

export const HealthSchema = z.object({ status: z.string(), env: z.string() });
export type Health = z.infer<typeof HealthSchema>;

/** Categorical values the Phase 2 model was trained on (backend/app/ml/synthetic_data.py). */
export const MODEL_VOCAB = {
  transaction_type: ["purchase", "transfer", "withdrawal", "bill_payment"],
  device_type: ["mobile", "desktop", "tablet"],
  location: ["home", "work", "other", "unknown"],
} as const;
