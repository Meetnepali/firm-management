import { billAmountInWords, computeInvoice, productDocumentName, type Invoice } from "@fm/domain";
import { formatIndian, isNegative, isZero } from "@fm/money";
import { Suspense } from "react";
import { createPortal } from "react-dom";
import { useAccounts, useFirm, useLookups, useProducts } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { addressesOf, partyStateCode, stateName } from "./draft";

/**
 * Print layout of a saved invoice: a GST tax invoice on one A4 portrait page.
 * It renders into a portal on <body>, invisible on screen; when the browser prints, the app (#root) is hidden and only this shows.
 */
const PRINT_CSS = `
@page { size: A4 portrait; margin: 10mm; }
@media screen { #invoice-print { display: none; } }
@media print {
  #root { display: none !important; }
  html, body { height: auto !important; background: #fff !important; }
  #invoice-print { display: block; width: 190mm; box-sizing: border-box; }
}
`;

const CELL = "border border-black px-1.5 py-1";
const num = "text-right tabular-nums";

/** Suspends on the firm list the first time: keep that away from the page that shows it. */
export function InvoicePrint({ invoice }: { invoice: Invoice }) {
  return (
    <Suspense fallback={null}>
      <PrintDocument invoice={invoice} />
    </Suspense>
  );
}

