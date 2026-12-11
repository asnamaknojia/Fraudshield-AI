import { ArrowDown, ArrowUp, ArrowUpDown, Smartphone, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { Transaction } from "../../types/api";
import { fmtAmount, fmtDateTime, fmtShortDateTime, humanize } from "../../utils/format";
import type { Level } from "../../utils/risk";
import { LevelBadge, Tag } from "../common/Badges";

export type SortDir = "asc" | "desc" | null;

/**
 * `flags` maps transaction id -> highest alert severity. When undefined, the caller cannot
 * see alerts (customer role) and the column says so rather than guessing.
 */
export function TransactionTable({ rows, flags, amountSort, onSortAmount, compact }: {
  rows: Transaction[]; flags?: Map<string, Level>; amountSort?: SortDir; onSortAmount?: () => void; compact?: boolean;
}) {
  const navigate = useNavigate();
  const SortIcon = amountSort === "asc" ? ArrowUp : amountSort === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px]">
        <thead className="border-b border-line bg-bg/40">
          <tr>
            <th className="th">Transaction</th>
            <th className="th">Customer</th>
            <th className="th text-right">
              {onSortAmount ? (
                <button onClick={onSortAmount} className="inline-flex items-center gap-1 hover:text-ink" aria-label={`Sort by amount${amountSort ? `, currently ${amountSort === "asc" ? "ascending" : "descending"}` : ""}`}>
                  Amount <SortIcon className="h-3 w-3" />
                </button>
              ) : "Amount"}
            </th>
            <th className="th">Type</th>
            {!compact && <th className="th">Signals</th>}
            <th className="th">Alert level</th>
            <th className="th">Date and time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((t) => {
            const lvl = flags?.get(t.id);
            return (
              <tr key={t.id} tabIndex={0} onClick={() => navigate(`/transactions/${encodeURIComponent(t.id)}`)}
                onKeyDown={(e) => { if (e.key === "Enter") navigate(`/transactions/${encodeURIComponent(t.id)}`); }}
                className="cursor-pointer transition-colors hover:bg-raised/60 focus-visible:bg-raised/60" aria-label={`Open transaction ${t.id}`}>
                <td className="td"><span className="id text-ink">{t.id}</span></td>
                <td className="td"><span className="id">{t.user_id}</span></td>
                <td className="td text-right font-medium tabular-nums">{fmtAmount(t.amount)}</td>
                <td className="td text-muted">{humanize(t.transaction_type)}</td>
                {!compact && (
                  <td className="td">
                    <span className="flex gap-1.5">
                      {t.is_new_device && <Tag><Smartphone className="mr-1 h-3 w-3" />New device</Tag>}
                      {t.is_new_beneficiary && <Tag><UserPlus className="mr-1 h-3 w-3" />New payee</Tag>}
                      {t.transaction_velocity >= 5 && <Tag>Velocity {t.transaction_velocity}</Tag>}
                      {!t.is_new_device && !t.is_new_beneficiary && t.transaction_velocity < 5 && <span className="text-faint">—</span>}
                    </span>
                  </td>
                )}
                <td className="td">
                  {flags === undefined ? <span className="text-xs text-faint">Open for score</span>
                    : lvl ? <LevelBadge level={lvl} /> : <span className="text-xs text-faint">No alert</span>}
                </td>
                <td className="td text-muted">{compact ? fmtShortDateTime(t.timestamp) : fmtDateTime(t.timestamp)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
