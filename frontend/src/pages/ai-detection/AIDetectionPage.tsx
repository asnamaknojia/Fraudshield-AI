import { zodResolver } from "@hookform/resolvers/zod";
import { BrainCircuit, FlaskConical, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "../../components/common/Button";
import { Card, PageHeader } from "../../components/common/Card";
import { Field, Input, Select, Toggle } from "../../components/common/Field";
import { RiskRail } from "../../components/common/RiskRail";
import { EmptyState } from "../../components/common/States";
import { mlService } from "../../services/mlService";
import { toApiError } from "../../services/apiClient";
import { MODEL_VOCAB, type Prediction, type PredictionInput } from "../../types/api";
import { fmtAmount, fmtPct, fmtProbability, humanize } from "../../utils/format";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const flag = z.boolean();
const schema = z.object({
  amount: z.coerce.number({ invalid_type_error: "Enter an amount" }).positive("Must be greater than 0"),
  transaction_type: z.enum(MODEL_VOCAB.transaction_type),
  device_type: z.enum(MODEL_VOCAB.device_type),
  location: z.enum(MODEL_VOCAB.location),
  hour: z.coerce.number().int("Whole hours only").min(0, "0–23").max(23, "0–23"),
  day_of_week: z.coerce.number().int().min(0).max(6),
  is_weekend: flag, is_new_device: flag, is_new_beneficiary: flag, location_mismatch: flag,
  transaction_velocity: z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Can't be negative"),
  user_avg_amount: z.coerce.number({ invalid_type_error: "Enter a number" }).positive("Must be greater than 0"),
  user_avg_velocity: z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Can't be negative"),
});
type Form = z.infer<typeof schema>;

/** Starting inputs, not data. Defaults match the backend's TransactionFeatures defaults. */
const PRESETS: Record<string, Form> = {
  "Backend defaults": { amount: 100, transaction_type: "purchase", device_type: "mobile", location: "unknown", hour: 12, day_of_week: 0, is_weekend: false, is_new_device: false, is_new_beneficiary: false, location_mismatch: false, transaction_velocity: 0, user_avg_amount: 100, user_avg_velocity: 1 },
  "Routine purchase": { amount: 42.5, transaction_type: "purchase", device_type: "mobile", location: "home", hour: 14, day_of_week: 2, is_weekend: false, is_new_device: false, is_new_beneficiary: false, location_mismatch: false, transaction_velocity: 1, user_avg_amount: 55, user_avg_velocity: 1.3 },
  "Late-night transfer, new device": { amount: 2400, transaction_type: "transfer", device_type: "mobile", location: "other", hour: 2, day_of_week: 5, is_weekend: true, is_new_device: true, is_new_beneficiary: true, location_mismatch: true, transaction_velocity: 6, user_avg_amount: 80, user_avg_velocity: 1.2 },
};

const toPayload = (v: Form): PredictionInput => ({
  ...v,
  is_weekend: v.is_weekend ? 1 : 0, is_new_device: v.is_new_device ? 1 : 0,
  is_new_beneficiary: v.is_new_beneficiary ? 1 : 0, location_mismatch: v.location_mismatch ? 1 : 0,
});

function Result({ r, input }: { r: Prediction; input: Form }) {
  const fraud = r.predicted_is_fraud === 1;
  const ratio = input.amount / Math.max(1, input.user_avg_amount);
  return (
    <div className="space-y-6" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Fraud probability</p>
          <p className="text-5xl font-semibold tracking-tight tabular-nums">{fmtProbability(r.fraud_probability)}</p>
        </div>
        <div className={`rounded-md px-3 py-2 text-sm font-medium ring-1 ring-inset ${fraud ? "bg-high/10 text-high ring-high/30" : "bg-low/10 text-low ring-low/30"}`}>
          {fraud ? "Classified as fraud" : "Classified as legitimate"}
        </div>
      </div>
      <div>
        <RiskRail value={r.fraud_probability} threshold={r.threshold} label="Model fraud probability" />
        <p className="mt-2 text-sm text-muted">
          The model flags a transaction when probability reaches its decision threshold of <span className="text-ink">{fmtPct(r.threshold, 0)}</span> (the vertical line).
          This one is {fraud ? "above" : "below"} it{Math.abs(r.fraud_probability - r.threshold) < 0.1 ? ", but close, so small input changes could flip the result" : ""}.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Model version</dt><dd className="font-mono text-[13px]">{r.model_version}</dd></div>
        <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Amount vs. user average</dt><dd className="tabular-nums">{ratio.toFixed(1)}×</dd></div>
        <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Risk level</dt><dd className="text-faint">Not returned by this endpoint</dd></div>
        <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Recommended action</dt><dd className="text-faint">Not returned by this endpoint</dd></div>
      </dl>
      <div className="flex gap-2 rounded-md border border-medium/30 bg-medium/5 px-3 py-2.5 text-[13px]">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-medium" aria-hidden />
        <p><span className="font-medium">Experimental model prediction.</span> <span className="text-muted">{r.disclaimer} Nothing is saved by this standalone prediction. Use Analyze transaction to store a customer-submitted transaction and generate its combined assessment.</span></p>
      </div>
    </div>
  );
}

export function AIDetectionPage() {
  const [result, setResult] = useState<{ r: Prediction; input: Form } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema), defaultValues: PRESETS["Backend defaults"],
  });
  const day = watch("day_of_week");
  useEffect(() => { setValue("is_weekend", Number(day) >= 5); }, [day, setValue]);
  useEffect(() => () => ctrl.current?.abort(), []);

  const onSubmit = async (v: Form) => {
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    setError(null);
    try {
      const r = await mlService.predict(toPayload(v), ctrl.current.signal);
      setResult({ r, input: v });
    } catch (e) {
      const err = toApiError(e);
      if (err.kind !== "cancelled") setError(err.status === 503 ? `The model isn't loaded on the server: ${err.message}` : err.message);
    }
  };

  const num = (name: keyof Form, label: string, props: Record<string, unknown> = {}, hint?: string) => (
    <Field id={name} label={label} error={errors[name]?.message} hint={hint}>
      <Input id={name} type="number" invalid={!!errors[name]} {...props} {...register(name)} />
    </Field>
  );
  const sel = (name: "transaction_type" | "device_type" | "location", label: string) => (
    <Field id={name} label={label}>
      <Select id={name} {...register(name)}>{MODEL_VOCAB[name].map((o) => <option key={o} value={o}>{humanize(o)}</option>)}</Select>
    </Field>
  );
  const tog = (name: "is_weekend" | "is_new_device" | "is_new_beneficiary" | "location_mismatch", label: string, description: string) => (
    <Controller control={control} name={name} render={({ field }) => (
      <Toggle id={name} label={label} description={description} checked={field.value} onChange={field.onChange} />
    )} />
  );

  return (
    <>
      <PageHeader title="AI detection" description="Score a hypothetical transaction with the Phase 2 XGBoost model. Inputs match the model's feature schema exactly." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card title="Transaction features"
          actions={
            <div className="flex items-center gap-2">
              <label htmlFor="preset" className="sr-only">Load a preset</label>
              <Select id="preset" className="w-auto py-1.5 text-[13px]" value="" onChange={(e) => { const p = PRESETS[e.target.value]; if (p) { reset(p); setResult(null); } }}>
                <option value="">Load inputs…</option>
                {Object.keys(PRESETS).map((k) => <option key={k} value={k}>{k}</option>)}
              </Select>
            </div>
          }>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-sm font-medium">Payment</legend>
              {num("amount", "Amount", { step: "0.01", min: 0, inputMode: "decimal" })}
              {sel("transaction_type", "Transaction type")}
              {sel("device_type", "Device type")}
              {sel("location", "Location")}
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-sm font-medium">Timing</legend>
              {num("hour", "Hour of day (0–23)", { min: 0, max: 23, step: 1 })}
              <Field id="day_of_week" label="Day of week">
                <Select id="day_of_week" {...register("day_of_week")}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select>
              </Field>
              <div className="sm:col-span-2">{tog("is_weekend", "Weekend", "Set automatically from the day; override if needed.")}</div>
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-sm font-medium">Behaviour</legend>
              {num("transaction_velocity", "Transaction velocity", { min: 0, step: 1 }, "Transactions in the past 24 hours.")}
              {num("user_avg_amount", "User average amount", { min: 0, step: "0.01" })}
              {num("user_avg_velocity", "User average velocity", { min: 0, step: "0.1" }, "Typical transactions per day.")}
              <div className="hidden sm:block" />
              {tog("is_new_device", "New device", "First time this user is seen on it.")}
              {tog("is_new_beneficiary", "New beneficiary", "No prior payments to this recipient.")}
              {tog("location_mismatch", "Location mismatch", "Location differs from the user's usual.")}
            </fieldset>
            {error && <p role="alert" className="rounded-md border border-high/40 bg-high/10 px-3 py-2 text-sm">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={isSubmitting}><BrainCircuit className="h-4 w-4" /> Run prediction</Button>
              <Button variant="ghost" onClick={() => { reset(PRESETS["Backend defaults"]); setResult(null); setError(null); }}><RotateCcw className="h-4 w-4" /> Reset</Button>
            </div>
          </form>
        </Card>
        <Card title="Prediction" description={result ? `${humanize(result.input.transaction_type)} of ${fmtAmount(result.input.amount)}` : undefined} className="xl:sticky xl:top-24 xl:self-start">
          {result ? <Result r={result.r} input={result.input} />
            : <EmptyState icon={<BrainCircuit className="h-5 w-5" />} title="No prediction yet" body="Fill in the features and run a prediction. The model's raw response appears here." />}
        </Card>
      </div>
    </>
  );
}
