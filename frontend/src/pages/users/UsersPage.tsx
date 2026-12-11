import { Search, UserRound } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { Card, PageHeader } from "../../components/common/Card";
import { Input } from "../../components/common/Field";
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from "../../components/common/States";
import { useAsync } from "../../hooks/useAsync";
import { useMonitoringData } from "../../hooks/useMonitoringData";
import { userService } from "../../services/userService";
import { fmtAmount, fmtDateTime, fmtInt, initials } from "../../utils/format";
import { flaggedIds } from "../../utils/stats";

function Profile({ id }: { id: string }) {
  const { data, error, loading, reload } = useAsync((s) => userService.profile(id, s), [id]);
  if (loading) return <div className="space-y-3"><Skeleton className="h-12 w-48" /><Skeleton className="h-24" /></div>;
  if (error) return error.status === 404 ? <EmptyState title="User not found" body={<>No user has ID <span className="font-mono">{id}</span>.</>} /> : <ErrorState compact error={error} onRetry={reload} />;
  if (!data) return null;
  const hour = data.common_transaction_hour;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-raised font-semibold text-accent">{initials(data.full_name)}</span>
        <div className="min-w-0"><p className="truncate font-semibold">{data.full_name}</p><p className="truncate text-sm text-muted">{data.email}</p><p className="id">{data.id}</p></div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium">Behavioural profile</h3>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Average amount</dt><dd className="tabular-nums">{fmtAmount(data.avg_transaction_amount)}</dd></div>
          <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Average velocity</dt><dd className="tabular-nums">{data.avg_transaction_velocity} / day</dd></div>
          <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Usual hour</dt><dd>{hour === null ? <span className="text-faint">Not yet learned</span> : `${String(hour).padStart(2, "0")}:00`}</dd></div>
          <div className="rounded-md bg-raised px-3 py-2"><dt className="text-xs text-muted">Profile updated</dt><dd>{data.profile_updated_at ? fmtDateTime(data.profile_updated_at) : <span className="text-faint">Never</span>}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-faint">The profile endpoint doesn't return role or account creation date.</p>
      </div>
      <Link to={`/transactions`} className="inline-block text-sm text-accent hover:underline">Filter transactions by searching their IDs</Link>
    </div>
  );
}

export function UsersPage() {
  const [params, setParams] = useSearchParams();
  const { txns, alerts } = useMonitoringData();
  const [q, setQ] = useState("");
  const [lookup, setLookup] = useState("");
  const selected = params.get("id");

  const customers = useMemo(() => {
    const flagged = alerts.data ? flaggedIds(alerts.data) : new Set<string>();
    const m = new Map<string, { id: string; count: number; volume: number; flagged: number }>();
    for (const t of txns.data ?? []) {
      const r = m.get(t.user_id) ?? { id: t.user_id, count: 0, volume: 0, flagged: 0 };
      r.count += 1; r.volume += t.amount; if (flagged.has(t.id)) r.flagged += 1;
      m.set(t.user_id, r);
    }
    return [...m.values()].sort((a, b) => b.flagged - a.flagged || b.count - a.count);
  }, [txns.data, alerts.data]);
  const shown = customers.filter((c) => c.id.toLowerCase().includes(q.trim().toLowerCase()));

  const submit = (e: FormEvent) => { e.preventDefault(); if (lookup.trim()) setParams({ id: lookup.trim() }); };

  return (
    <>
      <PageHeader title="Users" description="Customers seen in recent transactions, and profile lookup by user ID." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card title="Customers with transactions" bodyClassName=""
          description="The backend has no user-list endpoint, so this list is built from recent transactions.">
          <div className="border-b border-line p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
              <label htmlFor="user-q" className="sr-only">Search by user ID</label>
              <Input id="user-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search user ID" className="pl-9" />
            </div>
          </div>
          {txns.error ? <ErrorState error={txns.error} onRetry={txns.reload} />
            : txns.loading ? <TableSkeleton rows={6} cols={4} />
            : shown.length === 0 ? <EmptyState icon={<UserRound className="h-5 w-5" />} title={customers.length ? "No matching users" : "No customers yet"} body="Users appear here once they have a scored transaction." />
            : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px]">
                  <thead className="border-b border-line bg-bg/40"><tr><th className="th">User ID</th><th className="th text-right">Transactions</th><th className="th text-right">Volume</th><th className="th text-right">Flagged</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {shown.map((c) => (
                      <tr key={c.id} tabIndex={0} aria-selected={selected === c.id} onClick={() => setParams({ id: c.id })} onKeyDown={(e) => { if (e.key === "Enter") setParams({ id: c.id }); }}
                        className={`cursor-pointer hover:bg-raised/60 ${selected === c.id ? "bg-accent/5" : ""}`}>
                        <td className="td"><span className="id text-ink">{c.id}</span></td>
                        <td className="td text-right tabular-nums">{fmtInt(c.count)}</td>
                        <td className="td text-right tabular-nums">{fmtAmount(c.volume)}</td>
                        <td className={`td text-right tabular-nums ${c.flagged ? "text-high" : "text-faint"}`}>{alerts.loading ? "…" : fmtInt(c.flagged)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Card>
        <div className="space-y-4">
          <Card title="Look up a user">
            <form onSubmit={submit} className="flex gap-2">
              <label htmlFor="lookup" className="sr-only">User ID</label>
              <Input id="lookup" value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="user_…" className="font-mono" />
              <Button type="submit" variant="secondary" disabled={!lookup.trim()}>Look up</Button>
            </form>
            <p className="mt-2 text-xs text-faint">Lookup is by ID only; the API has no search by name or email.</p>
          </Card>
          <Card title="Profile">
            {selected ? <Profile id={selected} /> : <EmptyState icon={<UserRound className="h-5 w-5" />} title="No user selected" body="Pick a customer from the list or look one up by ID." />}
          </Card>
        </div>
      </div>
    </>
  );
}
