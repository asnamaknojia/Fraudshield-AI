import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "../../components/common/Button";
import { Field, Input } from "../../components/common/Field";
import { useAuth } from "../../context/AuthContext";
import { toApiError } from "../../services/apiClient";
import { AuthShell } from "./AuthShell";
import { PasswordInput } from "./PasswordInput";

const schema = z.object({
  email: z.string().min(1, "Enter your email").email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type Form = z.infer<typeof schema>;

export function LoginPage() {
  const { login, sessionMessage } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const [error, setError] = useState<string | null>(null);
  const registered = (loc.state as { registered?: string } | null)?.registered;
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema), defaultValues: { email: registered ?? "", password: "" },
  });

  const onSubmit = async (v: Form) => {
    setError(null);
    try {
      await login(v.email, v.password);
      const from = (loc.state as { from?: string } | null)?.from;
      navigate(from && from !== "/login" ? from : "/", { replace: true });
    } catch (e) {
      const err = toApiError(e);
      setError(err.status === 401 ? "That email and password don't match an account." : err.message);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Use your FraudShield account to open the monitoring console."
      footer={<>New here? <Link to="/register" className="text-accent hover:underline">Create a customer account</Link></>}>
      {(error || sessionMessage || registered) && (
        <div role="alert" className={`mb-5 flex gap-2 rounded-md border px-3 py-2.5 text-sm ${error || sessionMessage ? "border-high/40 bg-high/10 text-ink" : "border-low/40 bg-low/10"}`}>
          {(error || sessionMessage) && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-high" />}
          <span>{error ?? sessionMessage ?? "Account created. Sign in to continue."}</span>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="current-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>{isSubmitting ? "Signing in" : "Sign in"}</Button>
      </form>
      {import.meta.env.DEV && (
        <p className="mt-5 rounded-md bg-raised px-3 py-2 text-xs text-muted">
          Local demo accounts from <code className="font-mono">init_db</code>: analyst@fraudshield.demo or customer@fraudshield.demo.
        </p>
      )}
    </AuthShell>
  );
}
