import { netOf, voucherNo, type Book, type Voucher } from "@fm/domain";
import { add, formatIndian, sub } from "@fm/money";
import { useNavigate } from "@tanstack/react-router";
import { CalendarClock, Check, FileSpreadsheet } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useAccount, useAccountBalance, useCancelVoucher, useLookups, useNextVoucherNumber, useSaveVouchers } from "@/shared/api";
import { Select } from "@/shared/forms";
import { weekdayOf } from "@/shared/lib/dates";
import { formatBalance, formatBookBalance, isPositive } from "@/shared/lib/format";
import { useSession } from "@/shared/session/store";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Card, cn, ConfirmDialog, notAvailable, Notice, pillClass, useNotice } from "@/shared/ui";
import { TotalsBar } from "./components/TotalsBar";
import { useBook } from "./books";
import { readSaveError, messageOf } from "./errors";
import { LeaveDialog, useLeaveGuard } from "./leaveGuard";
import { QuickGrid, type QuickGridHandle } from "./quick/QuickGrid";
import { effectOf, markSaved, newRow, rowToDraft, stateOf, validateRow, type QuickRow, type RowError } from "./quick/rows";

type DialogState = { kind: "cancel-row"; key: string } | null;

/** Where the API's field names sit in the grid. */
const COL_OF: Record<string, RowError["col"]> = { date: "date", accountId: "account", amount: "amount", tdsAmount: "tds", type: "type", bookAccountId: "account", lines: "account" };

const BOX = "rounded-lg px-3 py-[9px] text-[13px]/[normal] text-text outline outline-1 -outline-offset-1 outline-border";
const LABEL = "text-[12px]/[normal] font-medium text-muted";

