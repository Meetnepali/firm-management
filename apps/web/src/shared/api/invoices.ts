import type { Invoice, InvoiceKind, InvoiceSaveRequest } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { invalidateFirm } from "./invalidate";
import { keys } from "./keys";

export const invoicesQuery = (firmId: string, kind?: InvoiceKind) => queryOptions({ queryKey: keys.invoiceList(firmId, kind ?? null), queryFn: () => api.invoices.list(firmId, kind ? { kind } : {}) });

/** Sales or purchase invoices (both when no kind is given), cancelled ones included, in entry order. */
export const useInvoices = (kind?: InvoiceKind): Invoice[] => useSuspenseQuery(invoicesQuery(useFirmId(), kind)).data;

/** One invoice with its draft and totals; undefined for an unknown or empty id (a new invoice). */
export const useInvoice = (kind: InvoiceKind, id: string | null | undefined): Invoice | undefined =>
  useSuspenseQuery({ ...invoicesQuery(useFirmId(), kind), select: (invoices: Invoice[]) => invoices.find((i) => i.id === id) }).data;

export const saveInvoiceMutation = (firmId: string) => ({
  mutationFn: (request: InvoiceSaveRequest) => api.invoices.save(firmId, request),
  onSuccess: () => invalidateFirm(firmId),
});

export const cancelInvoiceMutation = (firmId: string) => ({ mutationFn: (id: string) => api.invoices.cancel(firmId, id), onSuccess: () => invalidateFirm(firmId) });

/**
 * Save an invoice: `{ kind, draft }` creates, `{ id, kind, draft }` modifies. The server recomputes the
 * totals and assigns the number when `draft.number` is empty. Rejects with an `ApiError`: code
 * `DUPLICATE_NUMBER` when the number is taken, `VALIDATION` with `fields.party` / `items` / `number` otherwise.
 */
export const useSaveInvoice = () => useMutation(saveInvoiceMutation(useFirmId()));

/** Cancel an invoice: it keeps its number but posts nothing and moves no stock. */
export const useCancelInvoice = () => useMutation(cancelInvoiceMutation(useFirmId()));
