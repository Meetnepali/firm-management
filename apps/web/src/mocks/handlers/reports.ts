import type { AsOnQuery, BalanceSheet, BookLedger, BookLedgerQuery, DayBook, Gstr1, Gstr3b, HsnSummary, TdsReport, Ledger, LedgerQuery, Outstanding, OutstandingQuery, PeriodQuery, ProfitAndLoss, TrialBalance } from "@fm/domain";
import { booksOf } from "../db";
import { accountLedger, outstanding as outstandingOf, trialBalance as trialBalanceOf } from "../ledger";
import { bookLedger as bookLedgerOf } from "../reports/bookLedger";
import { dayBook as dayBookOf } from "../reports/dayBook";
import * as gst from "../reports/gst";
import { tdsReport } from "../reports/tds";
import * as statements from "../statements";

export const ledger = (firmId: string, query: LedgerQuery): Ledger => accountLedger(booksOf(firmId), query.accountId, query.from, query.to);

export const trialBalance = (firmId: string, query: Partial<AsOnQuery> = {}): TrialBalance => trialBalanceOf(booksOf(firmId), query.asOn);

export const profitAndLoss = (firmId: string, query: PeriodQuery): ProfitAndLoss => statements.profitAndLoss(booksOf(firmId), query.from, query.to);

export const balanceSheet = (firmId: string, query: AsOnQuery): BalanceSheet => statements.balanceSheet(booksOf(firmId), query.asOn);

export const outstanding = (firmId: string, query: OutstandingQuery): Outstanding => outstandingOf(booksOf(firmId), query.asOn, query.side ?? "receivable");

export const dayBook = (firmId: string, query: PeriodQuery): DayBook => dayBookOf(booksOf(firmId), query.from, query.to);

export const bookLedger = (firmId: string, query: BookLedgerQuery): BookLedger => bookLedgerOf(booksOf(firmId), query);

export const gstr1 = (firmId: string, query: PeriodQuery): Gstr1 => gst.gstr1(booksOf(firmId), query.from, query.to);

export const gstr3b = (firmId: string, query: PeriodQuery): Gstr3b => gst.gstr3b(booksOf(firmId), query.from, query.to);

export const hsnSummary = (firmId: string, query: PeriodQuery): HsnSummary => gst.hsnSummary(booksOf(firmId), query.from, query.to);

export const tds = (firmId: string, query: PeriodQuery): TdsReport => tdsReport(booksOf(firmId), query.from, query.to);
