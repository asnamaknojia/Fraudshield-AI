export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7L16 2z" fill="rgb(var(--raised))" stroke="rgb(var(--accent))" strokeWidth="1.8" />
        <path d="M9.5 17h4l2-5 3 9 2-4h2" fill="none" stroke="rgb(var(--teal))" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight">FraudShield</span>
          <span className="block text-[11px] text-faint">Risk monitoring</span>
        </span>
      )}
    </span>
  );
}