/** 06 · Bank Entry (quick): one grid row per voucher. The same grid serves the cash book (without mode / cheque columns). */
export function QuickEntryPage({ book }: { book: Book }) {
  const cfg = useBook(book);
  const bank = cfg.hasPaymentDetails;
  const navigate = useNavigate();
  const workingDate = useSession((s) => s.workingDate);
  const { paymentModes, defaultPaymentMode } = useLookups();
  const nextNumber = useNextVoucherNumber(book);
  const storedBalance = useAccountBalance(cfg.bookAccountId);
  const bookAccount = useAccount(cfg.bookAccountId);
  const saveVouchers = useSaveVouchers();
  const cancelVoucher = useCancelVoucher();

  // The bank grid opens on the design's sample row (Jagdish Amaliyar, NEFT); it counts as untouched until edited.
  const [rows, setRows] = useState<QuickRow[]>(() => [newRow(workingDate, defaultPaymentMode, undefined, bank ? { accountId: "jagdish-amaliyar" } : undefined)]);
  const [activeKey, setActiveKey] = useState<string | null>(() => rows[0]?.key ?? null);
  const [errors, setErrors] = useState<Record<string, RowError>>({});
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, showNotice] = useNotice();
  const invalidDates = useRef(new Set<string>());
  const grid = useRef<QuickGridHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(rows);
  latest.current = rows;

  const activeRow = rows.find((r) => r.key === activeKey) ?? rows[0];

  /** Saved rows keep their number; unsaved rows preview the next numbers of the series, in order. */
  const numbers = useMemo(() => {
    const map: Record<string, number> = {};
    let next = nextNumber;
    for (const r of rows) map[r.key] = r.number ?? next++;
    return map;
  }, [rows, nextNumber]);

  const change = (key: string, patch: Partial<QuickRow>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setErrors((e) => {
      if (!e[key]) return e;
      const { [key]: _gone, ...rest } = e;
      return rest;
    });
  };

  const appendRow = (): string => {
    const row = newRow(workingDate, defaultPaymentMode, latest.current[latest.current.length - 1]);
    latest.current = [...latest.current, row];
    setRows(latest.current);
    return row.key;
  };

  const dirtyRows = rows.filter((r) => stateOf(r) === "modified");

  const save = () => {
    const focused = document.activeElement instanceof HTMLElement && root.current?.contains(document.activeElement) ? document.activeElement : null;
    // Commit a date still being typed before validating.
    focused?.blur();
    window.setTimeout(() => {
      const current = latest.current;
      const modified = current.filter((r) => stateOf(r) === "modified");
      if (modified.length === 0) {
        focused?.focus();
        return showNotice("Nothing to save: no row has been changed");
      }
      const found: Record<string, RowError> = {};
      const valid: QuickRow[] = [];
      for (const r of modified) {
        const error = validateRow(r, invalidDates.current);
        if (error) found[r.key] = error;
        else valid.push(r);
      }
      const done = (saved: Voucher[], found: Record<string, RowError>) => {
        const byKey = new Map(valid.map((r, i) => [r.key, saved[i]]));
        let next = latest.current.map((r) => {
          const v = byKey.get(r.key);
          return v ? markSaved(r, v) : r;
        });
        const last = next[next.length - 1];
        // Always leave a blank row ready for the next voucher.
        if (!last || last.voucherId) next = [...next, newRow(workingDate, defaultPaymentMode, last)];
        latest.current = next;
        setRows(next);
        setErrors(found);
        const failed = Object.keys(found).length;
        const firstBad = current.find((r) => found[r.key]);
        if (firstBad) grid.current?.focusCell(firstBad.key, found[firstBad.key]?.col ?? "account");
        else focused?.focus();
        showNotice(
          [saved.length > 0 && `${saved.length} ${saved.length === 1 ? "voucher" : "vouchers"} saved`, failed > 0 && `${failed} ${failed === 1 ? "row" : "rows"} not saved (see below)`]
            .filter(Boolean)
            .join(" · "),
        );
      };
      if (valid.length === 0) return done([], found);
      saveVouchers
        .mutateAsync(valid.map((r) => ({ id: r.voucherId ?? undefined, draft: rowToDraft(r, cfg) })))
        .then((saved) => done(saved, found))
        .catch((e: unknown) => {
          // All or nothing: the API names the row (`items[n].`) and the field; nothing was saved.
          const { message, placed } = readSaveError(e);
          const fromApi: Record<string, RowError> = { ...found };
          for (const p of placed) {
            const row = valid[p.item];
            if (row && !fromApi[row.key]) fromApi[row.key] = { col: COL_OF[p.field] ?? "account", message: p.message.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase()) };
          }
          if (placed.length === 0) showNotice(message);
          else showNotice(`Nothing saved: ${message}`);
          setErrors(fromApi);
          const firstBad = current.find((r) => fromApi[r.key]);
          if (firstBad) grid.current?.focusCell(firstBad.key, fromApi[firstBad.key]?.col ?? "account");
        });
    }, 0);
  };

  const removeRow = (key: string) => {
    const index = rows.findIndex((r) => r.key === key);
    if (index < 0) return;
    const rest = rows.filter((r) => r.key !== key);
    const lastLeft = rest[rest.length - 1];
    // Always keep a blank row ready after the saved ones.
    const next = !lastLeft || lastLeft.voucherId ? [...rest, newRow(workingDate, defaultPaymentMode, lastLeft)] : rest;
    latest.current = next;
    setRows(next);
    const target = next[Math.min(index, next.length - 1)];
    if (target) {
      setActiveKey(target.key);
      grid.current?.focusCell(target.key, "account");
    }
  };

  const deleteActiveRow = () => {
    if (!activeRow) return;
    // A saved row is a posted voucher: it is cancelled (after confirmation), never silently dropped.
    if (activeRow.voucherId) setDialog({ kind: "cancel-row", key: activeRow.key });
    else removeRow(activeRow.key);
  };

  const toList = () => void navigate({ to: cfg.listPath });
  const guard = useLeaveGuard(dirtyRows.length > 0);

  useHotkeys({ F2: save, "Ctrl+Delete": deleteActiveRow, Escape: toList }, !dialog);

  // Header balance runs ahead of the stored one by everything typed but not yet saved.
  const pending = rows.reduce((acc, r) => (stateOf(r) === "modified" ? sub(add(acc, isPositive(netOf(r.amount, r.tds)) ? effectOf(r) : "0.00"), r.savedEffect) : acc), "0.00");
  const runningBalance = add(storedBalance, pending);

  const nets = rows.filter((r) => isPositive(r.amount)).map((r) => ({ type: r.type, net: netOf(r.amount, r.tds) }));
  const totalCr = add(...nets.filter((n) => n.type === "receipt").map((n) => n.net));
  const totalDr = add(...nets.filter((n) => n.type === "payment").map((n) => n.net));
  const partyBalance = useAccountBalance(activeRow?.accountId);
  const dialogRow = dialog?.kind === "cancel-row" ? rows.find((r) => r.key === dialog.key) : undefined;
  const errorList = rows.filter((r) => errors[r.key]);

  return (
    <div ref={root} className="flex h-full min-h-[600px] flex-col gap-5 px-8 py-7">
      <header className="flex w-full shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">{cfg.title}</h1>
          <p className="truncate text-[14px]/[normal] text-muted">Quick mode · one line per payment or receipt</p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {bank && (
            <>
              <Button size="lg" icon={<FileSpreadsheet className="size-[15px]" aria-hidden />} onClick={() => showNotice(notAvailable("Importing a bank statement"))}>
                Import bank statement (.xls)
              </Button>
              <Button size="lg" icon={<CalendarClock className="size-[15px]" aria-hidden />} onClick={() => showNotice(notAvailable("Selecting from post-dated cheques"))}>
                Select from PDC
              </Button>
            </>
          )}
          <Button size="lg" variant="primary" icon={<Check className="size-[15px]" aria-hidden />} aria-keyshortcuts="F2" onClick={save}>
            Save&nbsp; F2
          </Button>
        </div>
      </header>

      <Card as="section" aria-label="Book" className="flex w-full shrink-0 flex-wrap items-end gap-4 p-5">
        <div className="flex w-[200px] flex-col gap-1.5">
          <span id="start-no-label" className={LABEL}>
            Starting voucher no.
          </span>
          <div className="flex w-full gap-1.5">
            <Select snapChevron aria-label="Voucher series" boxClassName="w-16 shrink-0" value={cfg.series} onChange={() => undefined}>
              <option value={cfg.series}>{cfg.series}</option>
            </Select>
            <output aria-labelledby="start-no-label" title="Preview: final numbers are assigned when the rows are saved" className={cn(BOX, "min-w-0 flex-1 bg-bg")}>
              {nextNumber}
            </output>
          </div>
        </div>
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <span className={LABEL}>Book name</span>
          <Select snapChevron value={cfg.bookAccountId} onChange={() => undefined}>
            <option value={cfg.bookAccountId}>{bookAccount?.name}</option>
          </Select>
        </label>
        <div className="flex w-[200px] flex-col gap-1.5">
          <span id="run-balance-label" className={LABEL}>
            Balance
          </span>
          <output aria-labelledby="run-balance-label" title="Book balance including the rows not saved yet" className={cn(BOX, "truncate bg-surface")}>
            {formatBookBalance(runningBalance)}
          </output>
        </div>
        <div className="flex w-[120px] flex-col gap-1.5">
          <span id="day-label" className={LABEL}>
            Day
          </span>
          <output aria-labelledby="day-label" className={cn(BOX, "bg-surface")}>
            {activeRow ? weekdayOf(activeRow.date) : ""}
          </output>
        </div>
      </Card>

      <Card as="section" aria-label="Entries" className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-auto">
          <QuickGrid
            ref={grid}
            cfg={cfg}
            rows={rows}
            numbers={numbers}
            activeKey={activeKey}
            errors={errors}
            onChange={change}
            onActive={setActiveKey}
            onAppendRow={appendRow}
            onDateValidity={(key, col, valid) => {
              if (valid) invalidDates.current.delete(`${key}:${col}`);
              else invalidDates.current.add(`${key}:${col}`);
            }}
          />
        </div>
        {errorList.length > 0 && (
          <ul role="alert" className="flex shrink-0 flex-col gap-1 border-t border-border px-4 py-2 text-[12px]/[normal] text-debit">
            {errorList.map((r) => (
              <li key={r.key}>
                {voucherNo(cfg.series, numbers[r.key] ?? 0)} not saved: {errors[r.key]?.message}
              </li>
            ))}
          </ul>
        )}
        <div className="flex w-full shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-t border-border px-4 py-3 text-[12px]/[normal] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-credit-soft outline outline-1 -outline-offset-1 outline-border" aria-hidden />
            Saved voucher
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-debit-soft outline outline-1 -outline-offset-1 outline-border" aria-hidden />
            Modified but not saved
          </span>
          <span>Ctrl + Del removes a row</span>
          {bank && (
            <span className="flex items-center gap-1.5">
              Modes:
              {paymentModes.map((m) => {
                const on = activeRow?.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    tabIndex={-1}
                    aria-pressed={on}
                    title={`Set the current row's mode to ${m}`}
                    className={pillClass(on, "xs")}
                    // Keep the grid cell focused while clicking a chip.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => activeRow && change(activeRow.key, { mode: m })}
                  >
                    {m}
                  </button>
                );
              })}
            </span>
          )}
        </div>
      </Card>

      <TotalsBar
        items={[
          { label: "Party balance", value: formatBalance(partyBalance) },
          { label: "Total Cr", value: formatIndian(totalCr), tone: "credit" },
          { label: "Total Dr", value: formatIndian(totalDr), tone: "debit" },
          { label: "Balance", value: formatBalance(sub(totalDr, totalCr)) },
        ]}
      />

      {dialogRow?.voucherId && (
        <ConfirmDialog
          title={`Cancel voucher ${voucherNo(cfg.series, dialogRow.number ?? 0)}?`}
          confirmLabel="Cancel voucher"
          cancelLabel="Keep voucher"
          danger
          onClose={() => setDialog(null)}
          onConfirm={() => {
            const id = dialogRow.voucherId;
            const label = voucherNo(cfg.series, dialogRow.number ?? 0);
            setDialog(null);
            if (id)
              cancelVoucher.mutate(id, {
                onSuccess: () => {
                  removeRow(dialogRow.key);
                  showNotice(`${label} cancelled`);
                },
                onError: (e) => showNotice(messageOf(e, `${label} could not be cancelled`)),
              });
          }}
        >
          This row is a saved voucher. It will be marked as cancelled in the register (it keeps its number and audit trail) and removed from this grid.
        </ConfirmDialog>
      )}
      <LeaveDialog guard={guard} title="Leave without saving?">
        {dirtyRows.length} {dirtyRows.length === 1 ? "row has" : "rows have"} changes that are not saved yet. Press F2 to save them first.
      </LeaveDialog>
      <Notice notice={notice} />
    </div>
  );
}
