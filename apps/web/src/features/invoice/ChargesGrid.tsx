import { formatIndian } from "@fm/money";
import { Plus, X } from "lucide-react";
import { NumberInput } from "@/shared/forms";
import { cn } from "@/shared/ui";
import type { ChargeRow, ComputedCharge, ComputedTax } from "@fm/domain";
import { useLookups } from "@/shared/api";
import { chargeAccountById } from "./draft";
import { CELL, gridEnterNav } from "./grid";

interface ChargesGridProps {
  taxes: ComputedTax[];
  charges: ComputedCharge[];
  /** Total GST rate of the invoice in percent. */
  gstRate: string;
  onGstRateChange: (rate: string) => void;
  onChange: (rowId: string, patch: Partial<ChargeRow>) => void;
  onAdd: () => void;
  onRemove: (rowId: string) => void;
  onExit: () => void;
}

const TH = "px-1 py-[9px] text-[12px]/[normal] font-semibold text-muted whitespace-nowrap";
const TD = "px-1 pt-[9px] pb-2 text-[13px]/[normal] text-text";

/** Tax and other-charges lines of the invoice (voucher_charges). */
export function ChargesGrid({ taxes, charges, gstRate, onGstRateChange, onChange, onAdd, onRemove, onExit }: ChargesGridProps) {
  const { chargeAccounts } = useLookups();
  return (
    <div data-charges-grid className="overflow-x-auto">
      <table className="w-full min-w-[640px] table-fixed border-collapse" onKeyDown={(e) => gridEnterNav(e, onExit)}>
        <colgroup>
          <col />
          <col className="w-[58px]" />
          <col className="w-[98px]" />
          <col className="w-[128px]" />
          <col className="w-[138px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border bg-bg text-left">
            <th scope="col" className={cn(TH, "pl-[14px]")}>Tax / O.C. account</th>
            <th scope="col" className={cn(TH, "text-center")}>+ / −</th>
            <th scope="col" className={cn(TH, "text-right")}>% / Amount</th>
            <th scope="col" className={cn(TH, "text-right")}>On amount</th>
            <th scope="col" className={cn(TH, "pr-[14px] text-right")}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {taxes.map((tax) => (
            <tr key={tax.id} data-tax-row={tax.id} className="border-b border-border">
              <td className={cn(TD, "pl-[14px]")}>{tax.name}</td>
              <td className={cn(TD, "text-center")}>+</td>
              <td className={TD}>
                <span className="flex items-center justify-end gap-1">
                  <NumberInput
                    data-cell
                    aria-label={`${tax.name} rate %`}
                    className={CELL}
                    minDecimals={2}
                    maxDecimals={3}
                    value={tax.id === "igst" ? gstRate : tax.rate}
                    // CGST and SGST are always half of the invoice rate each.
                    onChange={(v) => onGstRateChange(tax.id === "igst" || v === "" || v === "." ? v : String(Number(v) * 2))}
                  />
                  <span>%</span>
                </span>
              </td>
              <td className={cn(TD, "text-right")}>{formatIndian(tax.onAmount)}</td>
              <td className={cn(TD, "pr-[14px] text-right")}>{formatIndian(tax.amount)}</td>
            </tr>
          ))}
          {charges.map(({ row, account, onAmount, amount }) => (
            <tr key={row.id} data-row-id={row.id} data-charge-row={row.accountId} className="group border-b border-border">
              <td className={cn(TD, "pl-[14px]")}>
                <span className="flex items-center gap-1">
                  <select
                    data-cell
                    aria-label="Charge account"
                    className={cn(CELL, "cursor-pointer appearance-none")}
                    value={row.accountId}
                    onChange={(e) => {
                      const next = chargeAccountById(chargeAccounts, e.target.value);
                      onChange(row.id, { accountId: next.id, sign: next.defaultSign, mode: next.defaultMode, value: "0" });
                    }}
                  >
                    {chargeAccounts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Remove ${account.name}`}
                    title="Remove charge (Ctrl+Delete)"
                    className="invisible flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted group-hover:visible hover:text-debit"
                    onClick={() => onRemove(row.id)}
                  >
                    <X aria-hidden className="size-[14px]" />
                  </button>
                </span>
              </td>
              <td className={cn(TD, "text-center")}>
                <button
                  type="button"
                  data-cell
                  aria-label={`${account.name}: ${row.sign === "+" ? "added to" : "deducted from"} the bill. Press to switch`}
                  className={cn(CELL, "cursor-pointer text-center")}
                  onClick={() => onChange(row.id, { sign: row.sign === "+" ? "-" : "+" })}
                >
                  {row.sign === "+" ? "+" : "−"}
                </button>
              </td>
              <td className={TD}>
                <span className="flex items-center justify-end gap-1">
                  {row.mode === "percent" && (
                    <NumberInput data-cell aria-label={`${account.name} %`} className={CELL} minDecimals={2} maxDecimals={3} placeholder="0.00" value={row.value} onChange={(value) => onChange(row.id, { value })} />
                  )}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={row.mode === "percent" ? `${account.name}: percentage. Press for a fixed amount` : `${account.name}: fixed amount. Press for a percentage`}
                    title={row.mode === "percent" ? "Percentage of sub total · click for a fixed amount" : "Fixed amount · click for a percentage"}
                    className="h-4 shrink-0 cursor-pointer rounded px-0.5 hover:bg-primary-soft hover:text-primary"
                    onClick={() => onChange(row.id, { mode: row.mode === "percent" ? "amount" : "percent", value: "0" })}
                  >
                    {row.mode === "percent" ? "%" : "—"}
                  </button>
                </span>
              </td>
              <td className={cn(TD, "text-right")}>{onAmount === null ? "—" : formatIndian(onAmount)}</td>
              <td className={cn(TD, "pr-[14px] text-right")}>
                {row.mode === "amount" ? (
                  <NumberInput data-cell aria-label={`${account.name} amount`} className={CELL} minDecimals={2} maxDecimals={2} placeholder="0.00" value={row.value} onChange={(value) => onChange(row.id, { value })} />
                ) : (
                  formatIndian(amount)
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-[10px] py-[7px]">
        <button type="button" className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[12px]/[normal] text-muted hover:text-primary focus-visible:text-primary" onClick={onAdd}>
          <Plus aria-hidden className="size-[13px]" />
          Add charge
        </button>
      </div>
    </div>
  );
}
