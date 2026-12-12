import { netOf, type DrCr } from "@fm/domain";
import { formatIndian } from "@fm/money";
import { Search, Trash2 } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { AccountPicker } from "@/shared/pickers";
import { AmountInput, boxOutline, Select } from "@/shared/forms";
import { cn } from "@/shared/ui";
import type { LineDraft } from "./model";

interface LinesGridProps {
  lines: LineDraft[];
  /** Error message per line key (shown once the user has tried to save). */
  errors: Record<string, string>;
  bookAccountId: string;
  onChange: (key: string, patch: Partial<LineDraft>) => void;
  onActive: (key: string) => void;
  /** Append a blank line (returns nothing; the grid focuses it once rendered). */
  onAddLine: () => void;
  onRemove: (key: string) => void;
  /** Enter on the last cell of an empty last line: the user is done entering lines. */
  onDone: () => void;
}

const LAST_COL = 4;
const TH = "border-b border-border bg-bg py-[11px] text-[12px]/[normal] font-semibold text-muted";
const CELL_BOX = cn("flex items-center gap-1.5 rounded-md px-2.5 py-[7px]", boxOutline);

/** Entry lines of design 05: Cr/Dr · Account · Amount · TDS · Net (read-only) · Narration. */
export function LinesGrid({ lines, errors, bookAccountId, onChange, onActive, onAddLine, onRemove, onDone }: LinesGridProps) {
  const table = useRef<HTMLTableElement>(null);
  const pendingFocus = useRef<[number, number] | null>(null);

  const focusCell = (row: number, col: number): boolean => {
    const el = table.current?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"] :is(input, select)`);
    el?.focus();
    return !!el;
  };

  // A line added from the keyboard gets focus as soon as it exists.
  useEffect(() => {
    const p = pendingFocus.current;
    if (p && focusCell(p[0], p[1])) pendingFocus.current = null;
  }, [lines.length]);

  const addLineAndFocus = () => {
    pendingFocus.current = [lines.length, 0];
    onAddLine();
  };

  /** Enter moves across the cells and then to the next line; Tab does the same at the end of the last line. */
  const onCellKey = (e: KeyboardEvent<HTMLElement>, row: number, col: number) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const line = lines[row];
    const atEnd = col === LAST_COL && row === lines.length - 1;
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        if (col > 0) focusCell(row, col - 1);
        else if (row > 0) focusCell(row - 1, LAST_COL);
      } else if (col < LAST_COL) focusCell(row, col + 1);
      else if (!atEnd) focusCell(row + 1, 0);
      else if (line?.accountId) addLineAndFocus();
      else onDone();
    } else if (e.key === "Tab" && !e.shiftKey && atEnd && line?.accountId) {
      e.preventDefault();
      addLineAndFocus();
    }
  };

  return (
    <table ref={table} className="w-full min-w-[900px] table-fixed border-separate border-spacing-0 text-left">
      <colgroup>
        <col className="w-[122px]" />
        <col />
        <col className="w-[162px]" />
        <col className="w-[162px]" />
        <col className="w-[162px]" />
        <col className="w-[282px]" />
      </colgroup>
      <thead className="sticky top-0 z-10">
        <tr>
          <th scope="col" className={cn(TH, "pl-4")}>
            Cr / Dr
          </th>
          <th scope="col" className={cn(TH, "pl-1.5")}>
            Account name
          </th>
          <th scope="col" className={cn(TH, "pr-1.5 text-right")}>
            Amount
          </th>
          <th scope="col" className={cn(TH, "pr-1.5 text-right")}>
            TDS amount
          </th>
          <th scope="col" className={cn(TH, "pr-1.5 text-right")}>
            Net amount
          </th>
          <th scope="col" className={cn(TH, "pr-4 pl-1.5")}>
            Narration
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, row) => {
          const error = errors[line.key];
          const td = cn("px-1.5 pt-2.5", error ? "pb-1" : "border-b border-border pb-2.5");
          const n = row + 1;
          return [
            <tr key={line.key} className="group" onFocus={() => onActive(line.key)}>
              <td className={cn(td, "pl-4")} data-cell={`${row}:0`}>
                <Select
                  size="cell"
                  aria-label={`Line ${n} Cr or Dr`}
                  value={line.drCr}
                  onChange={(e) => onChange(line.key, { drCr: e.target.value as DrCr })}
                  onKeyDown={(e) => onCellKey(e, row, 0)}
                >
                  <option value="Dr">Dr</option>
                  <option value="Cr">Cr</option>
                </Select>
              </td>
              <td className={td} data-cell={`${row}:1`}>
                <div className={cn(CELL_BOX, error && !line.accountId && "outline-debit")}>
                  <AccountPicker
                    className="flex-1"
                    aria-label={`Line ${n} account`}
                    aria-invalid={(!!error && !line.accountId) || undefined}
                    placeholder="Search account… (F3 to add new)"
                    value={line.accountId}
                    filter={(a) => a.id !== bookAccountId}
                    onChange={(id) => onChange(line.key, { accountId: id })}
                    onPicked={() => focusCell(row, 2)}
                    onKeyDown={(e) => onCellKey(e, row, 1)}
                  />
                  <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
                </div>
              </td>
              <td className={td} data-cell={`${row}:2`}>
                <div className={cn(CELL_BOX, error && !!line.accountId && "outline-debit")}>
                  <AmountInput aria-label={`Line ${n} amount`} value={line.amount} onChange={(amount) => onChange(line.key, { amount })} onKeyDown={(e) => onCellKey(e, row, 2)} />
                </div>
              </td>
              <td className={td} data-cell={`${row}:3`}>
                <div className={CELL_BOX}>
                  <AmountInput aria-label={`Line ${n} TDS amount`} value={line.tds} onChange={(tds) => onChange(line.key, { tds })} onKeyDown={(e) => onCellKey(e, row, 3)} />
                </div>
              </td>
              <td className={td}>
                <output
                  aria-label={`Line ${n} net amount`}
                  className="block rounded-md bg-bg px-2.5 py-[7px] text-right text-[13px]/[normal] text-text outline outline-1 -outline-offset-1 outline-border"
                >
                  {formatIndian(netOf(line.amount, line.tds))}
                </output>
              </td>
              <td className={cn(td, "pr-4")} data-cell={`${row}:4`}>
                <div className={CELL_BOX}>
                  <input
                    type="text"
                    aria-label={`Line ${n} narration`}
                    placeholder="Add a note"
                    className="min-w-0 flex-1 bg-transparent text-[13px]/[normal] text-text outline-none placeholder:text-muted"
                    value={line.narration}
                    onChange={(e) => onChange(line.key, { narration: e.target.value })}
                    onKeyDown={(e) => onCellKey(e, row, LAST_COL)}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Remove line ${n}`}
                    title="Remove line (Ctrl + Del)"
                    className="-my-1 hidden shrink-0 cursor-pointer rounded p-1 text-muted group-focus-within:flex group-hover:flex hover:bg-debit-soft hover:text-debit"
                    onClick={() => onRemove(line.key)}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </div>
              </td>
            </tr>,
            error && (
              <tr key={`${line.key}-error`}>
                <td colSpan={6} className="border-b border-border px-4 pb-2 pl-[134px] text-[12px]/[normal] text-debit" role="alert">
                  {error}
                </td>
              </tr>
            ),
          ];
        })}
      </tbody>
    </table>
  );
}
