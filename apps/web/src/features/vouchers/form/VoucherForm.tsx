import { linesBalance, sideTotal, voucherNo, type PaymentMode, type Voucher, type VoucherType } from "@fm/domain";
import { formatIndian } from "@fm/money";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, ChevronRight, ImagePlus, Plus, Printer, X } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useAccount, useAccountBalance, useAccounts, useFirm, useLookups, useNextVoucherNumber, useSaveVoucher } from "@/shared/api";
import { Checkbox, DateField, Field, Select, TextInput } from "@/shared/forms";
import { weekdayOf } from "@/shared/lib/dates";
import { formatBalance, formatBookBalance } from "@/shared/lib/format";
import { useSession } from "@/shared/session/store";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Card, cn, linkClass, Notice, useNotice } from "@/shared/ui";
import type { BookInfo } from "../books";
import { PrintVoucher } from "../components/PrintVoucher";
import { TotalsBar } from "../components/TotalsBar";
import { readSaveError } from "../errors";
import { LeaveDialog, useLeaveGuard } from "../leaveGuard";
import { useVoucherList } from "../store";
import { LinesGrid } from "./LinesGrid";
import { blankLine, defaultSide, hasErrors, isBlankLine, modelFromVoucher, netLines, newModel, previewVoucher, toDraft, validate, type FormErrors, type FormModel, type LineDraft } from "./model";

interface VoucherFormProps {
  cfg: BookInfo;
  /** Voucher being modified. */
  editing?: Voucher;
  /** Voucher whose contents pre-fill a new one. */
  copyOf?: Voucher;
}

const NO_ERRORS: FormErrors = { lines: {}, form: [] };