function PrintDocument({ invoice }: { invoice: Invoice }) {
  const firm = useFirm();
  const accounts = useAccounts();
  const products = useProducts();
  const lookups = useLookups();
  const { draft, kind } = invoice;
  const computed = computeInvoice(draft, kind, lookups.firmStateCode, lookups);
  const party = accounts.find((a) => a.id === invoice.partyId);
  const ship = addressesOf(party, lookups.firmStateCode).find((a) => a.label === draft.shippingAddress);
  const type = lookups.invoiceTypes.find((t) => t.id === draft.invoiceTypeId) ?? lookups.invoiceTypes[0];
  const title = `${kind === "purchase" ? "Purchase " : ""}${type?.name ?? "Tax Invoice"}`;
  const cancelled = invoice.status === "cancelled";
  const eway = draft.eway;
  const transporter = lookups.transporters.find((t) => t.id === eway?.transporterId);
  const partyState = partyStateCode(party) ?? draft.placeOfSupply;
  const billLabel = kind === "sales" ? "Bill to" : "Bill from (supplier)";
  const shipLabel = kind === "sales" ? "Ship to" : "Ship from";
  const charges = computed.charges.filter((c) => !isZero(c.amount));
  const signed = (v: string) => (isNegative(v) ? `−${formatIndian(v.replace("-", ""))}` : formatIndian(v));

  return createPortal(
    <div id="invoice-print" className="relative bg-white text-[12px]/[1.4] text-black">
      <style>{PRINT_CSS}</style>
      {cancelled && <div className="absolute inset-0 z-10 flex items-center justify-center text-[96px] font-bold tracking-widest text-red-600/20 -rotate-30">CANCELLED</div>}
      <header className="border border-black p-2 text-center">
        <p className="text-[18px]/[normal] font-bold uppercase">{title}</p>
      </header>
      <div className="grid grid-cols-[1.4fr_1fr] border-x border-black">
        <div className="border-r border-b border-black p-2">
          <p className="text-[15px]/[normal] font-bold">{firm?.legalName ?? firm?.name}</p>
          <p>{stateName(lookups.firmStateCode)} (state code {lookups.firmStateCode})</p>
          <p>
            <b>GSTIN:</b> {firm?.gstin}
          </p>
        </div>
        <dl className="border-b border-black p-2">
          <div className="flex justify-between">
            <dt>Invoice no.</dt>
            <dd className="font-bold">{invoice.invoiceNo}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Invoice date</dt>
            <dd className="font-bold">{formatDate(invoice.date)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Payment</dt>
            <dd>{draft.payment === "Cash" ? "Cash" : "On account"}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Place of supply</dt>
            <dd>
              {stateName(draft.placeOfSupply)} ({draft.placeOfSupply})
            </dd>
          </div>
        </dl>
      </div>
      <div className="grid grid-cols-2 border-x border-black">
        <div className="border-r border-b border-black p-2">
          <p className="text-[10px] font-semibold tracking-wide text-black/70 uppercase">{billLabel}</p>
          <p className="font-bold">{invoice.partyName}</p>
          {party && <p>{[party.city, party.state].filter(Boolean).join(", ") || "—"}</p>}
          <p>
            GSTIN: {party?.gstin ?? "Unregistered"} · State: {stateName(partyState)} ({partyState})
          </p>
        </div>
        <div className="border-b border-black p-2">
          <p className="text-[10px] font-semibold tracking-wide text-black/70 uppercase">{shipLabel}</p>
          <p className="font-bold">{invoice.partyName}</p>
          <p>{draft.shippingAddress || "Same as billing address"}</p>
          <p>
            GSTIN: {party?.gstin ?? "Unregistered"} · State: {stateName(ship?.stateCode ?? draft.placeOfSupply)} ({ship?.stateCode ?? draft.placeOfSupply})
          </p>
        </div>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-black/5">
            <th className={`${CELL} w-7`}>#</th>
            <th className={`${CELL} text-left`}>Description of goods</th>
            <th className={CELL}>HSN</th>
            <th className={`${CELL} ${num}`}>Bags</th>
            <th className={`${CELL} ${num}`}>Qty</th>
            <th className={CELL}>Unit</th>
            <th className={`${CELL} ${num}`}>Rate</th>
            <th className={`${CELL} ${num}`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {draft.items.map((item, i) => {
            const product = products.find((p) => p.id === item.productId);
            const amount = computed.lines[item.id]?.amount;
            return (
              <tr key={item.id}>
                <td className={`${CELL} text-center`}>{i + 1}</td>
                <td className={CELL}>
                  {product ? productDocumentName(product) : item.productId}
                  {item.side !== (kind === "sales" ? "Cr" : "Dr") && " (return)"}
                </td>
                <td className={`${CELL} text-center`}>{product?.hsn}</td>
                <td className={`${CELL} ${num}`}>{item.bags ? formatIndian(item.bags, 0) : ""}</td>
                <td className={`${CELL} ${num}`}>{formatIndian(item.quantity, 3).replace(/\.?0+$/, "")}</td>
                <td className={CELL}>{item.unit}</td>
                <td className={`${CELL} ${num}`}>{formatIndian(item.rate)}</td>
                <td className={`${CELL} ${num}`}>{amount ? signed(amount) : ""}</td>
              </tr>
            );
          })}
          <tr>
            <td className={CELL} colSpan={7}>
              <b>Sub total</b>
            </td>
            <td className={`${CELL} ${num}`}>{signed(computed.subTotal)}</td>
          </tr>
          {charges.map((c) => (
            <tr key={c.row.id}>
              <td className={CELL} colSpan={7}>
                {c.account.name}
                {c.row.mode === "percent" && ` @ ${c.row.value}%`}
              </td>
              <td className={`${CELL} ${num}`}>
                {c.row.sign === "-" ? "−" : ""}
                {formatIndian(c.amount)}
              </td>
            </tr>
          ))}
          <tr>
            <td className={CELL} colSpan={7}>
              <b>Taxable value</b>
            </td>
            <td className={`${CELL} ${num} font-bold`}>{signed(computed.taxableValue)}</td>
          </tr>
          {computed.taxes.map((t) => (
            <tr key={t.id}>
              <td className={CELL} colSpan={7}>
                {t.name} @ {t.rate}%
              </td>
              <td className={`${CELL} ${num}`}>{formatIndian(t.amount)}</td>
            </tr>
          ))}
          {!computed.taxed && (
            <tr>
              <td className={CELL} colSpan={8}>
                No GST is charged on this document.
              </td>
            </tr>
          )}
          <tr>
            <td className={CELL} colSpan={7}>
              Round off
            </td>
            <td className={`${CELL} ${num}`}>{signed(computed.roundOff)}</td>
          </tr>
          <tr className="bg-black/5 text-[13px]/[normal] font-bold">
            <td className={CELL} colSpan={7}>
              Bill amount
            </td>
            <td className={`${CELL} ${num}`}>₹ {formatIndian(computed.billAmount)}</td>
          </tr>
        </tbody>
      </table>
      <p className="border-x border-b border-black p-2">
        <b>Amount in words:</b> {billAmountInWords(invoice.totals.billAmount)}
      </p>

      {eway && (
        <div className="border-x border-b border-black p-2">
          <p className="font-semibold">E-way bill / transport details</p>
          <p>
            Transporter: {transporter?.name ?? "—"}
            {(eway.transportId || transporter?.transporterId) && ` (ID ${eway.transportId || transporter?.transporterId})`} · Mode: {eway.mode} · Vehicle: {[eway.vehicleNo1, eway.vehicleNo2].filter(Boolean).join(", ") || "—"} · L.R. no.:{" "}
            {eway.lrNo || "—"}
          </p>
          <p>
            Dispatch from: {eway.fromAddress} ({stateName(eway.dispatchState)}) → {stateName(eway.shipToState)} · Distance {eway.distanceKm} km · Document date {formatDate(eway.transDate)} · Removal {formatDate(eway.removalDate)}{" "}
            {eway.removalTime}
          </p>
        </div>
      )}

      <div className="grid grid-cols-[1.5fr_1fr] border-x border-b border-black">
        <div className="border-r border-black p-2">
          <p className="font-semibold">Terms &amp; conditions</p>
          <ol className="list-decimal pl-4">
            <li>Goods once sold will not be taken back or exchanged.</li>
            <li>Interest at 18% p.a. is charged on bills not paid by the due date{party?.paymentTerms ? ` (payment terms: ${party.paymentTerms})` : ""}.</li>
            <li>All disputes are subject to {stateName(lookups.firmStateCode)} jurisdiction.</li>
            <li>This is a computer generated invoice.</li>
          </ol>
        </div>
        <div className="flex min-h-[90px] flex-col justify-between p-2 text-right">
          <p>
            For <b>{firm?.legalName ?? firm?.name}</b>
          </p>
          <p>Authorised signatory</p>
        </div>
      </div>
      <p className="mt-6 text-right text-[10px]">Receiver&apos;s signature: ____________________</p>
    </div>,
    document.body,
  );
}
