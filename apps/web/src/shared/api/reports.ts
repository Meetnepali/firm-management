import type { AsOnQuery, BookLedgerQuery, LedgerQuery, OutstandingQuery, PeriodQuery } from "@fm/domain";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { keys } from "./keys";

/**
 * Reports take parameters that change while the user works the filters, so these hooks use `useQuery`
 * with `placeholderData: keepPreviousData`: the previous result stays on screen until the new one
 * arrives (`isPlaceholderData` is true meanwhile) and nothing suspends. `data` is undefined only on
 * the very first load.
 */

export const ledgerQuery = (firmId: string, query: LedgerQuery) => queryOptions({ queryKey: keys.ledger(firmId, query), queryFn: () => api.reports.ledger(firmId, query) });
export const trialBalanceQuery = (firmId: string, query: Partial<AsOnQuery> = {}) =>
  queryOptions({ queryKey: keys.trialBalance(firmId, query.asOn ?? null), queryFn: () => api.reports.trialBalance(firmId, query) });
export const profitAndLossQuery = (firmId: string, query: PeriodQuery) => queryOptions({ queryKey: keys.profitAndLoss(firmId, query), queryFn: () => api.reports.profitAndLoss(firmId, query) });
export const balanceSheetQuery = (firmId: string, query: AsOnQuery) => queryOptions({ queryKey: keys.balanceSheet(firmId, query), queryFn: () => api.reports.balanceSheet(firmId, query) });
export const outstandingQuery = (firmId: string, query: OutstandingQuery) => queryOptions({ queryKey: keys.outstanding(firmId, query), queryFn: () => api.reports.outstanding(firmId, query) });

/** Ledger of one account for a date range: opening, entries with running balance, closing. Pass `null` while no account is chosen. */
export const useLedger = (query: LedgerQuery | null) => {
  const firmId = useFirmId();
  return useQuery({ ...ledgerQuery(firmId, query ?? { accountId: "", from: "", to: "" }), enabled: query !== null, placeholderData: keepPreviousData });
};

/** Debit and credit balance of every account, optionally as on a date. */
export const useTrialBalance = (query: Partial<AsOnQuery> = {}) => useQuery({ ...trialBalanceQuery(useFirmId(), query), placeholderData: keepPreviousData });

/** Profit & Loss for a period, as a two-sided statement with the net profit. */
export const useProfitAndLoss = (query: PeriodQuery) => useQuery({ ...profitAndLossQuery(useFirmId(), query), placeholderData: keepPreviousData });

/** Balance sheet as on a date, as a two-sided statement. */
export const useBalanceSheet = (query: AsOnQuery) => useQuery({ ...balanceSheetQuery(useFirmId(), query), placeholderData: keepPreviousData });

/** Party-wise receivables (or payables with `side: "payable"`) with ageing buckets and the open bills. */
export const useOutstanding = (query: OutstandingQuery) => useQuery({ ...outstandingQuery(useFirmId(), query), placeholderData: keepPreviousData });

/** Day book: every document of the range in date order with its Dr/Cr lines. */
export const useDayBook = (query: PeriodQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.dayBook(firmId, query), queryFn: () => api.reports.dayBook(firmId, query), placeholderData: keepPreviousData });
};

/** Cash book or bank book: the ledger of a cash / bank account with receipts, payments and running balance. */
export const useBookLedger = (query: BookLedgerQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.bookLedger(firmId, query), queryFn: () => api.reports.bookLedger(firmId, query), placeholderData: keepPreviousData });
};

/** GSTR-1 (outward supplies) for a period. */
export const useGstr1 = (query: PeriodQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.gstr1(firmId, query), queryFn: () => api.reports.gstr1(firmId, query), placeholderData: keepPreviousData });
};

/** GSTR-3B summary for a period: output tax, input tax credit, net payable. */
export const useGstr3b = (query: PeriodQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.gstr3b(firmId, query), queryFn: () => api.reports.gstr3b(firmId, query), placeholderData: keepPreviousData });
};

/** HSN summary of outward supplies for a period. */
export const useHsnSummary = (query: PeriodQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.hsnSummary(firmId, query), queryFn: () => api.reports.hsnSummary(firmId, query), placeholderData: keepPreviousData });
};

/** TDS deducted on payments in a period, voucher-wise and party-wise. */
export const useTdsReport = (query: PeriodQuery) => {
  const firmId = useFirmId();
  return useQuery({ queryKey: keys.tds(firmId, query), queryFn: () => api.reports.tds(firmId, query), placeholderData: keepPreviousData });
};
