import { Compass, ShieldOff } from "lucide-react";
import { Link } from "react-router-dom";

function ErrorScreen({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <div className="mb-4 rounded-full bg-raised p-4 text-faint">{icon}</div>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted">{body}</p>
      <Link to="/" className="mt-6 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg hover:bg-accent/90">Go to overview</Link>
    </div>
  );
}

export function ForbiddenPage() {
  return <ErrorScreen icon={<ShieldOff className="h-6 w-6" />} title="This area needs an analyst or admin role"
    body="Your account can see its own transactions and use AI detection. Fraud alerts and user lookup are restricted by the backend to analyst and admin accounts." />;
}

export function NotFoundPage() {
  return <ErrorScreen icon={<Compass className="h-6 w-6" />} title="Page not found" body="That address doesn't match any page in FraudShield." />;
}
