import type { VoucherDraft } from "@fm/domain";
import { MutationObserver, QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, test } from "vitest";
import { accountsQuery, dashboardQuery, dropFirmCache, dropOtherFirmsCache, firmsQuery, keys, ledgerQuery, queryClient, resetDemoData, saveInvoiceMutation, saveViewMutation, saveVoucherMutation, savedViewsQuery, seriesQuery, stockFactsQuery } from ".";

/** The query layer without React: keys, what a mutation invalidates, dropping a firm's cache, resetting the demo data. */

const FIRM = "adton";

beforeEach(async () => {
  queryClient.clear();
  await resetDemoData();
});

const draft: VoucherDraft = {
  book: "cash",
  date: "2026-11-16",
  type: "payment",
  bookAccountId: "cash",
  reverseCharge: false,
  lines: [{ drCr: "Dr", accountId: "aarohi", amount: "5000.00", tdsAmount: "0.00", narration: "Freight" }],
};

/** A query that is on screen: it has an observer, so an invalidation refetches it. */
const watch = <T>(options: { queryKey: readonly unknown[]; queryFn?: unknown }): { current: () => T | undefined; stop: () => void } => {
  const observer = new QueryObserver<T>(queryClient, options as never);
  const stop = observer.subscribe(() => undefined);
  return { current: () => observer.getCurrentResult().data, stop };
};

const cashTile = (d: { kpis: Array<{ id: string; amount: string }> } | undefined) => d?.kpis.find((k) => k.id === "cash")?.amount;

describe("query keys", () => {
  test("every firm-scoped key starts with the firm id", () => {
    const firmScoped = [
      keys.firmDetail(FIRM),
      keys.accounts(FIRM),
      keys.products(FIRM),
      keys.lookups(FIRM),
      keys.series(FIRM),
      keys.vouchers(FIRM),
      keys.voucherList(FIRM, "cash"),
      keys.invoices(FIRM),
      keys.invoiceList(FIRM, null),
      keys.dashboard(FIRM),
      keys.reports(FIRM),
      keys.ledger(FIRM, { accountId: "cash", from: "2026-04-01", to: "2026-11-16" }),
      keys.trialBalance(FIRM, null),
      keys.profitAndLoss(FIRM, { from: "2026-04-01", to: "2026-11-16" }),
      keys.balanceSheet(FIRM, { asOn: "2026-11-16" }),
      keys.outstanding(FIRM, { asOn: "2026-11-16" }),
      keys.stockFacts(FIRM),
      keys.savedViews(FIRM),
    ];
    for (const key of firmScoped) expect(key.slice(0, 2)).toEqual(["firm", FIRM]);
    expect(new Set(firmScoped.map((k) => JSON.stringify(k))).size).toBe(firmScoped.length);
    expect(keys.firms()).toEqual(["firms"]);
  });

  test("report keys depend on their parameters", () => {
    expect(keys.ledger(FIRM, { accountId: "cash", from: "a", to: "b" })).not.toEqual(keys.ledger(FIRM, { accountId: "cash", from: "a", to: "c" }));
    expect(keys.outstanding(FIRM, { asOn: "x" })).toEqual(keys.outstanding(FIRM, { asOn: "x", side: "receivable" }));
    expect(keys.outstanding(FIRM, { asOn: "x", side: "payable" })).not.toEqual(keys.outstanding(FIRM, { asOn: "x" }));
  });
});

