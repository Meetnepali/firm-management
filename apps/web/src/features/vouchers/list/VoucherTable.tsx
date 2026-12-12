import { voucherNo, voucherTotal, type Account, type Voucher } from "@fm/domain";
import { formatINR } from "@fm/money";
import { Circle, CircleCheck } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { formatDate } from "@/shared/lib/dates";
import { cn, focusRing } from "@/shared/ui";
import { VOUCHER_TYPE_LABEL, type BookInfo } from "../books";

interface VoucherTableProps {
  cfg: BookInfo;
  /** Account by id, for the name / city / state columns. */
  accountOf: (id: string | undefined) => Account | undefined;
  rows: Voucher[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Enter or double-click. */
  onOpen: (id: string) => void;
  onAudit: (id: string) => void;
  onDeleteKey: (id: string) => void;
  emptyText: string;
}

const TH = "h-[36.5px] border-b border-border bg-bg py-0 text-[12px]/[normal] font-semibold text-muted whitespace-nowrap";
const TD = "h-[40.5px] border-b border-border py-0 text-[13px]/[normal]";

/** The voucher register. Click or Up/Down to select a row, Enter to modify it. */
export function VoucherTable({ cfg, accountOf, rows, selectedId, onSelect, onOpen, onAudit, onDeleteKey, emptyText }: VoucherTableProps) {
  const bank = cfg.hasPaymentDetails;
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    wrap.current?.querySelector('tr[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLButtonElement && e.key === "Enter") return; // the row's Audit button
    const index = rows.findIndex((r) => r.id === selectedId);
    const go = (i: number) => {
      const row = rows[Math.max(0, Math.min(rows.length - 1, i))];
      if (row) {
        e.preventDefault();
        onSelect(row.id);
      }
    };
    if (e.key === "ArrowDown") go(index + 1);
    else if (e.key === "ArrowUp") go(index < 0 ? rows.length - 1 : index - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(rows.length - 1);
    else if (e.key === "Enter" && selectedId) {
      e.preventDefault();
      onOpen(selectedId);
    } else if (e.key === "Delete" && !e.ctrlKey && !e.metaKey && selectedId) {
      e.preventDefault();
      onDeleteKey(selectedId);
    }
  };

  return (
    <div
      ref={wrap}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={`${cfg.title} vouchers. Use the arrow keys to select a voucher, Enter to modify it.`}
      className="min-h-0 w-full flex-1 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/50"
    >
      <table className={cn("w-full table-fixed border-separate border-spacing-0 text-left", bank ? "min-w-[1080px]" : "min-w-[1000px]")}>
        <colgroup>
          {/* The design's fixed widths leave ~60px for the account name (it overlaps City there); these give it room. */}
          <col className="w-[64px]" />
          <col className="w-[84px]" />
          <col className="w-[100px]" />
          <col />
          <col className="w-[96px]" />
          {!bank && <col className="w-[80px]" />}
          <col className="w-[100px]" />
          {bank && <col className="w-[124px]" />}
          {bank && <col className="w-[96px]" />}
          <col className="w-[136px]" />
          <col className="w-[48px]" />
          {!bank && <col className="w-[80px]" />}
          <col className="w-[166px]" />
        </colgroup>
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={cn(TH, "pl-4 text-center")}>
              Audit
            </th>
            <th scope="col" className={TH}>
              Voucher No
            </th>
            <th scope="col" className={TH}>
              Voucher Date
            </th>
            <th scope="col" className={TH}>
              Account Name
            </th>
            <th scope="col" className={TH}>
              City
            </th>
            {!bank && (
              <th scope="col" className={TH}>
                State
              </th>
            )}
            <th scope="col" className={TH}>
              Voucher Type
            </th>
            {bank && (
              <th scope="col" className={TH}>
                Mode / Chq. no.
              </th>
            )}
            {bank && (
              <th scope="col" className={TH}>
                Chq. date
              </th>
            )}
            <th scope="col" className={cn(TH, "pr-3 text-right")}>
              Total Voucher Amt.
            </th>
            <th scope="col" className={cn(TH, "pr-3 text-center")}>
              C/D
            </th>
            {!bank && (
              <th scope="col" className={TH}>
                Book Name
              </th>
            )}
            <th scope="col" className={cn(TH, "pr-4")}>
              Narration
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const first = v.lines[0];
            const account = accountOf(first?.accountId);
            const extra = v.lines.length - 1;
            const cancelled = v.status === "cancelled";
            const selected = v.id === selectedId;
            const strike = cancelled && "text-muted line-through";
            const no = voucherNo(v.series, v.number);
            return (
              <tr
                key={v.id}
                aria-selected={selected}
                className={cn("cursor-pointer", selected ? "bg-primary-soft" : "hover:bg-bg")}
                onClick={() => onSelect(v.id)}
                onDoubleClick={() => onOpen(v.id)}
              >
                <td className={cn(TD, "pl-4 text-center")}>
                  <button
                    type="button"
                    aria-label={`Audit trail of ${no}${v.audited ? " (audited)" : ""}`}
                    title="Audit trail"
                    className={cn("inline-flex cursor-pointer rounded-full align-middle", focusRing)}
                    onClick={() => onAudit(v.id)}
                  >
                    {v.audited ? <CircleCheck className="size-[15px] text-credit" aria-hidden /> : <Circle className="size-[15px] text-border" aria-hidden />}
                  </button>
                </td>
                <td className={cn(TD, "text-text", strike)}>{no}</td>
                <td className={cn(TD, "text-text", strike)}>{formatDate(v.date)}</td>
                <td className={cn(TD, "truncate pr-3 text-text", strike)} title={account?.name}>
                  {account?.name ?? "—"}
                  {extra > 0 && <span className="text-muted"> +{extra} more</span>}
                </td>
                <td className={cn(TD, "truncate pr-2 text-muted")}>{account?.city ?? "—"}</td>
                {!bank && <td className={cn(TD, "truncate pr-2 text-muted")}>{account?.state ?? "—"}</td>}
                <td className={cn(TD, "text-text", strike)}>{VOUCHER_TYPE_LABEL[v.type]}</td>
                {bank && (
                  <td className={cn(TD, "truncate pr-2 text-text", strike)}>
                    {v.payment ? [v.payment.mode, v.payment.instrumentNo].filter(Boolean).join(" · ") : "—"}
                  </td>
                )}
                {bank && <td className={cn(TD, "text-muted")}>{v.payment?.mode === "Cheque" ? formatDate(v.payment.instrumentDate) : "—"}</td>}
                <td className={cn(TD, "text-right font-medium text-text pr-3", strike)}>{formatINR(voucherTotal(v))}</td>
                <td className={cn(TD, "pr-3 text-center")}>
                  <span
                    className={cn(
                      "inline-block rounded px-1.5 py-0.5 align-middle text-[11px]/[normal] font-semibold",
                      cancelled ? "bg-bg text-muted" : v.type === "payment" ? "bg-debit-soft text-debit" : "bg-credit-soft text-credit",
                    )}
                  >
                    {v.type === "payment" ? "Dr" : "Cr"}
                  </span>
                </td>
                {!bank && <td className={cn(TD, "truncate pr-2 text-text", strike)}>{accountOf(v.bookAccountId)?.name ?? "—"}</td>}
                <td className={cn(TD, "truncate pr-4 text-muted")} title={first?.narration}>
                  {cancelled && <span className="mr-1.5 rounded bg-debit-soft px-1.5 py-0.5 text-[11px]/[normal] font-semibold text-debit">Cancelled</span>}
                  {first?.narration}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={11} className="px-4 py-10 text-center text-[13px]/[normal] text-muted">
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
