import type { Book, BookConfig, InvoiceKind, Lookups, SeriesNumbers } from "@fm/domain";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { keys } from "./keys";

export const lookupsQuery = (firmId: string) => queryOptions({ queryKey: keys.lookups(firmId), queryFn: () => api.lookups.get(firmId) });
export const seriesQuery = (firmId: string) => queryOptions({ queryKey: keys.series(firmId), queryFn: () => api.series.next(firmId) });

/** Option lists and configuration of the voucher and invoice forms (books, payment modes, units, invoice types, charge and ledger accounts, series, transporters, e-way bill lists). */
export const useLookups = (): Lookups => useSuspenseQuery(lookupsQuery(useFirmId())).data;

/** Number series and book account of the cash or bank book. */
export const useBookConfig = (book: Book): BookConfig => useLookups().books[book];

/** Next free number of every voucher and invoice series. */
export const useSeries = (): SeriesNumbers => useSuspenseQuery(seriesQuery(useFirmId())).data;

/** "Next voucher no." of the cash or bank book. */
export const useNextVoucherNumber = (book: Book): number => {
  const series = useSeries();
  return series.vouchers[useBookConfig(book).series];
};

/** Next free number of one invoice series (1 for a series that has no invoice yet). */
export const nextInvoiceNumber = (series: SeriesNumbers, kind: InvoiceKind, prefix: string): number => series.invoices[kind].find((s) => s.prefix === prefix)?.next ?? 1;

export const useNextInvoiceNumber = (kind: InvoiceKind, prefix: string): number => nextInvoiceNumber(useSeries(), kind, prefix);