describe("mutations invalidate what they affect", () => {
  test("a saved voucher refreshes accounts, dashboard, ledger, series and the firm list on screen", async () => {
    const dashboard = watch<{ kpis: Array<{ id: string; amount: string }> }>(dashboardQuery(FIRM));
    const accounts = watch<Array<{ id: string; balance: string }>>(accountsQuery(FIRM));
    const ledger = watch<{ closing: string; rows: unknown[] }>(ledgerQuery(FIRM, { accountId: "cash", from: "2026-11-16", to: "2026-11-16" }));
    const series = watch<{ vouchers: { C: number } }>(seriesQuery(FIRM));
    const firms = watch<Array<{ id: string; netBalance: string }>>(firmsQuery());
    await Promise.all([queryClient.fetchQuery(dashboardQuery(FIRM)), queryClient.fetchQuery(accountsQuery(FIRM)), queryClient.fetchQuery(seriesQuery(FIRM)), queryClient.fetchQuery(firmsQuery())]);
    await queryClient.fetchQuery(ledgerQuery(FIRM, { accountId: "cash", from: "2026-11-16", to: "2026-11-16" }));
    expect(cashTile(dashboard.current())).toBe("476750.00");
    expect(ledger.current()?.rows).toHaveLength(4);

    const saved = await new MutationObserver(queryClient, saveVoucherMutation(FIRM)).mutate({ draft });
    expect(saved.number).toBe(66);

    // The mutation resolves after the refetch: no stale figure is left on screen.
    expect(cashTile(dashboard.current())).toBe("471750.00");
    expect(accounts.current()?.find((a) => a.id === "aarohi")?.balance).toBe("5196.00");
    expect(ledger.current()).toMatchObject({ closing: "471750.00" });
    expect(ledger.current()?.rows).toHaveLength(5);
    expect(series.current()?.vouchers.C).toBe(67);
    expect(firms.current()?.find((f) => f.id === FIRM)?.netBalance).toBe("12803363.07");
    for (const w of [dashboard, accounts, ledger, series, firms]) w.stop();
  });

  test("a query that is not on screen is marked stale and loads fresh data next time", async () => {
    await queryClient.fetchQuery(stockFactsQuery(FIRM));
    expect(queryClient.getQueryState(keys.stockFacts(FIRM))?.isInvalidated).toBe(false);
    await new MutationObserver(queryClient, saveInvoiceMutation(FIRM)).mutate({
      kind: "sales",
      draft: {
        series: "AD",
        number: "",
        date: "2026-11-14",
        payment: "Debit",
        invoiceTypeId: "tax",
        ledgerAccountId: "sales",
        partyId: "frigorifico-allana",
        shippingAddress: "",
        placeOfSupply: "27",
        gstRate: "18",
        items: [{ id: "i1", productId: "bleaching-earth-pure-choice", classification: "Goods", bags: "1400", side: "Cr", quantity: "35000", unit: "Kilogram", rate: "29.00" }],
        charges: [],
        eway: null,
      },
    });
    expect(queryClient.getQueryState(keys.stockFacts(FIRM))?.isInvalidated).toBe(true);
    const facts = await queryClient.fetchQuery(stockFactsQuery(FIRM));
    expect(facts.products[1]?.lastSale).toEqual({ voucherNo: "AD/209", date: "2026-11-14" });
  });

  test("another firm's cache is left alone, and saving a view only refreshes the views", async () => {
    await queryClient.fetchQuery(dashboardQuery("shree"));
    await queryClient.fetchQuery(dashboardQuery(FIRM));
    await queryClient.fetchQuery(savedViewsQuery(FIRM));
    await new MutationObserver(queryClient, saveViewMutation(FIRM)).mutate({ name: "Mine", definition: { a: 1 } });
    expect(queryClient.getQueryState(keys.savedViews(FIRM))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(keys.dashboard(FIRM))?.isInvalidated).toBe(false);

    await new MutationObserver(queryClient, saveVoucherMutation(FIRM)).mutate({ draft });
    expect(queryClient.getQueryState(keys.dashboard(FIRM))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(keys.dashboard("shree"))?.isInvalidated).toBe(false);
  });

  test("a rejected mutation changes nothing in the cache", async () => {
    await queryClient.fetchQuery(dashboardQuery(FIRM));
    await expect(new MutationObserver(queryClient, saveVoucherMutation(FIRM)).mutate({ draft: { ...draft, lines: [] } })).rejects.toMatchObject({ name: "ApiError", code: "VALIDATION" });
    expect(queryClient.getQueryState(keys.dashboard(FIRM))?.isInvalidated).toBe(false);
  });
});

describe("cache helpers", () => {
  test("switching firm drops the other firms' data", async () => {
    await queryClient.fetchQuery(dashboardQuery(FIRM));
    await queryClient.fetchQuery(accountsQuery(FIRM));
    await queryClient.fetchQuery(dashboardQuery("shree"));
    await queryClient.fetchQuery(firmsQuery());

    dropOtherFirmsCache("shree");
    expect(queryClient.getQueryData(keys.dashboard(FIRM))).toBeUndefined();
    expect(queryClient.getQueryData(keys.accounts(FIRM))).toBeUndefined();
    expect(queryClient.getQueryData(keys.dashboard("shree"))).toBeDefined();
    expect(queryClient.getQueryData(keys.firms())).toBeDefined();

    dropFirmCache("shree");
    expect(queryClient.getQueryData(keys.dashboard("shree"))).toBeUndefined();
  });

  test("resetDemoData restores the seed and refreshes what is on screen", async () => {
    const dashboard = watch<{ kpis: Array<{ id: string; amount: string }> }>(dashboardQuery(FIRM));
    await queryClient.fetchQuery(dashboardQuery(FIRM));
    await new MutationObserver(queryClient, saveVoucherMutation(FIRM)).mutate({ draft });
    expect(cashTile(dashboard.current())).toBe("471750.00");

    await resetDemoData();
    expect(cashTile(dashboard.current())).toBe("476750.00");
    expect((await queryClient.fetchQuery(seriesQuery(FIRM))).vouchers).toEqual({ C: 66, B: 1113 });
    dashboard.stop();
  });
});