/** 05 · Add Cash Entry (form): also Modify / Copy, and the same form for the bank book. */
export function VoucherForm({ cfg, editing, copyOf }: VoucherFormProps) {
  const navigate = useNavigate();
  const workingDate = useSession((s) => s.workingDate);
  const nextNumber = useNextVoucherNumber(cfg.book);
  const bookBalance = useAccountBalance(cfg.bookAccountId);
  const { paymentModes, defaultPaymentMode } = useLookups();
  const accounts = useAccounts();
  const firm = useFirm();
  const saveVoucher = useSaveVoucher();

  const [initial] = useState<FormModel>(() =>
    editing ? modelFromVoucher(editing, defaultPaymentMode) : copyOf ? modelFromVoucher(copyOf, defaultPaymentMode, { date: workingDate }) : newModel(workingDate, defaultPaymentMode),
  );
  const [model, setModel] = useState<FormModel>(initial);
  const [dateValid, setDateValid] = useState(true);
  const [activeKey, setActiveKey] = useState<string | null>(initial.lines[0]?.key ?? null);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<{ errs: FormErrors; model: FormModel | null }>({ errs: NO_ERRORS, model: null });
  const [saving, setSaving] = useState(false);
  const [notice, showNotice] = useNotice();
  const root = useRef<HTMLDivElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);

  // A copy is unsaved work from the start; otherwise compare with what the form opened with.
  const dirty = !!copyOf || JSON.stringify(model) !== JSON.stringify(initial);
  const clientErrors = useMemo(() => (tried ? validate(model, dateValid) : NO_ERRORS), [tried, model, dateValid]);
  // The server's messages stay until the user changes something.
  const errors = serverErrors.model === model ? serverErrors.errs : clientErrors;
  const guard = useLeaveGuard(dirty && !saving);

  const patch = (p: Partial<FormModel>) => setModel((m) => ({ ...m, ...p }));
  const patchLine = (key: string, p: Partial<LineDraft>) => setModel((m) => ({ ...m, lines: m.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) }));
  const addLine = () => setModel((m) => ({ ...m, lines: [...m.lines, blankLine(m.type)] }));

  const removeLine = (key: string) => {
    const index = model.lines.findIndex((l) => l.key === key);
    if (index < 0) return;
    const rest = model.lines.filter((l) => l.key !== key);
    const lines = rest.length > 0 ? rest : [blankLine(model.type)];
    const next = lines[Math.min(index, lines.length - 1)];
    patch({ lines });
    setActiveKey(next?.key ?? null);
    // Keep the keyboard in the grid: focus the line that took the removed one's place.
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-cell="${Math.min(index, lines.length - 1)}:1"] input`)?.focus());
  };

  const setType = (type: VoucherType) =>
    // Lines the user has not touched follow the voucher type (Payment → Dr, Receipt → Cr).
    setModel((m) => ({ ...m, type, lines: m.lines.map((l) => (isBlankLine(l) ? { ...l, drCr: defaultSide(type) } : l)) }));

  const toList = () => void navigate({ to: cfg.listPath });

  const close = toList;

  // Latest values for save(), which runs a tick after blurring the field being typed in.
  const latest = useRef({ model, dateValid });
  latest.current = { model, dateValid };

  const save = () => {
    // Commit a date still being typed (blur completes short forms like 17/11) before validating.
    if (document.activeElement instanceof HTMLElement && root.current?.contains(document.activeElement)) document.activeElement.blur();
    window.setTimeout(() => {
      const { model: m, dateValid: valid } = latest.current;
      const found = validate(m, valid);
      if (hasErrors(found)) {
        setTried(true);
        const firstBad = m.lines.findIndex((l) => found.lines[l.key]);
        const cell = firstBad >= 0 ? `[data-cell="${firstBad}:${m.lines[firstBad]?.accountId ? 2 : 1}"] input` : found.form.length > 0 && !valid ? 'input[aria-label="Voucher date"]' : '[data-cell="0:1"] input';
        root.current?.querySelector<HTMLElement>(cell)?.focus();
        return;
      }
      setServerErrors({ errs: NO_ERRORS, model: null });
      setSaving(true);
      const draft = toDraft(m, cfg);
      const filled = m.lines.filter((l) => !isBlankLine(l));
      saveVoucher
        .mutateAsync({ id: editing?.id, draft })
        .then((saved) => {
          // Make sure the saved voucher is visible and selected back on the list.
          useVoucherList.getState().reveal(cfg.book, saved, { from: workingDate, to: workingDate, type: "all" });
          guard.allowLeave();
          toList();
        })
        .catch((e: unknown) => {
          setSaving(false);
          // Show the server's messages on the line / field they are about.
          const { message, placed } = readSaveError(e);
          const found: FormErrors = { lines: {}, form: [] };
          for (const p of placed) {
            const line = p.line == null ? undefined : filled[p.line];
            if (line) found.lines[line.key] = p.message;
            else if (!found.form.includes(p.message)) found.form.push(p.message);
          }
          if (!hasErrors(found)) found.form.push(message);
          setServerErrors({ errs: found, model: m });
        });
    }, 0);
  };

  const print = () => {
    if (model.lines.every(isBlankLine)) return showNotice("Add a line with an account and an amount to print");
    window.print();
  };

  useHotkeys(
    {
      F2: save,
      F11: print,
      Escape: close,
      "Ctrl+Delete": () => activeKey && removeLine(activeKey),
    },
  );

  /** Enter walks the header fields like Tab, then drops into the first line. */
  const enterTo = (selector: string) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    root.current?.querySelector<HTMLElement>(selector)?.focus();
  };
  const FIRST_LINE = '[data-cell="0:0"] select';

  const net = netLines(model.lines);
  const balance = linesBalance(net);
  const activeLine = model.lines.find((l) => l.key === activeKey);
  const partyBalance = useAccountBalance(activeLine?.accountId);
  const accountOf = (id: string | undefined) => accounts.find((a) => a.id === id);

  const number = editing ? editing.number : nextNumber;
  const verb = editing ? "Modify" : "Add";
  const bookAccount = useAccount(cfg.bookAccountId);

  return (
    <div ref={root} className="flex h-full min-h-[600px] flex-col gap-5 px-8 py-7">
      <header className="flex w-full shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px]/[normal] text-muted">
            <Link to={cfg.listPath} className="hover:text-text hover:underline">
              {cfg.title}
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span aria-current="page">{editing ? "Modify" : copyOf ? `New · copy of ${voucherNo(copyOf.series, copyOf.number)}` : "New"}</span>
          </nav>
          <h1 className="truncate text-[24px]/[normal] font-semibold text-text">
            {verb} {cfg.noun} entry&nbsp; ·&nbsp; {voucherNo(cfg.series, number)}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <Button size="lg" icon={<X className="size-[15px]" aria-hidden />} onClick={close}>
            Close
          </Button>
          <Button size="lg" icon={<Printer className="size-[15px]" aria-hidden />} aria-keyshortcuts="F11" onClick={print}>
            Print&nbsp; F11
          </Button>
          <Button size="lg" variant="primary" ref={saveButton} icon={<Check className="size-[15px]" aria-hidden />} aria-keyshortcuts="F2" onClick={save}>
            Save&nbsp; F2
          </Button>
        </div>
      </header>

      <Card as="section" aria-label="Voucher details" className="flex w-full shrink-0 flex-col gap-4 p-5">
        <div className="flex w-full flex-wrap items-end gap-4">
          <div className="flex w-[200px] flex-col gap-1.5">
            <span id="vno-label" className="text-[12px]/[normal] font-medium text-muted">
              Voucher no.
            </span>
            <div className="flex w-full gap-1.5">
              <Select snapChevron aria-label="Voucher series" boxClassName="w-16 shrink-0" value={cfg.series} onChange={() => undefined}>
                <option value={cfg.series}>{cfg.series}</option>
              </Select>
              <input
                readOnly
                tabIndex={-1}
                aria-labelledby="vno-label"
                title={editing ? "Voucher number" : "Preview: the final number is assigned when the voucher is saved"}
                className="min-w-0 flex-1 rounded-lg bg-bg px-3 py-[9px] text-[13px]/[normal] text-text outline outline-1 -outline-offset-1 outline-border"
                value={number}
              />
            </div>
          </div>
          <Field wrap label="Voucher date" className="min-w-[190px] flex-1">
            <DateField
              autoFocus
              aria-label="Voucher date"
              value={model.date}
              onChange={(date) => patch({ date })}
              onValidity={setDateValid}
              onKeyDown={enterTo("#voucher-type")}
              suffix={dateValid ? `·  ${weekdayOf(model.date)}` : undefined}
            />
          </Field>
          <Field wrap label="Voucher type" className="min-w-[150px] flex-1">
            <Select snapChevron id="voucher-type" value={model.type} onChange={(e) => setType(e.target.value as VoucherType)} onKeyDown={enterTo(FIRST_LINE)}>
              <option value="payment">Payment</option>
              <option value="receipt">Receipt</option>
            </Select>
          </Field>
          <Field wrap label="Book name" className="min-w-[150px] flex-1">
            <Select snapChevron value={cfg.bookAccountId} onChange={() => undefined} onKeyDown={enterTo(FIRST_LINE)}>
              <option value={cfg.bookAccountId}>{bookAccount?.name}</option>
            </Select>
          </Field>
          <label className="flex shrink-0 cursor-pointer items-center gap-2 pb-2.5 text-[13px]/[normal] text-text">
            <Checkbox checked={model.reverseCharge} onChange={(e) => patch({ reverseCharge: e.target.checked })} onKeyDown={enterTo(FIRST_LINE)} />
            Reverse charge applicable?
          </label>
        </div>
        {cfg.hasPaymentDetails && (
          <div className="flex w-full flex-wrap items-end gap-4">
            <Field wrap label="Mode" className="w-[200px]">
              <Select snapChevron value={model.mode} onChange={(e) => patch({ mode: e.target.value as PaymentMode })} onKeyDown={enterTo("#instrument-no")}>
                {paymentModes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
            <Field wrap label={model.mode === "Cheque" ? "Chq. no." : "Reference no."} className="min-w-[190px] flex-1">
              <TextInput
                id="instrument-no"
                autoComplete="off"
                placeholder={model.mode === "Cheque" ? "Cheque number" : "UTR / transaction reference"}
                value={model.instrumentNo}
                onChange={(e) => patch({ instrumentNo: e.target.value })}
                onKeyDown={enterTo(FIRST_LINE)}
              />
            </Field>
            <Field wrap label={model.mode === "Cheque" ? "Chq. date" : "Instrument date"} className="min-w-[150px] flex-1">
              <DateField aria-label="Instrument date" value={model.instrumentDate} onChange={(instrumentDate) => patch({ instrumentDate })} onKeyDown={enterTo(FIRST_LINE)} />
            </Field>
            <div className="min-w-[150px] flex-1" aria-hidden />
          </div>
        )}
      </Card>

      <Card as="section" aria-label="Entry lines" className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-auto">
          <LinesGrid
            lines={model.lines}
            errors={errors.lines}
            bookAccountId={cfg.bookAccountId}
            onChange={patchLine}
            onActive={setActiveKey}
            onAddLine={addLine}
            onRemove={removeLine}
            onDone={() => saveButton.current?.focus()}
          />
          <div className="flex items-center gap-1.5 px-4 py-3">
            <button
              type="button"
              className={cn("inline-flex cursor-pointer items-center gap-1.5 text-[13px]/[normal] font-medium", linkClass)}
              onClick={addLine}
            >
              <Plus className="size-[15px]" aria-hidden />
              Add line
            </button>
            <span className="pl-2.5 text-[12px]/[normal] text-muted">Ctrl + Del removes a row</span>
          </div>
          {errors.form.length > 0 && (
            <ul role="alert" className="flex flex-col gap-1 px-4 pb-3 text-[13px]/[normal] text-debit">
              {errors.form.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
        <Attachment name={model.attachmentName} onChange={(attachmentName) => patch({ attachmentName })} />
      </Card>

      <TotalsBar
        items={[
          { label: "Party balance", value: formatBalance(partyBalance) },
          { label: "Total Cr", value: formatIndian(sideTotal(net, "Cr")), tone: "credit" },
          { label: "Total Dr", value: formatIndian(sideTotal(net, "Dr")), tone: "debit" },
          { label: "Balance", value: formatBalance(balance) },
          { label: "Current book balance", value: formatBookBalance(bookBalance) },
        ]}
      />

      <LeaveDialog guard={guard} title="Discard unsaved changes?">
        This voucher has changes that are not saved yet. Leaving now loses them.
      </LeaveDialog>
      <PrintVoucher voucher={previewVoucher(model, cfg, number, editing)} book={cfg} firm={firm} accountOf={accountOf} />
      <Notice notice={notice} />
    </div>
  );
}

/** Bill image: a real file input; the file stays in the browser (nothing is uploaded in this preview). */
function Attachment({ name, onChange }: { name: string | null; onChange: (name: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div className="flex w-full shrink-0 px-4 pb-4">
      <label
        className={cn(
          "flex flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-lg p-4 text-[13px]/[normal] text-muted outline-1 -outline-offset-1 outline-border outline-dashed focus-within:outline-2 focus-within:outline-primary hover:bg-bg",
          over && "bg-primary-soft",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const file = e.dataTransfer.files[0];
          if (file) onChange(file.name);
        }}
      >
        <ImagePlus className="size-[18px] shrink-0" aria-hidden />
        <input
          ref={input}
          type="file"
          accept="image/*,application/pdf"
          className="sr-only"
          aria-label="Attach bill image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onChange(file.name);
          }}
        />
        {name ? (
          <>
            <span className="min-w-0 truncate">
              Bill image: <span className="font-medium text-text">{name}</span> · kept in this browser only, not uploaded in this preview
            </span>
            <button
              type="button"
              className="shrink-0 cursor-pointer rounded px-1.5 py-0.5 font-medium text-debit hover:bg-debit-soft"
              onClick={(e) => {
                e.preventDefault();
                if (input.current) input.current.value = "";
                onChange(null);
              }}
            >
              Remove
            </button>
          </>
        ) : (
          <span>Attach bill image — no image added yet</span>
        )}
      </label>
    </div>
  );
}
