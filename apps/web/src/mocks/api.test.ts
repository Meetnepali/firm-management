import { ApiError, statementSideTotal, type InvoiceDraft, type InvoiceKind, type ItemRow, type Statement, type VoucherDraft } from "@fm/domain";
import { add, sub } from "@fm/money";
import { beforeEach, describe, expect, test } from "vitest";
import { mockApi } from ".";
import { booksOf, commit, DB_KEY, db, reloadDb, resetDb, storage } from "./db";
import { balances, documents } from "./ledger";
import { SEED_VERSION } from "./seed";

/** What happens after the seed: documents saved through the API flow to every figure, and survive a reload. */

const FIRM = "adton";
const TODAY = "2026-11-16";

beforeEach(() => resetDb());

const balanceOf = async (id: string): Promise<string> => (await mockApi.accounts.get(FIRM, id)).balance;
const tile = async (id: string, firm = FIRM): Promise<string | undefined> => (await mockApi.dashboard.get(firm)).kpis.find((k) => k.id === id)?.amount;
const trialBalanceIsZero = (firm = FIRM): boolean => add(...balances(booksOf(firm)).values()) === "0.00";
const tallies = (s: Statement): boolean => statementSideTotal(s.left) === statementSideTotal(s.right);

const error = async (run: () => Promise<unknown>): Promise<ApiError> => {
  try {
    await run();
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error("Expected the call to be rejected");
};

const cashDraft = (patch: Partial<VoucherDraft> = {}): VoucherDraft => ({
  book: "cash",
  date: TODAY,
  type: "payment",
  bookAccountId: "cash",
  reverseCharge: false,
  lines: [{ drCr: "Dr", accountId: "aarohi", amount: "5000.00", tdsAmount: "0.00", narration: "Freight" }],
  ...patch,
});

const bankDraft = (accountId: string, amount: string, tds = "0.00", type: "payment" | "receipt" = "payment"): VoucherDraft => ({
  book: "bank",
  date: TODAY,
  type,
  bookAccountId: "hdfc-ca",
  reverseCharge: false,
  payment: { mode: "NEFT", instrumentNo: "", instrumentDate: TODAY },
  lines: [{ drCr: type === "payment" ? "Dr" : "Cr", accountId, amount, tdsAmount: tds, narration: "" }],
});

const item = (productId: string | null, quantity: string, rate: string, side: "Cr" | "Dr" = "Cr", id = `item-${productId}-${quantity}`): ItemRow => ({ id, productId, classification: "Goods", bags: "", side, quantity, unit: "Kilogram", rate });

/** Design 07: AD / 209 to Frigorifico Allana, 35,000 Kg of Pure Choice at 29.00, place of supply Maharashtra. */
const sampleInvoice = (patch: Partial<InvoiceDraft> = {}): InvoiceDraft => ({
  series: "AD",
  number: "209",
  date: "2026-11-14",
  payment: "Debit",
  invoiceTypeId: "tax",
  ledgerAccountId: "sales",
  partyId: "frigorifico-allana",
  shippingAddress: "Village Sarsan, Khalapur, Raigad",
  placeOfSupply: "27",
  gstRate: "18",
  items: [item("bleaching-earth-pure-choice", "35000", "29.00"), item(null, "", "", "Cr", "blank")],
  charges: [
    { id: "c1", accountId: "discount", sign: "-", mode: "percent", value: "0" },
    { id: "c2", accountId: "insurance", sign: "+", mode: "percent", value: "0" },
    { id: "c3", accountId: "freight", sign: "+", mode: "amount", value: "0" },
  ],
  eway: null,
  ...patch,
});

const saveInvoice = (draft: InvoiceDraft, kind: InvoiceKind = "sales", id?: string) => mockApi.invoices.save(FIRM, { id, kind, draft });

const purchaseInvoice = (patch: Partial<InvoiceDraft> = {}): InvoiceDraft =>
  sampleInvoice({ series: "PU", number: "", ledgerAccountId: "purchase", partyId: "ashapura", shippingAddress: "", placeOfSupply: "24", items: [item("bentonite", "10000", "8.20", "Dr")], ...patch });

describe("cash and bank vouchers", () => {
  test("saving a cash payment moves the cash book and the party, and takes the next number", async () => {
    const [voucher] = await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    expect(voucher).toMatchObject({ id: "C-66", series: "C", number: 66, status: "posted", audited: false, version: 1, bookAccountId: "cash" });
    expect(voucher?.lines).toEqual([{ id: "C-66-1", drCr: "Dr", accountId: "aarohi", amount: "5000.00", tdsAmount: "0.00", netAmount: "5000.00", narration: "Freight" }]);
    expect(voucher?.revisions.map((r) => [r.action, r.by])).toEqual([["created", "Demo User"]]);

    expect(await balanceOf("cash")).toBe("471750.00");
    expect(await balanceOf("aarohi")).toBe("5196.00");
    expect(await tile("cash")).toBe("471750.00");
    expect((await mockApi.series.next(FIRM)).vouchers).toEqual({ C: 67, B: 1113 });
    expect(trialBalanceIsZero()).toBe(true);

    const ledger = await mockApi.reports.ledger(FIRM, { accountId: "cash", from: TODAY, to: TODAY });
    expect(ledger.rows.at(-1)).toMatchObject({ entry: { voucherNo: "C / 66", voucherType: "Payment", narration: "Freight", docType: "cash", docId: "C-66" }, particulars: "Aarohi Logistics", debit: null, credit: "5000.00", balance: "471750.00" });
    expect((await mockApi.vouchers.list(FIRM, { book: "cash" })).at(-1)?.id).toBe("C-66");
  });

  test("modifying a voucher keeps its number, bumps the version and re-posts", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    const [modified] = await mockApi.vouchers.save(FIRM, [{ id: "C-66", draft: cashDraft({ lines: [{ drCr: "Dr", accountId: "ak-soni", amount: "7000.00", tdsAmount: "0.00", narration: "Labour" }] }) }]);
    expect(modified).toMatchObject({ id: "C-66", number: 66, version: 2 });
    expect(modified?.revisions.map((r) => [r.action, r.note])).toEqual([
      ["created", undefined],
      ["modified", "Version 2"],
    ]);
    expect(await balanceOf("cash")).toBe("469750.00");
    expect(await balanceOf("aarohi")).toBe("196.00");
    expect(await balanceOf("ak-soni")).toBe("7000.00");
    expect((await mockApi.series.next(FIRM)).vouchers.C).toBe(67);
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("a cancelled voucher posts nothing; its number is not reused", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    const cancelled = await mockApi.vouchers.cancel(FIRM, "C-66");
    expect(cancelled).toMatchObject({ status: "cancelled", version: 2 });
    expect(cancelled.revisions.at(-1)?.action).toBe("cancelled");
    expect(await balanceOf("cash")).toBe("476750.00");
    expect(await balanceOf("aarohi")).toBe("196.00");
    expect((await mockApi.vouchers.get(FIRM, "C-66")).status).toBe("cancelled");
    const [next] = await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    expect(next?.number).toBe(67);
    // cancelling a seeded voucher works the same way: C / 63 paid Aarohi 8,200.00
    await mockApi.vouchers.cancel(FIRM, "C-63");
    expect(await balanceOf("aarohi")).toBe(add("196.00", "5000.00", "-8200.00"));
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("a batch is numbered in order and can mix new and modified vouchers", async () => {
    const saved = await mockApi.vouchers.save(FIRM, [{ draft: bankDraft("20-microns", "10000.00") }, { id: "B-1111", draft: bankDraft("aarohi", "20000.00") }, { draft: bankDraft("abc-enterprise", "41153.50", "0.00", "receipt") }]);
    expect(saved.map((v) => [v.id, v.number, v.version])).toEqual([
      ["B-1113", 1113, 1],
      ["B-1111", 1111, 2],
      ["B-1114", 1114, 1],
    ]);
    expect((await mockApi.series.next(FIRM)).vouchers).toEqual({ C: 66, B: 1115 });
    // −10,000 new payment, +3,600 because B / 1111 went from 23,600 to 20,000, +41,153.50 receipt
    expect(await balanceOf("hdfc-ca")).toBe(add("-5557043.69", "-10000.00", "3600.00", "41153.50"));
    expect(await balanceOf("abc-enterprise")).toBe("0.00");
    expect(await tile("bank")).toBe(add("-40385174.14", "34753.50"));
    expect(await tile("outstanding")).toBe(sub("12808363.07", "41153.50"));
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("TDS goes to TDS payable; the party is debited in full and the bank pays the net", async () => {
    const [voucher] = await mockApi.vouchers.save(FIRM, [{ draft: bankDraft("ad-engineers", "50000.00", "1000.00") }]);
    expect(voucher?.lines[0]?.netAmount).toBe("49000.00");
    expect(await balanceOf("ad-engineers")).toBe("50000.00");
    expect(await balanceOf("tds-payable")).toBe("-128590.64");
    expect(await balanceOf("hdfc-ca")).toBe("-5606043.69");
    const doc = documents(booksOf(FIRM)).find((d) => d.docId === "B-1113");
    expect(doc?.postings.map((p) => [p.accountId, p.amount, p.particulars])).toEqual([
      ["ad-engineers", "50000.00", "HDFC Bank C/A No. 99992122122120"],
      ["tds-payable", "-1000.00", "A.D. Engineers"],
      ["hdfc-ca", "-49000.00", "A.D. Engineers"],
    ]);
    expect(doc).toMatchObject({ docNo: "B / 1113", voucherType: "Payment", amount: "49000.00", date: TODAY });
  });

  test("audit flag and audit trail", async () => {
    const audited = await mockApi.vouchers.setAudited(FIRM, "C-64", true);
    expect(audited.audited).toBe(true);
    expect(audited.version).toBe(1);
    expect(audited.revisions.map((r) => r.action)).toEqual(["created", "audited"]);
    const removed = await mockApi.vouchers.setAudited(FIRM, "C-64", false);
    expect(removed.revisions.map((r) => r.action)).toEqual(["created", "audited", "audit removed"]);
    // setting it to what it already is leaves the trail alone
    expect((await mockApi.vouchers.setAudited(FIRM, "C-64", false)).revisions).toHaveLength(3);
  });

  test("the audit trail names the signed-in user", async () => {
    await mockApi.auth.login({ email: "meet.nepali@adton.in", password: "secret" });
    const [voucher] = await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    expect(voucher?.revisions[0]?.by).toBe("Meet Nepali");
  });

  test("deleting removes the voucher and its postings", async () => {
    await mockApi.vouchers.remove(FIRM, "C-65");
    expect(await balanceOf("cash")).toBe("480390.00");
    expect((await mockApi.vouchers.list(FIRM, { book: "cash" })).some((v) => v.id === "C-65")).toBe(false);
    expect((await error(() => mockApi.vouchers.get(FIRM, "C-65"))).code).toBe("NOT_FOUND");
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("an invalid batch is rejected as a whole, with field errors", async () => {
    const e = await error(() => mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }, { draft: cashDraft({ lines: [{ drCr: "Dr", accountId: "nobody", amount: "0", tdsAmount: "0", narration: "" }] }) }]));
    expect(e.code).toBe("VALIDATION");
    expect(e.message).toBe("Row 2: Choose an account.");
    expect(e.fields).toEqual({ "items[1].lines[0].accountId": "Choose an account.", "items[1].lines[0].amount": "Enter an amount." });
    expect((await mockApi.series.next(FIRM)).vouchers.C).toBe(66);
    expect(await balanceOf("cash")).toBe("476750.00");

    const direction = await error(() => mockApi.vouchers.save(FIRM, [{ draft: cashDraft({ type: "receipt" }) }]));
    expect(direction.fields).toEqual({ type: "A receipt must bring money into the book." });
    expect((await error(() => mockApi.vouchers.save(FIRM, [{ id: "C-999", draft: cashDraft() }]))).code).toBe("NOT_FOUND");
  });
});

describe("sales invoices", () => {
  test("the sample invoice AD / 209 posts balanced entries and moves party, Sales, tax, outstanding and stock", async () => {
    const invoice = await saveInvoice(sampleInvoice());
    expect(invoice).toMatchObject({ id: "sales-AD-209", kind: "sales", series: "AD", number: 209, invoiceNo: "AD / 209", date: "2026-11-14", partyId: "frigorifico-allana", partyName: "Frigorifico Allana Private Limited", status: "posted", version: 1 });
    // the server recomputes the totals and drops the blank row
    expect(invoice.totals).toEqual({ treatment: "inter_state", taxed: true, subTotal: "1015000.00", chargesTotal: "0.00", taxableValue: "1015000.00", igst: "182700.00", cgst: "0.00", sgst: "0.00", taxTotal: "182700.00", roundOff: "0.00", billAmount: "1197700.00" });
    expect(invoice.draft.items).toHaveLength(1);

    const doc = documents(booksOf(FIRM)).find((d) => d.docId === invoice.id);
    expect(doc?.postings.map((p) => [p.accountId, p.amount])).toEqual([
      ["frigorifico-allana", "1197700.00"],
      ["sales", "-1015000.00"],
      ["output-igst", "-182700.00"],
    ]);
    expect(doc).toMatchObject({ docType: "sales", docNo: "AD / 209", voucherType: "Sales", partyId: "frigorifico-allana", amount: "1197700.00", narration: "Activated Bleaching Earth" });
    expect(trialBalanceIsZero()).toBe(true);

    expect(await balanceOf("frigorifico-allana")).toBe("5033200.50");
    expect(await balanceOf("output-igst")).toBe("-534880.00");
    expect(await tile("sales")).toBe("210491096.00");
    expect(await tile("outstanding")).toBe("14006063.07");
    // 35,000 Kg out at the landed cost of 19.33
    expect(await tile("stock")).toBe(sub("18474302.00", "676550.00"));
    expect((await mockApi.products.get(FIRM, "bleaching-earth-pure-choice")).stockQ1).toBe("-33000.00");
    expect((await mockApi.series.next(FIRM)).invoices.sales).toEqual([
      { prefix: "AD", next: 210 },
      { prefix: "EXP", next: 14 },
    ]);
    expect((await mockApi.firms.get(FIRM)).netBalance).toBe(add("12808363.07", "1197700.00"));

    const outstanding = await mockApi.reports.outstanding(FIRM, { asOn: TODAY });
    expect(outstanding.rows[0]).toMatchObject({ id: "frigorifico-allana", buckets: ["3338200.50", "1265000.00", "430000.00", "0.00"], total: "5033200.50" });
    expect(outstanding.rows[0]?.bills.some((b) => b.ref === "AD / 209" && b.pending === "1197700.00")).toBe(true);

    const ledger = await mockApi.reports.ledger(FIRM, { accountId: "frigorifico-allana", from: "2026-04-01", to: TODAY });
    expect(ledger.rows.map((r) => [r.entry.voucherNo, r.particulars, r.debit])).toEqual([
      ["AD / 204", "Sales", "51330.00"],
      ["AD / 209", "Sales", "1197700.00"],
    ]);

    // Profit: sales up 10,15,000.00, closing stock down 6,76,550.00.
    const pl = await mockApi.reports.profitAndLoss(FIRM, { from: "2026-04-01", to: TODAY });
    expect(pl.netProfit).toBe(add("17686795.64", "1015000.00", "-676550.00"));
    expect(tallies(pl)).toBe(true);
    expect(tallies(await mockApi.reports.balanceSheet(FIRM, { asOn: TODAY }))).toBe(true);
  });

  test("stock facts follow the invoice: month and day movement, party volume, last sale", async () => {
    await saveInvoice(sampleInvoice());
    const facts = await mockApi.analytics.stockFacts(FIRM);
    const product = facts.products.find((p) => p.id === "bleaching-earth-pure-choice");
    expect(product?.movement.at(-1)).toEqual({ month: "2026-11", inward: "18500", outward: "55000" });
    expect(product?.daily.find((d) => d.date === "2026-11-14")).toEqual({ date: "2026-11-14", inward: "1100", outward: "36400" });
    expect(product?.parties[0]).toEqual({ partyId: "frigorifico-allana", party: "Frigorifico Allana Pvt Ltd", qty: "107000", rate: "29.00" });
    // exactly what design 10c draws
    expect(product?.lastSale).toEqual({ voucherNo: "AD/209", date: "2026-11-14" });
    expect(product?.lastMovementDate).toBe("2026-11-14");
    // other products are untouched
    expect(facts.products.find((p) => p.id === "bentonite")?.movement.at(-1)).toEqual({ month: "2026-11", inward: "140000", outward: "112000" });
  });

  test("the number is assigned when left empty, and a duplicate in the same series is rejected", async () => {
    const first = await saveInvoice(sampleInvoice({ number: "" }));
    expect(first.invoiceNo).toBe("AD / 209");
    expect(first.draft.number).toBe("209");

    const e = await error(() => saveInvoice(sampleInvoice({ number: "209" })));
    expect(e.code).toBe("DUPLICATE_NUMBER");
    expect(e.message).toBe("AD / 209 already exists. Use the next free number, AD / 210.");
    expect(e.fields).toEqual({ number: "AD / 209 already exists" });
    expect((await error(() => saveInvoice(sampleInvoice({ number: "204" })))).code).toBe("DUPLICATE_NUMBER");
    expect((await mockApi.invoices.list(FIRM, { kind: "sales" })).filter((i) => i.number === 209)).toHaveLength(1);

    // the same number is free in another series, and for the other kind
    expect((await saveInvoice(sampleInvoice({ series: "EXP", number: "" }))).invoiceNo).toBe("EXP / 14");
    // a higher number moves the counter past it
    await saveInvoice(sampleInvoice({ number: "215" }));
    expect((await mockApi.series.next(FIRM)).invoices.sales).toEqual([
      { prefix: "AD", next: 216 },
      { prefix: "EXP", next: 15 },
    ]);
  });

  test("validation errors name the field", async () => {
    const e = await error(() => saveInvoice(sampleInvoice({ partyId: null, items: [item(null, "", "")] })));
    expect(e.code).toBe("VALIDATION");
    expect(e.fields).toEqual({ party: "Choose a party", items: "Add at least one item with quantity and rate" });
    expect((await error(() => saveInvoice(sampleInvoice({ number: "20x" })))).fields).toEqual({ number: "Enter a number" });
    expect((await error(() => saveInvoice(sampleInvoice({ items: [item("unknown-product", "1", "1")] })))).fields).toEqual({ items: "One of the items is not in the product master" });
    expect((await mockApi.series.next(FIRM)).invoices.sales[0]?.next).toBe(209);
  });

  test("cancelling the invoice takes everything back to where it was", async () => {
    const invoice = await saveInvoice(sampleInvoice());
    const cancelled = await mockApi.invoices.cancel(FIRM, invoice.id);
    expect(cancelled).toMatchObject({ status: "cancelled", version: 2 });
    expect(await balanceOf("frigorifico-allana")).toBe("3835500.50");
    expect(await tile("sales")).toBe("209476096.00");
    expect(await tile("stock")).toBe("18474302.00");
    expect(await tile("outstanding")).toBe("12808363.07");
    expect((await mockApi.products.get(FIRM, "bleaching-earth-pure-choice")).stockQ1).toBe("2000.00");
    expect((await mockApi.analytics.stockFacts(FIRM)).products[1]?.lastSale).toEqual({ voucherNo: "AD/208", date: "2026-11-14" });
    // the number stays taken
    expect((await error(() => saveInvoice(sampleInvoice()))).code).toBe("DUPLICATE_NUMBER");
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("a seeded invoice is a real document: cancelling AD / 207 puts its 900 Kg back", async () => {
    await mockApi.invoices.cancel(FIRM, "sales-AD-207");
    expect((await mockApi.products.get(FIRM, "bleaching-earth-crystal-brite")).stockQ1).toBe("10500.00");
    const product = (await mockApi.analytics.stockFacts(FIRM)).products.find((p) => p.id === "bleaching-earth-crystal-brite");
    expect(product?.movement.at(-1)).toEqual({ month: "2026-11", inward: "9500", outward: "6800" });
    expect(product?.daily.find((d) => d.date === "2026-11-13")).toEqual({ date: "2026-11-13", inward: "600", outward: "0" });
    expect(product?.parties[0]).toMatchObject({ partyId: "adani-wilmar", qty: "45100" });
    expect(product?.lastSale).toEqual({ voucherNo: "AD/207", date: "2026-11-13" });
    expect(await balanceOf("adani-wilmar")).toBe("340000.00");
    expect(await tile("stock")).toBe(add("18474302.00", "21060.00"));
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("modifying an invoice re-posts it under the same number", async () => {
    const invoice = await saveInvoice(sampleInvoice());
    const modified = await saveInvoice(sampleInvoice({ items: [item("bleaching-earth-pure-choice", "1000", "29.00")] }), "sales", invoice.id);
    expect(modified).toMatchObject({ id: invoice.id, number: 209, version: 2 });
    expect(modified.totals.billAmount).toBe("34220.00");
    expect(await balanceOf("frigorifico-allana")).toBe(add("3835500.50", "34220.00"));
    expect((await mockApi.products.get(FIRM, "bleaching-earth-pure-choice")).stockQ1).toBe("1000.00");
    expect((await mockApi.series.next(FIRM)).invoices.sales[0]?.next).toBe(210);
  });

  test("a cash sale debits Cash instead of the party", async () => {
    await saveInvoice(sampleInvoice({ payment: "Cash", partyId: "abc-enterprise", placeOfSupply: "24", items: [item("spent-acid", "1000", "0.90")] }));
    expect(await balanceOf("cash")).toBe("477812.00");
    expect(await balanceOf("abc-enterprise")).toBe("41153.50");
    expect(await balanceOf("output-cgst")).toBe(sub("-133082.50", "81.00"));
    expect(await balanceOf("output-sgst")).toBe(sub("-133082.50", "81.00"));
    expect(await tile("outstanding")).toBe("12808363.07");
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("other charges go to their own accounts (a discount is a debit) and the round-off to Round Off", async () => {
    const invoice = await saveInvoice(
      sampleInvoice({
        charges: [
          { id: "c1", accountId: "discount", sign: "-", mode: "percent", value: "2" },
          { id: "c2", accountId: "insurance", sign: "+", mode: "percent", value: "0.5" },
          { id: "c3", accountId: "freight", sign: "+", mode: "amount", value: "12500" },
        ],
      }),
    );
    expect(invoice.totals).toMatchObject({ chargesTotal: "-2725.00", taxableValue: "1012275.00", igst: "182209.50", roundOff: "0.50", billAmount: "1194485.00" });
    const doc = documents(booksOf(FIRM)).find((d) => d.docId === invoice.id);
    expect(doc?.postings.map((p) => [p.accountId, p.amount])).toEqual([
      ["frigorifico-allana", "1194485.00"],
      ["sales", "-1015000.00"],
      ["discount-allowed", "20300.00"],
      ["insurance-charges", "-5075.00"],
      ["freight", "-12500.00"],
      ["output-igst", "-182209.50"],
      ["round-off", "-0.50"],
    ]);
    expect(await balanceOf("freight")).toBe("71700.00");
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("a line on the opposite side is a return: it reduces the bill and puts the goods back", async () => {
    const invoice = await saveInvoice(sampleInvoice({ items: [item("bleaching-earth-pure-choice", "1000", "29.00"), item("bleaching-earth-pure-choice", "100", "29.00", "Dr")] }));
    expect(invoice.totals.subTotal).toBe("26100.00");
    expect((await mockApi.products.get(FIRM, "bleaching-earth-pure-choice")).stockQ1).toBe("1100.00");
    expect((await mockApi.analytics.stockFacts(FIRM)).products[1]?.movement.at(-1)?.outward).toBe("20900");
  });

  test("an invoice in a later month extends the period of the stock facts for every product", async () => {
    await saveInvoice(sampleInvoice({ date: "2026-12-03", items: [item("bleaching-earth-hyper-clean", "500", "28.00")] }));
    const facts = await mockApi.analytics.stockFacts(FIRM);
    expect(facts.period).toEqual({ from: "2026-04-01", to: "2026-12-03" });
    expect(facts.dailyRange).toEqual({ from: "2026-11-12", to: "2026-12-03" });
    expect(facts.products.map((p) => p.movement.length)).toEqual([9, 9, 9, 9, 9, 9, 9]);
    expect(facts.products.find((p) => p.id === "bleaching-earth-hyper-clean")?.movement.at(-1)).toEqual({ month: "2026-12", inward: "0", outward: "500" });
    expect(facts.products.find((p) => p.id === "bentonite")?.movement.at(-1)).toEqual({ month: "2026-12", inward: "0", outward: "0" });
    // not on the books yet on the working date
    expect((await mockApi.reports.outstanding(FIRM, { asOn: TODAY })).total).toBe("12808363.07");
    expect((await mockApi.reports.outstanding(FIRM, { asOn: "2026-12-03" })).total).toBe(add("12808363.07", "16520.00"));
  });
});

describe("purchase invoices", () => {
  test("mirror image: the supplier is credited, input tax is a debit, stock comes in", async () => {
    const invoice = await saveInvoice(purchaseInvoice(), "purchase");
    expect(invoice).toMatchObject({ id: "purchase-PU-87", invoiceNo: "PU / 87", partyName: "Ashapura Minechem Ltd" });
    expect(invoice.totals).toMatchObject({ treatment: "intra_state", subTotal: "82000.00", cgst: "7380.00", sgst: "7380.00", billAmount: "96760.00" });
    const doc = documents(booksOf(FIRM)).find((d) => d.docId === invoice.id);
    expect(doc?.postings.map((p) => [p.accountId, p.amount])).toEqual([
      ["ashapura", "-96760.00"],
      ["purchase", "82000.00"],
      ["input-cgst", "7380.00"],
      ["input-sgst", "7380.00"],
    ]);
    expect(doc?.voucherType).toBe("Purchase");
    expect(await balanceOf("ashapura")).toBe("-8509410.00");
    expect(await tile("purchase")).toBe("148621212.36");
    // 10,000 Kg in at the landed cost of 9.50
    expect(await tile("stock")).toBe(add("18474302.00", "95000.00"));
    expect((await mockApi.products.get(FIRM, "bentonite")).stockQ1).toBe("565014.82");
    const bentonite = (await mockApi.analytics.stockFacts(FIRM)).products[0];
    expect(bentonite?.movement.at(-1)).toEqual({ month: "2026-11", inward: "150000", outward: "112000" });
    expect(bentonite?.parties[0]).toMatchObject({ partyId: "ashapura", qty: "730000" });
    expect(bentonite?.lastMovementDate).toBe("2026-11-14");
    expect((await mockApi.series.next(FIRM)).invoices.purchase).toEqual([
      { prefix: "PU", next: 88 },
      { prefix: "IMP", next: 6 },
    ]);
    expect((await mockApi.reports.outstanding(FIRM, { asOn: TODAY, side: "payable" })).total).toBe(add("23649116.15", "96760.00"));
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("purchase charges: freight inward is a debit, a discount received a credit", async () => {
    const invoice = await saveInvoice(
      purchaseInvoice({
        charges: [
          { id: "c1", accountId: "discount", sign: "-", mode: "amount", value: "1000" },
          { id: "c3", accountId: "freight", sign: "+", mode: "amount", value: "2500" },
        ],
      }),
      "purchase",
    );
    const doc = documents(booksOf(FIRM)).find((d) => d.docId === invoice.id);
    expect(doc?.postings.map((p) => [p.accountId, p.amount])).toEqual([
      ["ashapura", "-98530.00"],
      ["purchase", "82000.00"],
      ["discount-received", "-1000.00"],
      ["freight-inward", "2500.00"],
      ["input-cgst", "7515.00"],
      ["input-sgst", "7515.00"],
    ]);
    expect(await balanceOf("freight")).toBe("84200.00");
    expect(trialBalanceIsZero()).toBe(true);
  });
});

describe("outstanding after new documents", () => {
  test("a receipt is set off against the oldest bills first", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: bankDraft("frigorifico-allana", "500000.00", "0.00", "receipt") }]);
    const row = (await mockApi.reports.outstanding(FIRM, { asOn: TODAY })).rows.find((r) => r.id === "frigorifico-allana");
    // 4,30,000.00 (61–90 days) is cleared, the other 70,000.00 comes off the 31–60 days bill
    expect(row?.buckets).toEqual(["2140500.50", "1195000.00", "0.00", "0.00"]);
    expect(row?.bills[0]).toEqual({ ref: "AD / 172", date: "2026-10-03", amount: "1265000.00", pending: "1195000.00", ageDays: 44 });
    expect(await tile("outstanding")).toBe("12308363.07");
  });

  test("a party paid in full, or in advance, is not a receivable", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: bankDraft("abc-enterprise", "50000.00", "0.00", "receipt") }]);
    expect(await balanceOf("abc-enterprise")).toBe("-8846.50");
    expect((await mockApi.reports.outstanding(FIRM, { asOn: TODAY })).rows.some((r) => r.id === "abc-enterprise")).toBe(false);
    expect(await tile("outstanding")).toBe(sub("12808363.07", "41153.50"));
  });
});

describe("masters", () => {
  test("a new account is usable at once; an opening balance is balanced against capital", async () => {
    const created = await mockApi.accounts.create(FIRM, { name: "  Vimal  Oil Mills ", kind: "party", gstin: "24AAACV4567K1Z9".slice(0, 14) + "X", openingBalance: "0.00" }).catch((e: ApiError) => e);
    expect(created).toBeInstanceOf(ApiError);
    expect((created as ApiError).fields).toEqual({ gstin: "This is not a valid GSTIN." });

    const account = await mockApi.accounts.create(FIRM, { name: "  Vimal  Oil Mills ", kind: "party", city: "Mehsana", state: "Gujarat", openingBalance: "25000.00" });
    expect(account).toMatchObject({ id: "vimal-oil-mills", name: "Vimal Oil Mills", kind: "party", group: "sundry-debtors", stateCode: "24", openingBalance: "25000.00", balance: "25000.00", paymentTerms: "—" });
    expect(await balanceOf("partners-capital")).toBe("-36825000.00");
    expect(trialBalanceIsZero()).toBe(true);
    // its opening balance is a receivable with one bill
    const row = (await mockApi.reports.outstanding(FIRM, { asOn: TODAY })).rows.find((r) => r.id === "vimal-oil-mills");
    expect(row?.bills).toEqual([{ ref: "Opening balance", date: "2026-04-01", amount: "25000.00", pending: "25000.00", ageDays: 229 }]);

    expect((await error(() => mockApi.accounts.create(FIRM, { name: "vimal oil mills", kind: "party" }))).fields).toEqual({ name: "An account with this name already exists." });
    const second = await mockApi.accounts.create(FIRM, { name: "Vimal Oil Mills (Unit 2)", kind: "party" });
    expect(second.id).toBe("vimal-oil-mills-unit-2");

    const updated = await mockApi.accounts.update(FIRM, "vimal-oil-mills", { city: "Kadi", creditDays: 30, openingBalance: "10000.00" });
    expect(updated).toMatchObject({ city: "Kadi", creditDays: 30, openingBalance: "10000.00", balance: "10000.00" });
    expect(await balanceOf("partners-capital")).toBe("-36810000.00");
    expect(trialBalanceIsZero()).toBe(true);

    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft({ type: "receipt", lines: [{ drCr: "Cr", accountId: "vimal-oil-mills", amount: "4000.00", tdsAmount: "0.00", narration: "" }] }) }]);
    expect(await balanceOf("vimal-oil-mills")).toBe("6000.00");
  });

  test("a new product can be invoiced and its stock is valued at the purchase rate", async () => {
    const product = await mockApi.products.create(FIRM, { name: "Caustic Soda Flakes", hsn: "28151110", classification: "Goods", unit: "Kilogram", bagSize: "50", salesRate: "48.00", purchaseRate: "41.00", gstRate: "18", openingStock: "1000" });
    expect(product).toMatchObject({ id: "caustic-soda-flakes", kind: "finished", stockQ1: "1000.00", stockQ2: "20.00", costRate: "41.00", stockValue: "41000.00" });
    expect(await tile("stock")).toBe(add("18474302.00", "41000.00"));
    await saveInvoice(sampleInvoice({ items: [item("caustic-soda-flakes", "400", "48.00")] }));
    expect((await mockApi.products.get(FIRM, "caustic-soda-flakes")).stockQ1).toBe("600.00");
    // it has no cost build-up, so it is not part of stock analytics
    expect((await mockApi.analytics.stockFacts(FIRM)).products).toHaveLength(7);

    expect((await error(() => mockApi.products.create(FIRM, { ...product, name: "caustic soda flakes" }))).fields).toEqual({ name: "A product with this name already exists." });
    const updated = await mockApi.products.update(FIRM, "caustic-soda-flakes", { salesRate: "49.50", bagSize: "" });
    expect(updated).toMatchObject({ salesRate: "49.50", stockQ2: "0.00" });
    expect(updated.bagSize).toBeUndefined();
  });

  test("saved views: save, overwrite by name, delete", async () => {
    const view = await mockApi.analytics.saveView(FIRM, { name: "My view", definition: { controls: { dataType: "daily" }, materialFilter: "all" } });
    expect(view).toEqual({ id: "view-1", name: "My view", definition: { controls: { dataType: "daily" }, materialFilter: "all" } });
    const again = await mockApi.analytics.saveView(FIRM, { name: "my VIEW", definition: { anything: [1, 2, 3] } });
    expect(again).toEqual({ id: "view-1", name: "my VIEW", definition: { anything: [1, 2, 3] } });
    expect((await mockApi.analytics.listViews(FIRM)).map((v) => v.id)).toEqual(["seed-monthly-group", "seed-ytd-mt", "view-1"]);
    await mockApi.analytics.deleteView(FIRM, "seed-ytd-mt");
    expect((await mockApi.analytics.listViews(FIRM)).map((v) => v.id)).toEqual(["seed-monthly-group", "view-1"]);
    expect((await error(() => mockApi.analytics.deleteView(FIRM, "seed-ytd-mt"))).code).toBe("NOT_FOUND");
    expect((await error(() => mockApi.analytics.saveView(FIRM, { name: " ", definition: {} }))).code).toBe("VALIDATION");
  });
});

describe("auth and firms", () => {
  test("login: the mock accepts a well-formed e-mail and a password of four characters or more", async () => {
    expect(await mockApi.auth.login({ email: " meet.nepali@adton.in ", password: "demo" })).toEqual({ name: "Meet Nepali", email: "meet.nepali@adton.in" });
    const e = await error(() => mockApi.auth.login({ email: "meet", password: "abc" }));
    expect(e.code).toBe("VALIDATION");
    expect(e.fields).toEqual({ email: "Enter a valid email address, like you@company.com.", password: "Password must be at least 4 characters." });
  });

  test("a firm created at runtime gets default books and can be worked in", async () => {
    const firm = await mockApi.firms.create({ name: "  Kiran   Traders ", gstin: "27AAACF0861F1ZY", fyLabel: "FY 2026–27" });
    expect(firm).toEqual({ id: "kiran-traders", name: "Kiran Traders", legalName: "Kiran Traders", gstin: "27AAACF0861F1ZY", stateCode: "27", fyLabel: "FY 2026–27", netBalance: "0.00", color: "#C11574" });
    expect((await mockApi.firms.list()).map((f) => f.id)).toEqual(["shree", "voltora", "maruti", "adton", "kiran-traders"]);
    expect(await tile("cash", firm.id)).toBe("0.00");
    expect((await mockApi.lookups.get(firm.id)).firmStateCode).toBe("27");
    expect((await mockApi.lookups.get(firm.id)).books.bank.bookAccountId).toBe("bank");

    const [voucher] = await mockApi.vouchers.save(firm.id, [{ draft: { ...cashDraft({ type: "receipt", lines: [{ drCr: "Cr", accountId: "sales", amount: "900.00", tdsAmount: "0.00", narration: "Cash sales" }] }) } }]);
    expect(voucher?.number).toBe(1);
    expect(await tile("cash", firm.id)).toBe("900.00");
    expect((await mockApi.firms.get(firm.id)).netBalance).toBe("900.00");
    expect(trialBalanceIsZero(firm.id)).toBe(true);
    // Adton is not affected by another firm's entries
    expect(await tile("cash")).toBe("476750.00");

    const e = await error(() => mockApi.firms.create({ name: "kiran traders", gstin: "27AAACF0861F1ZY", fyLabel: "FY 2026–27" }));
    expect(e.fields).toEqual({ name: "A firm with this name already exists.", gstin: "A firm with this GSTIN already exists." });
    expect((await error(() => mockApi.firms.create({ name: "X", gstin: "123", fyLabel: "FY 2026–27" }))).fields?.gstin).toMatch(/not a valid GSTIN/);
    expect((await error(() => mockApi.dashboard.get("no-such-firm"))).code).toBe("NOT_FOUND");
  });
});

describe("the database", () => {
  test("round trip: what was saved is there after a reload from storage", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    await saveInvoice(sampleInvoice());
    await mockApi.firms.create({ name: "Kiran Traders", gstin: "27AAACF0861F1ZY", fyLabel: "FY 2026–27" });
    expect(storage.getItem(DB_KEY)).toContain('"C-66"');

    reloadDb();
    expect((await mockApi.vouchers.get(FIRM, "C-66")).lines[0]?.amount).toBe("5000.00");
    expect((await mockApi.invoices.get(FIRM, "sales-AD-209")).totals.billAmount).toBe("1197700.00");
    expect(await balanceOf("cash")).toBe("471750.00");
    expect(await balanceOf("frigorifico-allana")).toBe("5033200.50");
    expect((await mockApi.series.next(FIRM)).vouchers.C).toBe(67);
    expect((await mockApi.firms.list()).map((f) => f.id)).toContain("kiran-traders");
    expect(trialBalanceIsZero()).toBe(true);
  });

  test("resetDb restores the seed and clears the stored document", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    await saveInvoice(sampleInvoice());
    await mockApi.settings.resetDemoData();
    expect(storage.getItem(DB_KEY)).toBeNull();
    expect(await balanceOf("cash")).toBe("476750.00");
    expect(await tile("sales")).toBe("209476096.00");
    expect((await mockApi.series.next(FIRM)).vouchers).toEqual({ C: 66, B: 1113 });
    expect((await mockApi.invoices.list(FIRM, { kind: "sales" })).some((i) => i.number === 209)).toBe(false);
    reloadDb();
    expect(await balanceOf("cash")).toBe("476750.00");
  });

  test("stored data of another seed version is discarded", async () => {
    await mockApi.vouchers.save(FIRM, [{ draft: cashDraft() }]);
    db().version = SEED_VERSION + 1;
    commit();
    reloadDb();
    expect(db().version).toBe(SEED_VERSION);
    expect(await balanceOf("cash")).toBe("476750.00");
    // unreadable data is discarded too
    storage.setItem(DB_KEY, "{not json");
    reloadDb();
    expect(await balanceOf("cash")).toBe("476750.00");
  });

  test("the API hands out copies, never references into the database", async () => {
    const accounts = await mockApi.accounts.list(FIRM);
    accounts[0]!.name = "Changed";
    accounts.length = 0;
    const voucher = await mockApi.vouchers.get(FIRM, "C-62");
    voucher.lines[0]!.amount = "1.00";
    voucher.revisions.length = 0;
    const lookups = await mockApi.lookups.get(FIRM);
    lookups.chargeAccounts.length = 0;
    lookups.books.cash.bookAccountId = "x";

    expect((await mockApi.accounts.list(FIRM))[0]?.name).toBe("Cash");
    expect((await mockApi.vouchers.get(FIRM, "C-62")).lines[0]?.amount).toBe("12500.00");
    expect((await mockApi.vouchers.get(FIRM, "C-62")).revisions).toHaveLength(2);
    expect((await mockApi.lookups.get(FIRM)).chargeAccounts).toHaveLength(5);
    expect((await mockApi.lookups.get(FIRM)).books.cash.bookAccountId).toBe("cash");

    // and it keeps no reference to what it was given
    const draft = cashDraft();
    await mockApi.vouchers.save(FIRM, [{ draft }]);
    draft.lines[0]!.amount = "999999.00";
    expect((await mockApi.vouchers.get(FIRM, "C-66")).lines[0]?.amount).toBe("5000.00");
  });
});
