import type { Invoice, InvoiceKind } from "@fm/domain";
import { add, formatIndian } from "@fm/money";
import { useNavigate } from "@tanstack/react-router";
import { Ban, Pencil, Plus, Printer } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useCancelInvoice, useInvoices, useSeries } from "@/shared/api";
import { DateField, Field, SearchField } from "@/shared/forms";
import { formatDate, fyOf } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Card, cn, ConfirmDialog, Notice, useNotice } from "@/shared/ui";
import { stateName } from "./draft";
import { InvoicePrint } from "./InvoicePrint";

const COPY = {
  sales: { title: "Sales register", noun: "sales", add: "Add sales entry", party: "Customer" },
  purchase: { title: "Purchase register", noun: "purchase", add: "Add purchase entry", party: "Supplier" },
} as const;

const TH = "h-[36.5px] border-b border-border bg-bg py-0 text-[12px]/[normal] font-semibold text-muted whitespace-nowrap";
const TD = "h-[40.5px] border-b border-border py-0 text-[13px]/[normal]";

const taxLabel = (i: Invoice): string => (!i.totals.taxed ? "No GST" : i.totals.treatment === "inter_state" ? "IGST" : "CGST + SGST");

/** Register of sales or purchase invoices, in the look of the cash voucher list (design 04). */
export function InvoiceRegisterPage({ kind }: { kind: InvoiceKind }) {
  const copy = COPY[kind];
  const navigate = useNavigate();
  const workingDate = useSession((s) => s.workingDate);
  const invoices = useInvoices(kind);
  const series = useSeries();
  const cancelInvoice = useCancelInvoice();
  const fy = fyOf(workingDate);
  const [from, setFrom] = useState(fy.from);
  const [to, setTo] = useState(fy.to);
  const [text, setText] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelAsk, setCancelAsk] = useState(false);
  const [notice, showNotice] = useNotice();
  const wrap = useRef<HTMLDivElement>(null);

  const rangeError = from > to ? "From date is after To date" : null;
  const rows = useMemo(() => {
    const q = text.trim().toLowerCase();
    return invoices
      .filter((i) => i.date >= from && i.date <= to && (!q || i.partyName.toLowerCase().includes(q) || i.invoiceNo.toLowerCase().includes(q)))
      .sort((a, b) => a.date.localeCompare(b.date) || a.series.localeCompare(b.series) || a.number - b.number);
  }, [invoices, from, to, text]);
  const selected = rows.find((i) => i.id === selectedId);
  const posted = rows.filter((i) => i.status === "posted");
  const sum = (pick: (i: Invoice) => string) => add(...posted.map(pick));
  const cancelledCount = rows.length - posted.length;
  const nextNo = series.invoices[kind].map((s) => `${s.prefix} / ${s.next}`).join(" · ");

  const open = (i: Invoice) => void navigate({ to: `/${kind}/${i.id}` });
  const add_ = () => void navigate({ to: `/${kind}` });
  const printSelected = () => {
    if (!selected) return showNotice("Select an invoice first");
    window.print();
  };
  const askCancel = () => {
    if (!selected) return showNotice("Select an invoice first");
    if (selected.status === "cancelled") return showNotice(`${selected.invoiceNo} is already cancelled`);
    setCancelAsk(true);
  };

  // F3: new invoice. The page's key wins over the global F3 (quick cash entry).
  useHotkeys({ F3: add_, F11: printSelected }, !cancelAsk);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const index = rows.findIndex((r) => r.id === selectedId);
    const go = (n: number) => {
      const row = rows[Math.max(0, Math.min(rows.length - 1, n))];
      if (row) {
        e.preventDefault();
        setSelectedId(row.id);
        // Keyboard moves keep the row in view (a mouse click must not scroll the table under the pointer).
        requestAnimationFrame(() => wrap.current?.querySelector('tr[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }));
      }
    };
    if (e.key === "ArrowDown") go(index + 1);
    else if (e.key === "ArrowUp") go(index < 0 ? rows.length - 1 : index - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(rows.length - 1);
    else if (e.key === "Enter" && selected) {
      e.preventDefault();
      open(selected);
    }
  };

  const hint = selected
    ? `${selected.invoiceNo} selected · ${selected.partyName} · ₹ ${formatIndian(selected.totals.billAmount)}${selected.status === "cancelled" ? " · cancelled" : ""}`
    : "Select an invoice to open, print or cancel it (Enter opens)";

  return (
    <div className="flex h-full min-h-[520px] flex-col gap-5 px-8 py-7">
      <header className="flex w-full shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">{copy.title}</h1>
          <p className="truncate text-[14px]/[normal] text-muted">
            All {copy.noun} invoices of this firm · {invoices.length} in the books · Next no. {nextNo}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <Button size="sm" variant="primary" icon={<Plus className="size-[15px]" aria-hidden />} kbd="F3" onClick={add_}>
            {copy.add}
          </Button>
        </div>
      </header>

      <div className="flex w-full shrink-0 flex-wrap items-end gap-3">
        <Field wrap label="From date" className="w-40">
          <DateField aria-label="From date" value={from} onChange={setFrom} />
        </Field>
        <Field wrap label="To date" className="w-40">
          <DateField aria-label="To date" value={to} onChange={setTo} />
        </Field>
        <Field wrap label={copy.party} className="w-[260px]">
          <SearchField label={`Filter by ${copy.party.toLowerCase()} or invoice no.`} size="lg" placeholder={`${copy.party} or invoice no.`} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        {rangeError && (
          <p role="alert" className="pb-[9px] text-[13px]/[normal] text-debit">
            {rangeError}
          </p>
        )}
      </div>

      <Card as="section" aria-label={copy.title} className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <div className="flex w-full shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3">
          <p className="min-w-0 truncate text-[12px]/[normal] text-muted">{hint}</p>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" icon={<Pencil className="size-[15px]" aria-hidden />} onClick={() => (selected ? open(selected) : showNotice("Select an invoice first"))}>
              Open
            </Button>
            <Button size="sm" icon={<Printer className="size-[15px]" aria-hidden />} kbd="F11" onClick={printSelected}>
              Print
            </Button>
            <Button size="sm" variant="danger" icon={<Ban className="size-[15px]" aria-hidden />} onClick={askCancel}>
              Cancel
            </Button>
          </div>
        </div>
        <div
          ref={wrap}
          tabIndex={0}
          onKeyDown={onKeyDown}
          aria-label={`${copy.title}. Use the arrow keys to select an invoice, Enter to open it.`}
          className="min-h-0 w-full flex-1 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary/50"
        >
          <table className="w-full min-w-[1040px] table-fixed border-separate border-spacing-0 text-left">
            <colgroup>
              <col className="w-[100px]" />
              <col className="w-[96px]" />
              <col />
              <col className="w-[190px]" />
              <col className="w-[128px]" />
              <col className="w-[112px]" />
              <col className="w-[132px]" />
              <col className="w-[96px]" />
            </colgroup>
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col" className={cn(TH, "pl-4")}>Date</th>
                <th scope="col" className={TH}>Invoice no.</th>
                <th scope="col" className={TH}>Party</th>
                <th scope="col" className={TH}>Place of supply / tax</th>
                <th scope="col" className={cn(TH, "pr-3 text-right")}>Taxable value</th>
                <th scope="col" className={cn(TH, "pr-3 text-right")}>Tax</th>
                <th scope="col" className={cn(TH, "pr-3 text-right")}>Bill amount</th>
                <th scope="col" className={cn(TH, "pr-4")}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const cancelled = i.status === "cancelled";
                const on = i.id === selectedId;
                const strike = cancelled && "text-muted line-through";
                return (
                  <tr key={i.id} aria-selected={on} className={cn("cursor-pointer", on ? "bg-primary-soft" : "hover:bg-bg")} onClick={() => setSelectedId(i.id)} onDoubleClick={() => open(i)}>
                    <td className={cn(TD, "pl-4 text-text", strike)}>{formatDate(i.date)}</td>
                    <td className={cn(TD, "text-text", strike)}>{i.invoiceNo}</td>
                    <td className={cn(TD, "truncate pr-3 text-text", strike)} title={i.partyName}>
                      {i.partyName}
                    </td>
                    <td className={cn(TD, "truncate pr-2 text-muted")}>
                      {stateName(i.draft.placeOfSupply)} · {taxLabel(i)}
                    </td>
                    <td className={cn(TD, "pr-3 text-right text-text", strike)}>{formatIndian(i.totals.taxableValue)}</td>
                    <td className={cn(TD, "pr-3 text-right text-text", strike)}>{formatIndian(i.totals.taxTotal)}</td>
                    <td className={cn(TD, "pr-3 text-right font-medium text-text", strike)}>₹ {formatIndian(i.totals.billAmount)}</td>
                    <td className={cn(TD, "pr-4")}>
                      <span className={cn("inline-block rounded px-1.5 py-0.5 align-middle text-[11px]/[normal] font-semibold", cancelled ? "bg-debit-soft text-debit" : "bg-credit-soft text-credit")}>
                        {cancelled ? "Cancelled" : "Posted"}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[13px]/[normal] text-muted">
                    {rangeError ?? `No ${copy.noun} invoices between ${formatDate(from)} and ${formatDate(to)}${text ? ` matching "${text}"` : ""}`}
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="sticky bottom-0 z-10">
                <tr data-totals-row>
                  <td colSpan={4} className="h-[40.5px] border-t border-border bg-bg pl-4 text-[13px]/[normal] font-semibold text-text">
                    Total ({posted.length} {posted.length === 1 ? "invoice" : "invoices"}
                    {cancelledCount > 0 ? `, ${cancelledCount} cancelled left out` : ""})
                  </td>
                  <td className="h-[40.5px] border-t border-border bg-bg pr-3 text-right text-[13px]/[normal] font-semibold text-text">{formatIndian(sum((i) => i.totals.taxableValue))}</td>
                  <td className="h-[40.5px] border-t border-border bg-bg pr-3 text-right text-[13px]/[normal] font-semibold text-text">{formatIndian(sum((i) => i.totals.taxTotal))}</td>
                  <td className="h-[40.5px] border-t border-border bg-bg pr-3 text-right text-[13px]/[normal] font-semibold text-text">₹ {formatIndian(sum((i) => i.totals.billAmount))}</td>
                  <td className="h-[40.5px] border-t border-border bg-bg" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      {selected && <InvoicePrint invoice={selected} />}
      {cancelAsk && selected && (
        <ConfirmDialog
          title={`Cancel invoice ${selected.invoiceNo}?`}
          confirmLabel="Cancel invoice"
          cancelLabel="Keep invoice"
          danger
          onClose={() => setCancelAsk(false)}
          onConfirm={() => {
            setCancelAsk(false);
            void cancelInvoice.mutateAsync(selected.id).then(() => showNotice(`${selected.invoiceNo} cancelled`));
          }}
        >
          The invoice stays in the register marked as cancelled, keeps its number, and is left out of the totals, balances and stock. This cannot be undone.
        </ConfirmDialog>
      )}
      <Notice notice={notice} />
    </div>
  );
}
