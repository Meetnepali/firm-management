import { netOf, voucherNo, type PaymentMode, type VoucherType } from "@fm/domain";
import { formatIndian } from "@fm/money";
import { ChevronDown } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { useLookups } from "@/shared/api";
import { AccountPicker } from "@/shared/pickers";
import { AmountInput, Checkbox, DateInput } from "@/shared/forms";
import { cn } from "@/shared/ui";
import type { BookInfo } from "../books";
import { colsOf, hasContent, stateOf, type Col, type QuickRow, type RowError } from "./rows";

export interface QuickGridHandle {
  focusCell: (rowKey: string, col: Col) => void;
}

interface QuickGridProps {
  ref?: Ref<QuickGridHandle>;
  cfg: BookInfo;
  rows: QuickRow[];
  /** Voucher number shown per row: the saved number, or a preview from the series. */
  numbers: Record<string, number>;
  activeKey: string | null;
  errors: Record<string, RowError>;
  onChange: (key: string, patch: Partial<QuickRow>) => void;
  onActive: (key: string) => void;
  /** Adds a blank row at the end and returns its key. */
  onAppendRow: () => string;
  onDateValidity: (key: string, col: "date" | "chqdate", valid: boolean) => void;
}

const TH = "h-[36.5px] border-b border-border bg-bg px-1 text-[12px]/[normal] font-semibold text-muted whitespace-nowrap";
const TD = "h-[37.5px] border-b border-border px-1 text-[13px]/[normal] text-text";
/** Excel-like box around the cell being edited. */
const CELL = "focus-within:bg-surface focus-within:shadow-[inset_0_0_0_1.5px_var(--color-primary)]";
const INVALID = "shadow-[inset_0_0_0_1.5px_var(--color-debit)]";

const ROW_TINT = { saved: "bg-credit-soft", modified: "bg-debit-soft", new: "" } as const;
const STATE_LABEL = { saved: "Saved voucher", modified: "Modified but not saved", new: "New row" } as const;

/**
 * 06 · quick entry grid. Every row is one voucher. Enter/Tab move across the cells and on to the next
 * row (a blank row appears when you leave the last one); Up/Down move between rows; Left/Right move
 * between cells when the caret is at the edge of the text.
 */
