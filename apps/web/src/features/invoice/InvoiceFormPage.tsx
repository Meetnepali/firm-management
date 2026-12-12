import {
  computeInvoice,
  isApiError,
  validateInvoice,
  type Account,
  type ChargeRow,
  type EwayBill,
  type Invoice,
  type InvoiceDraft,
  type InvoiceErrors,
  type InvoiceKind,
  type ItemRow,
  type Product,
} from "@fm/domain";
import { dec, formatINR } from "@fm/money";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, CircleCheck, ClipboardList, FilePen, FileStack, FileText, Truck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { nextInvoiceNumber, useAccounts, useCancelInvoice, useInvoice, useInvoices, useLookups, useProducts, useSaveInvoice, useSeries } from "@/shared/api";
import { DateField, Field, fieldBox, Select } from "@/shared/forms";
import { weekdayOf } from "@/shared/lib/dates";
import { AccountPicker } from "@/shared/pickers";
import { useSession } from "@/shared/session/store";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Card, cn, ConfirmDialog, EmptyState, focusRing, linkClass, Notice, notAvailable, useNotice, type NoticeTone } from "@/shared/ui";
import { BillSummary } from "./BillSummary";
import { addressesOf, blankDraft, chargeAccountById, defaultEway, isParty, newId, partyStateCode, STATE_OPTIONS, stateName, withTrailingBlank } from "./draft";
import { ChargesGrid } from "./ChargesGrid";
import { EwayBillDialog } from "./EwayBillDialog";
import { InvoicePrint } from "./InvoicePrint";
import { ItemGrid } from "./ItemGrid";
import { PartyPanel } from "./PartyPanel";
import { sampleApplies, sampleEway, sampleSalesDraft } from "./sample";

const WORDING = {
  sales: { noun: "sales", title: "Add sales entry", ledgerLabel: "Sales A/c", partyPlaceholder: "Search customer…", saved: "Sales invoice" },
  purchase: { noun: "purchase", title: "Add purchase entry", ledgerLabel: "Purchase A/c", partyPlaceholder: "Search supplier…", saved: "Purchase invoice" },
} as const;

const sentenceCase = (s: string): string => s.charAt(0) + s.slice(1).toLowerCase();

/**
 * Designs 07 (+08): sales / purchase invoice entry. `/sales` is a new invoice; `/sales/$invoiceId` opens a saved one
 * (modify, cancel; a cancelled invoice is read-only).
 */
export function InvoiceFormPage({ kind, invoiceId }: { kind: InvoiceKind; invoiceId?: string }) {
  const invoice = useInvoice(kind, invoiceId ?? null);
  if (invoiceId && !invoice) {
    return (
      <div className="flex min-h-full flex-col gap-5 px-8 py-7">
        <EmptyState icon={FileText} title="Invoice not found" action={<Button onClick={() => window.history.back()}>Go back</Button>}>
          There is no {kind} invoice with this id in the books of this firm. It may belong to another firm, or demo data was reset.
        </EmptyState>
      </div>
    );
  }
  return <InvoiceForm key={`${kind}:${invoice?.id ?? "new"}`} kind={kind} invoice={invoice} />;
}

type LeaveTarget = "back" | "register";

