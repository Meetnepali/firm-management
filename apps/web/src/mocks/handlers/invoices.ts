import { ApiError, computeInvoice, invoiceNo, invoiceTotals, validateInvoice, type FieldErrors, type Invoice, type InvoiceDraft, type InvoiceListQuery, type InvoiceSaveRequest, type VoucherRevision } from "@fm/domain";
import { booksOf, commit, currentUserName } from "../db";
import { accountOf } from "../ledger";
import type { FirmBooks } from "../types";
import { invoiceSeriesKey } from "./lookups";

const revision = (action: VoucherRevision["action"], note?: string): VoucherRevision => ({ at: new Date().toISOString(), action, by: currentUserName(), ...(note ? { note } : {}) });

export function list(firmId: string, query: InvoiceListQuery = {}): Invoice[] {
  return booksOf(firmId).invoices.filter((i) => !query.kind || i.kind === query.kind);
}

function find(books: FirmBooks, id: string): Invoice {
  const invoice = books.invoices.find((i) => i.id === id);
  if (!invoice) throw new ApiError("NOT_FOUND", `Invoice "${id}" does not exist`);
  return invoice;
}

export const get = (firmId: string, id: string): Invoice => find(booksOf(firmId), id);

const fail = (errors: FieldErrors): never => {
  throw new ApiError("VALIDATION", Object.values(errors)[0] ?? "Check the invoice.", errors);
};

/**
 * Save an invoice. The server drops rows without a product, validates, assigns the next number when
 * none is given (or checks the given one is free in its series), recomputes the totals and stores them
 * with the document. From then on the invoice posts to the ledger and moves stock.
 */
export function save(firmId: string, request: InvoiceSaveRequest): Invoice {
  const books = booksOf(firmId);
  const { kind } = request;
  const existing = request.id ? find(books, request.id) : undefined;
  if (existing && existing.kind !== kind) throw new ApiError("CONFLICT", `${existing.invoiceNo} is a ${existing.kind} invoice`);

  const series = request.draft.series.trim();
  const key = invoiceSeriesKey(kind, series);
  const typed = request.draft.number.trim();
  const draft: InvoiceDraft = {
    ...request.draft,
    series,
    number: typed === "" ? String(existing?.number ?? books.series.invoices[key] ?? 1) : typed,
    items: request.draft.items.filter((i) => i.productId),
  };

  const errors: FieldErrors = { ...validateInvoice(draft) };
  if (!series) errors.series = "Choose a series";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) errors.date = "Enter the invoice date";
  if (draft.partyId && !accountOf(books, draft.partyId)) errors.party = "This party does not exist";
  if (!accountOf(books, draft.ledgerAccountId)) errors.ledgerAccountId = kind === "sales" ? "Choose the sales account" : "Choose the purchase account";
  if (!errors.items && draft.items.some((i) => !books.products.some((p) => p.id === i.productId))) errors.items = "One of the items is not in the product master";
  if (Object.keys(errors).length) fail(errors);

  const number = Number(draft.number);
  const no = invoiceNo(series, number);
  if (books.invoices.some((i) => i !== existing && i.kind === kind && i.series === series && i.number === number)) {
    throw new ApiError("DUPLICATE_NUMBER", `${no} already exists. Use the next free number, ${series} / ${books.series.invoices[key] ?? 1}.`, { number: `${no} already exists` });
  }

  const party = accountOf(books, draft.partyId)!;
  const head = { kind, series, number, invoiceNo: no, date: draft.date, partyId: party.id, partyName: party.name, draft, totals: invoiceTotals(computeInvoice(draft, kind, books.stateCode)) };
  let invoice: Invoice;
  if (existing) {
    invoice = { ...existing, ...head, version: existing.version + 1, revisions: [...existing.revisions, revision("modified", `Version ${existing.version + 1}`)] };
    books.invoices[books.invoices.indexOf(existing)] = invoice;
  } else {
    let id = `${kind}-${series}-${number}`;
    for (let n = 2; books.invoices.some((i) => i.id === id); n++) id = `${kind}-${series}-${number}-${n}`;
    invoice = { id, ...head, status: "posted", version: 1, revisions: [revision("created")] };
    books.invoices.push(invoice);
  }
  books.series.invoices[key] = Math.max(books.series.invoices[key] ?? 1, number + 1);
  commit();
  return invoice;
}

/** A cancelled invoice keeps its number but posts nothing and moves no stock. */
export function cancel(firmId: string, id: string): Invoice {
  const books = booksOf(firmId);
  const invoice = find(books, id);
  if (invoice.status !== "cancelled") {
    invoice.status = "cancelled";
    invoice.version += 1;
    invoice.revisions.push(revision("cancelled"));
    commit();
  }
  return invoice;
}
