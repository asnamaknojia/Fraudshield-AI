import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { LevelBadge } from "../../components/common/Badges";
import { Button } from "../../components/common/Button";
import { Field, Input, Select } from "../../components/common/Field";
import { Modal } from "../../components/common/Modal";
import { RiskRail, RULE_BANDS } from "../../components/common/RiskRail";
import { useAuth } from "../../context/AuthContext";
import { toApiError } from "../../services/apiClient";
import { transactionService } from "../../services/transactionService";
import { MODEL_VOCAB, type RiskAssessment } from "../../types/api";
import { humanize } from "../../utils/format";
import { normalizeLevel } from "../../utils/risk";

const schema = z.object({
  user_id: z.string().trim().min(1, "Enter the customer's user ID"),
  amount: z.coerce.number({ invalid_type_error: "Enter an amount" }).positive("Amount must be greater than 0"),
  transaction_type: z.string().min(1),
  merchant_name: z.string().trim().optional(),
  beneficiary_account_masked: z.string().trim().optional(),
  device_fingerprint: z.string().trim().optional(),
  location: z.string().trim().optional(),
});
type Form = z.infer<typeof schema>;
const blank = (s?: string) => (s && s.length ? s : undefined);

export function AnalyzeTransactionDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { claims, isAnalyst } = useAuth();
  const [result, setResult] = useState<RiskAssessment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { user_id: claims?.sub ?? "", transaction_type: "transfer" },
  });

  const close = () => { setResult(null); setError(null); reset({ user_id: claims?.sub ?? "", transaction_type: "transfer" }); onClose(); };

  const onSubmit = async (v: Form) => {
    setError(null);
    try {
      const r = await transactionService.analyze({
        user_id: isAnalyst ? v.user_id : claims!.sub,
        amount: v.amount,
        transaction_type: v.transaction_type,
        merchant_name: blank(v.merchant_name),
        beneficiary_account_masked: blank(v.beneficiary_account_masked),
        device_fingerprint: blank(v.device_fingerprint),
        location: blank(v.location),
      });
      setResult(r);
      onCreated();
    } catch (e) {
      setError(toApiError(e).message);
    }
  };

  const level = result ? normalizeLevel(result.risk_category) : null;

  return (
    <Modal open={open} onClose={close} title={result ? "Risk assessment" : "Analyze a transaction"} wide
      footer={result ? (
        <>
          <Button variant="ghost" onClick={() => { setResult(null); reset({ user_id: claims?.sub ?? "", transaction_type: "transfer" }); }}>Analyze another</Button>
          <Link to={`/transactions/${encodeURIComponent(result.transaction_id)}`} onClick={close} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg hover:bg-accent/90">Open transaction</Link>
        </>
      ) : (
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button type="submit" form="analyze-form" loading={isSubmitting}>Record and score</Button>
        </>
      )}>
      {result ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="id">{result.transaction_id}</span>
            {level && <LevelBadge level={level} />}
          </div>
          <div>
            <p className="text-sm text-muted">Rule-engine score</p>
            <p className="mb-3 text-3xl font-semibold">{result.final_risk_score.toFixed(0)}<span className="text-base text-faint"> / 100</span></p>
            <RiskRail value={result.final_risk_score / 100} bands={RULE_BANDS} label="Risk score" />
          </div>
          <div className="rounded-md bg-raised px-3 py-2.5 text-sm"><span className="text-muted">Recommended action: </span>{result.recommended_action}</div>
          <ul className="space-y-1.5 text-sm">
            {result.contributing_factors.map((f) => (
              <li key={f.label} className="flex justify-between gap-3"><span className="text-muted">{f.label}</span><span className="tabular-nums">{f.points > 0 ? "+" : ""}{f.points}</span></li>
            ))}
          </ul>
        </div>
      ) : (
        <form id="analyze-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
          <p className="text-sm text-muted sm:col-span-2">
            This records a real customer-submitted transaction, scores it with the experimental XGBoost model plus transparent risk rules, and creates an alert for medium or high risk.
          </p>
          {error && <p role="alert" className="rounded-md border border-high/40 bg-high/10 px-3 py-2 text-sm sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <Field id="user_id" label="Customer user ID" error={errors.user_id?.message} hint={isAnalyst ? "Must be an existing user's ID." : "Customers can only submit their own transactions."}>
              <Input id="user_id" className="font-mono" readOnly={!isAnalyst} invalid={!!errors.user_id} {...register("user_id")} />
            </Field>
          </div>
          <Field id="amount" label="Amount" error={errors.amount?.message}>
            <Input id="amount" type="number" step="0.01" min="0" inputMode="decimal" invalid={!!errors.amount} {...register("amount")} />
          </Field>
          <Field id="transaction_type" label="Transaction type">
            <Select id="transaction_type" {...register("transaction_type")}>
              {MODEL_VOCAB.transaction_type.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
            </Select>
          </Field>
          <Field id="device_fingerprint" label="Device fingerprint" hint="Optional. A fingerprint new to this user counts as a new device.">
            <Input id="device_fingerprint" {...register("device_fingerprint")} />
          </Field>
          <Field id="beneficiary_account_masked" label="Beneficiary (masked)" hint="Optional, e.g. ****1234. Never a real account number.">
            <Input id="beneficiary_account_masked" {...register("beneficiary_account_masked")} />
          </Field>
          <Field id="merchant_name" label="Merchant">
            <Input id="merchant_name" {...register("merchant_name")} />
          </Field>
          <Field id="location" label="Location">
            <Input id="location" {...register("location")} />
          </Field>
        </form>
      )}
    </Modal>
  );
}