function InvoiceForm({ kind, invoice }: { kind: InvoiceKind; invoice: Invoice | undefined }) {
  const navigate = useNavigate();
  const lookups = useLookups();
  const accounts = useAccounts();
  const products = useProducts();
  const invoices = useInvoices(kind);
  const series = useSeries();
  const workingDate = useSession((s) => s.workingDate);
  const saveInvoice = useSaveInvoice();
  const cancelInvoice = useCancelInvoice();
  const w = WORDING[kind];
  const registerPath = `/${kind}/register`;
  const firmStateCode = lookups.firmStateCode;
  const readOnly = invoice?.status === "cancelled";

  // New sales entry: the design's sample invoice until AD / 209 exists, afterwards a blank one with the next number.
  const [initial] = useState(() => {
    if (invoice) return { draft: { ...invoice.draft, items: withTrailingBlank(kind, invoice.draft.items) }, sample: false };
    if (kind === "sales" && sampleApplies(lookups, accounts, products, invoices)) return { draft: sampleSalesDraft(lookups), sample: true };
    const prefix = lookups.invoiceSeries[kind][0] ?? "";
    return { draft: blankDraft(kind, prefix, nextInvoiceNumber(series, kind, prefix), workingDate, lookups), sample: false };
  });
  const [draft, setDraft] = useState<InvoiceDraft>(initial.draft);
  const [pristine, setPristine] = useState<InvoiceDraft>(initial.draft);
  const [ewaySeed, setEwaySeed] = useState<EwayBill | null>(initial.sample ? sampleEway(lookups) : null);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<InvoiceErrors>({});
  const [ewayOpen, setEwayOpen] = useState(false);
  const [leaveTo, setLeaveTo] = useState<LeaveTarget | null>(null);
  const [printAsk, setPrintAsk] = useState(false);
  const [cancelAsk, setCancelAsk] = useState(false);
  const [printing, setPrinting] = useState<Invoice | null>(null);
  const [notice, showNotice, dismissNotice] = useNotice();

  const rootRef = useRef<HTMLDivElement>(null);
  const ewayButtonRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const seriesRef = useRef(series);
  seriesRef.current = series;

  const party: Account | undefined = accounts.find((a) => a.id === draft.partyId);
  const addresses = useMemo(() => addressesOf(party, firmStateCode), [party, firmStateCode]);
  const computed = useMemo(() => computeInvoice(draft, kind, firmStateCode, lookups), [draft, kind, firmStateCode, lookups]);
  const invoiceNo = `${draft.series} / ${draft.number}`;
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(pristine), [draft, pristine]);
  const busy = saveInvoice.isPending || cancelInvoice.isPending;

  const errors: InvoiceErrors = { ...(attempted ? validateInvoice(draft) : {}), ...serverErrors };
  useEffect(() => setServerErrors({}), [draft]);

  const update = (patch: Partial<InvoiceDraft>) => setDraft((d) => ({ ...d, ...patch }));
  /** A saved invoice stays on screen longer than a "not available" note. */
  const say = (tone: NoticeTone, text: string) => showNotice(text, { tone, ms: tone === "success" ? 8000 : 4000 });
  const stub = (what: string) => say("info", notAvailable(what));
  const focusIn = (selector: string) => setTimeout(() => rootRef.current?.querySelector<HTMLElement>(selector)?.focus());

  // A blank entry starts on the invoice number; the sample invoice and a saved one are left as they are.
  useEffect(() => {
    if (!initial.sample && !invoice) rootRef.current?.querySelector<HTMLElement>("[data-invoice-number]")?.focus();
  }, [initial.sample, invoice]);

  /* ----- header ----- */

  const changeSeries = (prefix: string) => update({ series: prefix, number: String(nextInvoiceNumber(series, kind, prefix)) });

  const changeParty = (partyId: string | null, account: Account | undefined) => {
    const address = addressesOf(account, firmStateCode)[0];
    setDraft((prev) => ({
      ...prev,
      partyId,
      shippingAddress: address?.label ?? "",
      placeOfSupply: address?.stateCode ?? partyStateCode(account) ?? prev.placeOfSupply,
    }));
  };

  const changeShipping = (label: string) => {
    const address = addresses.find((a) => a.label === label);
    update({ shippingAddress: label, ...(address ? { placeOfSupply: address.stateCode } : {}) });
  };

  /* ----- items ----- */

  const changeItem = (rowId: string, patch: Partial<ItemRow>) =>
    setDraft((d) => ({
      ...d,
      items: d.items.map((item) => {
        if (item.id !== rowId) return item;
        const next = { ...item, ...patch };
        // Bags × bag size fills the quantity (1,400 bags × 25 kg = 35,000 kg).
        const bagSize = products.find((p) => p.id === item.productId)?.bagSize;
        if (patch.bags !== undefined && patch.bags !== "" && bagSize) next.quantity = dec(patch.bags).times(bagSize).toString();
        return next;
      }),
    }));

  const pickProduct = (rowId: string, product: Product) =>
    setDraft((d) => ({
      ...d,
      gstRate: product.gstRate,
      items: withTrailingBlank(
        kind,
        d.items.map((item) =>
          item.id === rowId
            ? { ...item, productId: product.id, classification: product.classification, unit: product.unit, rate: kind === "sales" ? product.salesRate : product.purchaseRate, bags: "", quantity: "" }
            : item,
        ),
      ),
    }));

  const removeItem = (rowId: string) => {
    const index = latest.current.items.findIndex((i) => i.id === rowId);
    setDraft((d) => ({ ...d, items: withTrailingBlank(kind, d.items.filter((i) => i.id !== rowId)) }));
    focusIn(`[data-item-grid] tbody tr:nth-child(${index + 1}) [data-cell]`);
  };

  /* ----- charges ----- */

  const changeCharge = (rowId: string, patch: Partial<ChargeRow>) =>
    setDraft((d) => ({ ...d, charges: d.charges.map((c) => (c.id === rowId ? { ...c, ...patch } : c)) }));

  const addCharge = () => {
    const used = new Set(latest.current.charges.map((c) => c.accountId));
    const account = lookups.chargeAccounts.find((c) => !used.has(c.id)) ?? chargeAccountById(lookups.chargeAccounts, "loading");
    const row: ChargeRow = { id: newId("charge"), accountId: account.id, sign: account.defaultSign, mode: account.defaultMode, value: "0" };
    setDraft((d) => ({ ...d, charges: [...d.charges, row] }));
    focusIn(`[data-charges-grid] tr[data-row-id="${row.id}"] [data-cell]`);
  };

  const removeCharge = (rowId: string) => {
    setDraft((d) => ({ ...d, charges: d.charges.filter((c) => c.id !== rowId) }));
    focusIn("[data-charges-grid] [data-cell]");
  };

  /** Ctrl+Delete: remove the grid row that has the focus. */
  const removeFocusedRow = () => {
    if (readOnly) return;
    const row = document.activeElement?.closest<HTMLElement>("tr[data-row-id]");
    const rowId = row?.dataset.rowId;
    if (!row || !rowId) return;
    if (row.closest("[data-item-grid]")) {
      if (latest.current.items.find((i) => i.id === rowId)?.productId) removeItem(rowId);
    } else if (row.closest("[data-charges-grid]")) removeCharge(rowId);
  };

  /* ----- save / print / cancel / close ----- */

  /** Validates, saves through the API and resets the form; resolves to the saved invoice, or null when something must be fixed. */
  const persist = async (): Promise<Invoice | null> => {
    // Commit a field that is still being typed (the date box commits on blur).
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((resolve) => setTimeout(resolve));
    const d = latest.current;
    const found = validateInvoice(d);
    const fixFirst = (e: InvoiceErrors) => {
      // Focus the first thing to fix; for items, the first missing quantity or rate.
      const positive = (v: string) => v !== "" && !dec(v === "." ? "0" : v).isZero();
      const badRow = d.items.findIndex((i) => i.productId && !(positive(i.quantity) && positive(i.rate)));
      const badCell = badRow < 0 ? "[data-cell]" : `tbody tr:nth-child(${badRow + 1}) [aria-label^="${positive(d.items[badRow]!.quantity) ? "Rate" : "Quantity"}"]`;
      focusIn(e.number ? "[data-invoice-number]" : e.party ? "[data-party-field] input" : `[data-item-grid] ${badCell}`);
    };
    if (found.party || found.items || found.number) {
      setAttempted(true);
      fixFirst(found);
      return null;
    }
    try {
      const saved = await saveInvoice.mutateAsync({ id: invoice?.id, kind, draft: d });
      const total = formatINR(saved.totals.billAmount);
      setAttempted(false);
      setFocusedRowId(null);
      if (invoice) {
        const next = { ...saved.draft, items: withTrailingBlank(kind, saved.draft.items) };
        setDraft(next);
        setPristine(next);
        say("success", `${w.saved} ${saved.invoiceNo} saved · ${total}.`);
      } else {
        await new Promise((resolve) => setTimeout(resolve)); // let the refreshed series reach this component
        const next = blankDraft(kind, saved.series, nextInvoiceNumber(seriesRef.current, kind, saved.series), saved.date, lookups);
        setDraft(next);
        setPristine(next);
        setEwaySeed(null);
        say("success", `${w.saved} ${saved.invoiceNo} saved · ${total}. Ready for ${next.series} / ${next.number}.`);
        focusIn("[data-party-field] input");
      }
      return saved;
    } catch (e) {
      if (!isApiError(e)) throw e;
      const fields: InvoiceErrors = { party: e.fields?.party, items: e.fields?.items, number: e.fields?.number };
      setServerErrors(fields);
      if (fields.party || fields.items || fields.number) fixFirst(fields);
      else say("info", e.message);
      return null;
    }
  };

  const save = () => {
    if (readOnly || busy) return;
    void persist();
  };

  const printSaved = (saved: Invoice) => {
    setPrinting(saved);
    // Wait for the print layout of that invoice to be in the page.
    setTimeout(() => {
      window.print();
      setPrinting(null);
    }, 50);
  };

  const requestPrint = () => {
    if (invoice && !dirty) printSaved(invoice);
    else setPrintAsk(true);
  };

  const confirmCancel = async () => {
    if (!invoice) return;
    setCancelAsk(false);
    await cancelInvoice.mutateAsync(invoice.id);
    say("success", `${invoice.invoiceNo} cancelled. It keeps its number and no longer counts in the books.`);
  };

  const leave = (to: LeaveTarget) => void navigate({ to: to === "register" || invoice ? registerPath : "/dashboard" });
  const requestLeave = (to: LeaveTarget) => (dirty && !readOnly ? setLeaveTo(to) : leave(to));

  const closeEway = () => {
    setEwayOpen(false);
    setTimeout(() => ewayButtonRef.current?.focus());
  };

  const modalOpen = ewayOpen || leaveTo !== null || printAsk || cancelAsk;
  useHotkeys(
    {
      F2: save,
      F8: () => requestLeave("register"),
      F11: requestPrint,
      "Ctrl+Delete": removeFocusedRow,
      Escape: () => requestLeave("back"),
    },
    !modalOpen,
  );

  const invoiceType = lookups.invoiceTypes.find((t) => t.id === draft.invoiceTypeId) ?? lookups.invoiceTypes[0];
  const taxText = !computed.taxed ? "No GST will be applied" : computed.treatment === "inter_state" ? "Integrated tax (IGST) will be applied" : "CGST + SGST will be applied";
  const title = invoice ? `${readOnly ? "View" : "Modify"} ${w.noun} entry` : w.title;

  return (
    <div ref={rootRef} className="relative flex min-h-full flex-col gap-[18px] px-8 py-7">
      <header className="flex w-full shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-4">
            <h1 className="text-[24px]/[normal] font-semibold whitespace-nowrap text-text">
              {title}&nbsp; · &nbsp;{invoiceNo}
            </h1>
            <button type="button" aria-keyshortcuts="F8" className={cn(linkClass, "inline-flex cursor-pointer items-center gap-1.5 text-[13px]/[normal] font-medium")} onClick={() => requestLeave("register")}>
              <FileText aria-hidden className="size-[14px]" />
              Register <span className="text-[11px] font-normal text-muted">F8</span>
            </button>
            {invoice && !readOnly && (
              <button type="button" disabled={busy} className={cn(focusRing, "cursor-pointer rounded text-[13px]/[normal] font-medium text-debit hover:underline disabled:opacity-50")} onClick={() => setCancelAsk(true)}>
                Cancel invoice
              </button>
            )}
          </div>
          <p data-tax-banner aria-live="polite" className="text-[14px]/[normal] text-muted">
            {readOnly && <span className="mr-2 rounded bg-debit-soft px-1.5 py-0.5 text-[12px]/[normal] font-semibold text-debit">Cancelled</span>}
            {sentenceCase(invoiceType?.name ?? "")} · Place of supply {stateName(draft.placeOfSupply)} → {taxText}
          </p>
        </div>
        <div className="relative flex shrink-0 items-center gap-2">
          <Button ref={ewayButtonRef} size="sm" disabled={readOnly} aria-haspopup="dialog" icon={<Truck aria-hidden className="size-[15px]" />} onClick={() => setEwayOpen(true)}>
            E-Way Bill
          </Button>
          <Button size="sm" disabled={readOnly} icon={<ClipboardList aria-hidden className="size-[15px]" />} onClick={() => stub("Selecting orders")}>
            Select orders
          </Button>
          <Button size="sm" disabled={readOnly} icon={<FilePen aria-hidden className="size-[15px]" />} onClick={() => stub("Selecting a quotation")}>
            Select quotation
          </Button>
          <Button size="sm" disabled={readOnly} icon={<FileStack aria-hidden className="size-[15px]" />} onClick={() => stub("Selecting challans")}>
            Select challans
          </Button>
          {draft.eway && (
            <p data-eway-added className="absolute top-full left-0 mt-1 inline-flex items-center gap-1 text-[12px]/[normal] font-medium whitespace-nowrap text-credit">
              <CircleCheck aria-hidden className="size-[13px]" />
              E-Way Bill details added
            </p>
          )}
        </div>
      </header>

      <Notice variant="banner" notice={notice} onDismiss={dismissNotice} />

      <div className="flex min-h-0 w-full flex-1 items-stretch gap-[18px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[18px]">
          <fieldset disabled={readOnly} className="contents">
            <Card className="flex w-full flex-col gap-3.5 p-[18px]">
              <div className="flex w-full flex-wrap items-start gap-3.5">
                <div role="group" aria-labelledby="invoice-no-label" className="flex w-[140px] shrink-0 flex-col gap-1.5">
                  <span id="invoice-no-label" className="text-[12px]/[normal] font-medium text-muted">
                    Invoice no.
                  </span>
                  <span className={cn(fieldBox, "relative gap-1", errors.number && "outline-debit")}>
                    <select
                      aria-label="Invoice series"
                      className="cursor-pointer appearance-none bg-transparent text-[13px]/[normal] text-text outline-none [field-sizing:content]"
                      value={draft.series}
                      onChange={(e) => changeSeries(e.target.value)}
                    >
                      {[...new Set([...lookups.invoiceSeries[kind], draft.series])].map((prefix) => (
                        <option key={prefix}>{prefix}</option>
                      ))}
                    </select>
                    <span className="text-[13px]/[normal] text-text">/</span>
                    <input
                      data-invoice-number
                      aria-label="Invoice number"
                      aria-invalid={Boolean(errors.number)}
                      inputMode="numeric"
                      autoComplete="off"
                      className="min-w-0 flex-1 bg-transparent text-[13px]/[normal] text-text outline-none"
                      value={draft.number}
                      onChange={(e) => /^\d{0,7}$/.test(e.target.value) && update({ number: e.target.value })}
                    />
                    <ChevronDown aria-hidden className="pointer-events-none size-[15px] shrink-0 text-muted" />
                  </span>
                  {errors.number && (
                    <span role="alert" className="text-[12px]/[normal] text-debit">
                      {errors.number}
                    </span>
                  )}
                </div>
                <Field label="Invoice date" className="w-[170px] shrink-0">
                  <DateField variant="invoice" revertInvalid value={draft.date} onChange={(date) => update({ date })} suffix={`· ${weekdayOf(draft.date, "short")}`} />
                </Field>
                <Field label="Payment" className="w-[120px] shrink-0">
                  <Select value={draft.payment} onChange={(e) => update({ payment: e.target.value as InvoiceDraft["payment"] })}>
                    <option>Debit</option>
                    <option>Cash</option>
                  </Select>
                </Field>
                <Field label="Invoice type" className="min-w-[130px] flex-1">
                  <Select value={draft.invoiceTypeId} onChange={(e) => update({ invoiceTypeId: e.target.value })}>
                    {lookups.invoiceTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={w.ledgerLabel} className="min-w-[130px] flex-1">
                  <Select value={draft.ledgerAccountId} onChange={(e) => update({ ledgerAccountId: e.target.value })}>
                    {lookups.ledgerAccounts[kind].map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="flex w-full flex-wrap items-start gap-3.5">
                <Field wrap label="Party" error={errors.party} className="min-w-[200px] flex-1">
                  <span data-party-field className={cn(fieldBox, errors.party && "outline-debit")}>
                    <AccountPicker
                      value={draft.partyId}
                      onChange={changeParty}
                      filter={isParty}
                      placeholder={w.partyPlaceholder}
                      disabled={readOnly}
                      className="min-w-0 flex-1 text-[13px]/[normal]"
                    />
                    <ChevronDown aria-hidden className="pointer-events-none size-[15px] shrink-0 text-muted" />
                  </span>
                </Field>
                <Field label="Shipping address" className="min-w-[200px] flex-1">
                  <Select value={draft.shippingAddress} disabled={addresses.length === 0} onChange={(e) => changeShipping(e.target.value)}>
                    {addresses.length === 0 && <option value="">Choose a party first</option>}
                    {!addresses.some((a) => a.label === draft.shippingAddress) && draft.shippingAddress && <option>{draft.shippingAddress}</option>}
                    {addresses.map((a) => (
                      <option key={a.label}>{a.label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Place of supply" className="w-[160px] shrink-0">
                  <Select value={draft.placeOfSupply} onChange={(e) => update({ placeOfSupply: e.target.value })}>
                    {STATE_OPTIONS.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Card>

            <Card className="w-full overflow-hidden">
              <ItemGrid
                kind={kind}
                items={draft.items}
                lines={computed.lines}
                focusedRowId={focusedRowId}
                onFocusRow={setFocusedRowId}
                onChange={changeItem}
                onPickProduct={pickProduct}
                onRemove={removeItem}
                onNewProduct={() => stub("Creating a new product (F3)")}
                onExit={() => focusIn("[data-charges-grid] [data-cell]")}
                error={errors.items}
              />
            </Card>

            <Card className="w-full flex-1 overflow-hidden">
              <ChargesGrid
                taxes={computed.taxes}
                charges={computed.charges}
                gstRate={draft.gstRate}
                onGstRateChange={(gstRate) => update({ gstRate })}
                onChange={changeCharge}
                onAdd={addCharge}
                onRemove={removeCharge}
                onExit={() => saveRef.current?.focus()}
              />
            </Card>
          </fieldset>
        </div>

        <aside className="flex w-[280px] shrink-0 flex-col gap-[18px]">
          <PartyPanel kind={kind} party={party} />
          <BillSummary computed={computed} saveRef={saveRef} onSave={save} onPrint={requestPrint} readOnly={readOnly || busy} onStub={stub} />
        </aside>
      </div>

      {printing ? <InvoicePrint invoice={printing} /> : invoice ? <InvoicePrint invoice={invoice} /> : null}

      {ewayOpen && (
        <EwayBillDialog
          subtitle={`Invoice ${invoiceNo}${party ? ` · ${party.shortName ?? party.name}` : ""}`}
          initial={draft.eway ?? ewaySeed ?? defaultEway(draft, lookups)}
          onSave={(eway) => {
            update({ eway });
            closeEway();
          }}
          onClose={closeEway}
        />
      )}
      {leaveTo && (
        <ConfirmDialog variant="plain" dismissOnBackdrop={false} title="Discard this entry?" confirmLabel="Discard and leave" cancelLabel="Keep editing" onConfirm={() => leave(leaveTo)} onClose={() => setLeaveTo(null)}>
          {invoiceNo} has changes that are not saved. Leaving now will lose them.
        </ConfirmDialog>
      )}
      {printAsk && (
        <ConfirmDialog
          variant="plain"
          dismissOnBackdrop={false}
          title="Save before printing?"
          confirmLabel="Save and print"
          cancelLabel="Not now"
          onConfirm={() => {
            setPrintAsk(false);
            void persist().then((saved) => saved && printSaved(saved));
          }}
          onClose={() => setPrintAsk(false)}
        >
          The invoice is printed from the saved books. Save {invoiceNo} now, then print it?
        </ConfirmDialog>
      )}
      {cancelAsk && invoice && (
        <ConfirmDialog variant="plain" danger title={`Cancel invoice ${invoice.invoiceNo}?`} confirmLabel="Cancel invoice" cancelLabel="Keep invoice" onConfirm={() => void confirmCancel()} onClose={() => setCancelAsk(false)}>
          The invoice stays in the register marked as cancelled and keeps its number, but its sales, tax, party balance and stock effects are reversed. This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
