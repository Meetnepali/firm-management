import * as accounts from "./handlers/accounts";
import * as analytics from "./handlers/analytics";
import * as auth from "./handlers/auth";
import * as dashboard from "./handlers/dashboard";
import * as firms from "./handlers/firms";
import * as invoices from "./handlers/invoices";
import * as lookups from "./handlers/lookups";
import * as products from "./handlers/products";
import * as reports from "./handlers/reports";
import * as settings from "./handlers/settings";
import * as vouchers from "./handlers/vouchers";

/**
 * `mockApi`: the in-browser stand-in for the server. It implements the `ApiClient` contract of
 * `shared/api/contract.ts` (checked where `shared/api/client.ts` assigns it).
 *
 * Like a real API every method is async, takes and returns copies (never a reference into the
 * database) and can be slowed down with `VITE_MOCK_LATENCY_MS` to see loading states.
 */

const LATENCY_MS = Number(import.meta.env.VITE_MOCK_LATENCY_MS ?? 0) || 0;

const wait = (): Promise<void> => (LATENCY_MS > 0 ? new Promise((resolve) => setTimeout(resolve, LATENCY_MS)) : Promise.resolve());

const copy = <T>(value: T): T => (value === undefined ? value : structuredClone(value));

/** Turn a synchronous handler into an API method. */
const endpoint =
  <A extends unknown[], R>(handler: (...args: A) => R) =>
  async (...args: A): Promise<R> => {
    await wait();
    return copy(handler(...(copy(args) as A)));
  };

export const mockApi = {
  auth: { login: endpoint(auth.login), logout: endpoint(auth.logout) },
  firms: { list: endpoint(firms.list), get: endpoint(firms.get), create: endpoint(firms.create) },
  accounts: { list: endpoint(accounts.list), get: endpoint(accounts.get), create: endpoint(accounts.create), update: endpoint(accounts.update) },
  products: { list: endpoint(products.list), get: endpoint(products.get), create: endpoint(products.create), update: endpoint(products.update) },
  lookups: { get: endpoint(lookups.get) },
  series: { next: endpoint(lookups.nextNumbers) },
  vouchers: {
    list: endpoint(vouchers.list),
    get: endpoint(vouchers.get),
    save: endpoint(vouchers.save),
    cancel: endpoint(vouchers.cancel),
    remove: endpoint(vouchers.remove),
    setAudited: endpoint(vouchers.setAudited),
  },
  invoices: { list: endpoint(invoices.list), get: endpoint(invoices.get), save: endpoint(invoices.save), cancel: endpoint(invoices.cancel) },
  dashboard: { get: endpoint(dashboard.get) },
  reports: {
    ledger: endpoint(reports.ledger),
    trialBalance: endpoint(reports.trialBalance),
    profitAndLoss: endpoint(reports.profitAndLoss),
    balanceSheet: endpoint(reports.balanceSheet),
    outstanding: endpoint(reports.outstanding),
    dayBook: endpoint(reports.dayBook),
    bookLedger: endpoint(reports.bookLedger),
    gstr1: endpoint(reports.gstr1),
    gstr3b: endpoint(reports.gstr3b),
    hsnSummary: endpoint(reports.hsnSummary),
    tds: endpoint(reports.tds),
  },
  analytics: { stockFacts: endpoint(analytics.stockFacts), listViews: endpoint(analytics.listViews), saveView: endpoint(analytics.saveView), deleteView: endpoint(analytics.deleteView) },
  settings: { licence: endpoint(settings.licence), resetDemoData: endpoint(settings.resetDemoData) },
};

export type MockApi = typeof mockApi;
