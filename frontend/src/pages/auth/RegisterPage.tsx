import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "../../components/common/Button";
import { Field, Input } from "../../components/common/Field";
import { authService } from "../../services/authService";
import { toApiError } from "../../services/apiClient";
import { AuthShell } from "./AuthShell";
import { PasswordInput } from "./PasswordInput";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name"),
  email: z.string().min(1, "Enter your email").email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });
type Form = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Form) => {
    setError(null);
    try {
      await authService.register(v.full_name.trim(), v.email, v.password);
      navigate("/login", { replace: true, state: { registered: v.email } });
    } catch (e) {
      setError(toApiError(e).message);
    }
  };

  return (
    <AuthShell title="Create an account" subtitle="Customer accounts can submit and review their own transactions."
      footer={<>Already have an account? <Link to="/login" className="text-accent hover:underline">Sign in</Link></>}>
      {error && (
        <div role="alert" className="mb-5 flex gap-2 rounded-md border border-high/40 bg-high/10 px-3 py-2.5 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-high" /><span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field id="full_name" label="Full name" error={errors.full_name?.message}>
          <Input id="full_name" autoComplete="name" invalid={!!errors.full_name} {...register("full_name")} />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message} hint="At least 8 characters.">
          <PasswordInput id="password" autoComplete="new-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <Field id="confirm" label="Confirm password" error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