export function QuickGrid({ ref, cfg, rows, numbers, activeKey, errors, onChange, onActive, onAppendRow, onDateValidity }: QuickGridProps) {
  const bank = cfg.hasPaymentDetails;
  const paymentModes = useLookups().paymentModes;
  const table = useRef<HTMLTableElement>(null);
  const pending = useRef<{ key: string; col: Col } | null>(null);

  const focusCell = (key: string, col: Col): boolean => {
    const el = table.current?.querySelector<HTMLElement>(`[data-row="${key}"] [data-col="${col}"] :is(input, select)`);
    el?.focus();
    return !!el;
  };

  useImperativeHandle(ref, () => ({ focusCell: (key, col) => void (focusCell(key, col) || (pending.current = { key, col })) }));

  // Focus a row that was just appended (or a cell that only exists after a re-render, e.g. Chq. no.).
  useEffect(() => {
    const p = pending.current;
    if (p && focusCell(p.key, p.col)) pending.current = null;
  });

  /** Focus now if the cell exists, otherwise right after the next render. */
  const go = (key: string, col: Col) => {
    if (!focusCell(key, col)) pending.current = { key, col };
  };

  const move = (rowIndex: number, col: Col, dir: "next" | "prev" | "up" | "down") => {
    const row = rows[rowIndex];
    if (!row) return;
    const cols = colsOf(row, bank);
    const ci = cols.indexOf(col);
    if (dir === "next") {
      const nextCol = cols[ci + 1];
      if (nextCol) return go(row.key, nextCol);
      const below = rows[rowIndex + 1];
      if (below) return go(below.key, "account");
      if (hasContent(row)) go(onAppendRow(), "account");
    } else if (dir === "prev") {
      const prevCol = cols[ci - 1];
      if (prevCol) return go(row.key, prevCol);
      const above = rows[rowIndex - 1];
      if (above) go(above.key, "narration");
    } else {
      const other = rows[rowIndex + (dir === "down" ? 1 : -1)];
      // Chq. no. only exists on cheque rows; fall back to the mode cell.
      const sameCol = (r: QuickRow): Col => (colsOf(r, bank).includes(col) ? col : "mode");
      if (other) go(other.key, sameCol(other));
      else if (dir === "down" && hasContent(row)) go(onAppendRow(), col === "chqno" ? "mode" : col);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTableElement>) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement;
    const col = target.closest<HTMLElement>("[data-col]")?.dataset.col as Col | undefined;
    const key = target.closest<HTMLElement>("[data-row]")?.dataset.row;
    const rowIndex = rows.findIndex((r) => r.key === key);
    const row = rows[rowIndex];
    if (!col || !row) return;
    const act = (dir: "next" | "prev" | "up" | "down") => {
      e.preventDefault();
      move(rowIndex, col, dir);
    };

    if (e.key === "Enter") act(e.shiftKey ? "prev" : "next");
    else if (e.key === "Tab") {
      // Inside the grid Tab is handled by the browser; only leaving the last cell needs a new row.
      const cols = colsOf(row, bank);
      if (!e.shiftKey && col === cols[cols.length - 1] && rowIndex === rows.length - 1 && hasContent(row)) act("next");
    } else if (e.key === "ArrowDown") act("down");
    else if (e.key === "ArrowUp") act("up");
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const left = e.key === "ArrowLeft";
      if (target instanceof HTMLInputElement && target.type === "text") {
        const { selectionStart: s, selectionEnd: en, value } = target;
        const all = s === 0 && en === value.length;
        const atEdge = s === en && (left ? s === 0 : s === value.length);
        if (!all && !atEdge) return; // let the caret move inside the text
      }
      const cols = colsOf(row, bank);
      const ci = cols.indexOf(col);
      if (left ? ci > 0 : ci < cols.length - 1) act(left ? "prev" : "next");
    }
  };

  const cell = (rowKey: string, col: Col, extra?: string) => cn(TD, CELL, errors[rowKey]?.col === col && INVALID, extra);

  return (
    <table ref={table} role="grid" aria-label={`${cfg.title} quick entry`} onKeyDown={onKeyDown} className={cn("w-full table-fixed border-separate border-spacing-0 text-left", bank ? "min-w-[1040px]" : "min-w-[860px]")}>
      <colgroup>
        <col className="w-[100px]" />
        <col className="w-[98px]" />
        <col className="w-[104px]" />
        <col />
        <col className="w-[44px]" />
        {bank && <col className="w-[108px]" />}
        {bank && <col className="w-[98px]" />}
        <col className="w-[98px]" />
        <col className="w-[94px]" />
        <col className="w-[98px]" />
        <col className={bank ? "w-[110px]" : "w-[316px]"} />
      </colgroup>
      <thead className="sticky top-0 z-10">
        <tr>
          <th scope="col" className={cn(TH, "pl-4")}>
            Voucher no.
          </th>
          <th scope="col" className={TH}>
            Date
          </th>
          <th scope="col" className={TH}>
            Pay / Rec
          </th>
          <th scope="col" className={TH}>
            Account name
          </th>
          <th scope="col" className={cn(TH, "text-center")}>
            <abbr title="Reverse charge applicable" className="no-underline">
              RCM
            </abbr>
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
          <th scope="col" className={cn(TH, "text-right")}>
            Amount
          </th>
          <th scope="col" className={cn(TH, "text-right")}>
            TDS amount
          </th>
          <th scope="col" className={cn(TH, "text-right")}>
            Net amount
          </th>
          <th scope="col" className={cn(TH, "pr-4")}>
            Narration
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const state = stateOf(row);
          const active = row.key === activeKey;
          const n = i + 1;
          const error = errors[row.key];
          return (
            <tr
              key={row.key}
              data-row={row.key}
              data-state={state}
              aria-selected={active}
              title={error ? `Not saved: ${error.message}` : undefined}
              className={cn(ROW_TINT[state] || (active && "bg-primary-soft"))}
              onFocus={() => onActive(row.key)}
            >
              <td className={cn(TD, "pl-4 whitespace-nowrap")}>
                {voucherNo(cfg.series, numbers[row.key] ?? 0)}
                <span className="sr-only"> · {STATE_LABEL[state]}</span>
              </td>
              <td className={cell(row.key, "date")} data-col="date">
                <DateInput
                  aria-label={`Row ${n} date`}
                  className="w-full"
                  value={row.date}
                  onChange={(date) => onChange(row.key, { date, ...(row.chqDate === row.date ? { chqDate: date } : {}) })}
                  onValidity={(valid) => onDateValidity(row.key, "date", valid)}
                />
              </td>
              <td className={cell(row.key, "type")} data-col="type">
                <InlineSelect aria-label={`Row ${n} payment or receipt`} value={row.type} label={row.type === "payment" ? "Payment" : "Receipt"} onChange={(v) => onChange(row.key, { type: v as VoucherType })}>
                  <option value="payment">Payment</option>
                  <option value="receipt">Receipt</option>
                </InlineSelect>
              </td>
              <td className={cell(row.key, "account")} data-col="account">
                <div className="flex min-w-0 items-center gap-1">
                  <AccountPicker
                    aria-label={`Row ${n} account`}
                    aria-invalid={error?.col === "account" || undefined}
                    autoFocus={i === 0 && rows.length === 1 && !row.voucherId}
                    placeholder="Account name"
                    inputClassName="block max-w-full min-w-[96px] bg-transparent text-[13px]/[normal] font-medium text-text outline-none [field-sizing:content] placeholder:font-normal placeholder:text-muted"
                    value={row.accountId}
                    filter={(a) => a.id !== cfg.bookAccountId}
                    onChange={(id) => onChange(row.key, { accountId: id })}
                    onPicked={() => move(i, "account", "next")}
                  />
                  <ChevronDown className="size-[13px] shrink-0 text-muted" aria-hidden />
                </div>
              </td>
              <td className={cell(row.key, "rcm", "text-center")} data-col="rcm">
                <Checkbox className="align-middle" aria-label={`Row ${n} reverse charge`} checked={row.rcm} onChange={(e) => onChange(row.key, { rcm: e.target.checked })} />
              </td>
              {bank && (
                <td className={cn(TD, CELL, error?.col === "chqno" && INVALID)}>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span data-col="mode" className="shrink-0">
                      <InlineSelect
                        aria-label={`Row ${n} payment mode`}
                        value={row.mode}
                        label={row.mode === "Cheque" ? "Chq" : row.mode}
                        onChange={(v) => {
                          onChange(row.key, { mode: v as PaymentMode });
                          // Picking Cheque asks for the number next.
                          if (v === "Cheque") pending.current = { key: row.key, col: "chqno" };
                        }}
                      >
                        {paymentModes.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </InlineSelect>
                    </span>
                    {row.mode === "Cheque" && (
                      <span data-col="chqno" className="min-w-0 flex-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          aria-label={`Row ${n} cheque number`}
                          placeholder="No."
                          className="w-full min-w-0 bg-transparent text-[13px]/[normal] text-text outline-none placeholder:text-muted"
                          value={row.chqNo}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => onChange(row.key, { chqNo: e.target.value })}
                        />
                      </span>
                    )}
                  </div>
                </td>
              )}
              {bank && (
                <td className={cell(row.key, "chqdate")} data-col="chqdate">
                  <DateInput aria-label={`Row ${n} cheque date`} className="w-full" value={row.chqDate} onChange={(chqDate) => onChange(row.key, { chqDate })} onValidity={(valid) => onDateValidity(row.key, "chqdate", valid)} />
                </td>
              )}
              <td className={cell(row.key, "amount")} data-col="amount">
                <AmountInput aria-label={`Row ${n} amount`} aria-invalid={error?.col === "amount" || undefined} value={row.amount} onChange={(amount) => onChange(row.key, { amount })} />
              </td>
              <td className={cell(row.key, "tds")} data-col="tds">
                <AmountInput aria-label={`Row ${n} TDS amount`} aria-invalid={error?.col === "tds" || undefined} value={row.tds} onChange={(tds) => onChange(row.key, { tds })} />
              </td>
              <td className={cn(TD, "text-right")}>{formatIndian(netOf(row.amount, row.tds))}</td>
              <td className={cell(row.key, "narration", "pr-4")} data-col="narration">
                <input
                  type="text"
                  autoComplete="off"
                  aria-label={`Row ${n} narration`}
                  className="w-full min-w-0 bg-transparent text-[13px]/[normal] text-text outline-none"
                  value={row.narration}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => onChange(row.key, { narration: e.target.value })}
                />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface InlineSelectProps {
  value: string;
  /** Text shown in the cell (may be shorter than the option text). */
  label: string;
  onChange: (value: string) => void;
  "aria-label": string;
  children: ReactNode;
}

/**
 * The design's "Payment ⌄" cell: plain text with a caret, backed by a real <select> laid invisibly on top
 * (click or Space opens the native list; typing a letter picks the matching option).
 */
function InlineSelect({ value, label, onChange, children, ...aria }: InlineSelectProps) {
  return (
    <span className="relative inline-flex max-w-full items-center gap-1">
      <span className="truncate" aria-hidden>
        {label}
      </span>
      <ChevronDown className="size-[13px] shrink-0 text-muted" aria-hidden />
      <select aria-label={aria["aria-label"]} className="absolute inset-0 w-full cursor-pointer appearance-none opacity-0" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </span>
  );
}
