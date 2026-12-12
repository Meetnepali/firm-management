import { add, sub } from "@fm/money";
import { beforeEach, describe, expect, test } from "vitest";
import { mockApi } from "..";
import { booksOf, resetDb } from "../db";
import { balanceOf } from "../ledger";

const FIRM = "adton";
const FY = { from: "2026-04-01", to: "2027-03-31" };
const NOV = { from: "2026-11-01", to: "2026-11-30" };

beforeEach(() => resetDb());

describe("day book", () => {
  test("every document in date order; debits equal credits overall and per document", async () => {
    const book = await mockApi.reports.dayBook(FIRM, FY);
    expect(book.documents.length).toBeGreaterThan(20);
    expect(book.totalDebit).toBe(book.totalCredit);
    const dates = book.documents.map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
    for (const d of book.documents) {
      expect([d.voucherNo, add(...d.lines.map((l) => l.debit ?? "0"))]).toEqual([d.voucherNo, add(...d.lines.map((l) => l.credit ?? "0"))]);
    }
  });

  test("a range shows only its own documents, and a day without documents is empty", async () => {
    const day = await mockApi.reports.dayBook(FIRM, { from: "2026-11-12", to: "2026-11-12" });
    expect(day.documents.map((d) => d.voucherNo).sort()).toEqual(["AD / 204", "AD / 205", "C / 59", "PU / 83", "PU / 84"]);
    const none = await mockApi.reports.dayBook(FIRM, { from: "2026-12-20", to: "2026-12-21" });
    expect(none.documents).toEqual([]);
    expect(none.totalDebit).toBe("0.00");
  });

  test("a cancelled voucher drops out", async () => {
    await mockApi.vouchers.cancel(FIRM, "C-62");
    const day = await mockApi.reports.dayBook(FIRM, { from: "2026-11-16", to: "2026-11-16" });
    expect(day.documents.map((d) => d.voucherNo)).not.toContain("C / 62");
  });
});

describe("cash book and bank book", () => {
  test("cash book closing equals the Cash balance; receipts and payments are its debit and credit", async () => {
    const cash = await mockApi.reports.bookLedger(FIRM, { book: "cash", ...FY });
    expect(cash.accountId).toBe("cash");
    expect(cash.closing).toBe(balanceOf(booksOf(FIRM), "cash"));
    expect(cash.closing).toBe(add(cash.opening, cash.totalDebit, sub(0, cash.totalCredit)));
    expect(cash.accounts.map((a) => a.id)).toContain("cash");
  });

  test("bank book defaults to the HDFC current account and can be switched to another bank account", async () => {
    const bank = await mockApi.reports.bookLedger(FIRM, { book: "bank", ...FY });
    expect(bank.accountId).toBe("hdfc-ca");
    expect(bank.closing).toBe(balanceOf(booksOf(FIRM), "hdfc-ca"));
    const other = await mockApi.reports.bookLedger(FIRM, { book: "bank", accountId: "hdfc-cc", ...FY });
    expect(other.accountId).toBe("hdfc-cc");
    expect(other.closing).toBe(balanceOf(booksOf(FIRM), "hdfc-cc"));
    await expect(mockApi.reports.bookLedger(FIRM, { book: "bank", accountId: "cash", ...FY })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("a period brings the earlier entries forward", async () => {
    const cash = await mockApi.reports.bookLedger(FIRM, { book: "cash", ...NOV });
    const year = await mockApi.reports.bookLedger(FIRM, { book: "cash", ...FY });
    expect(cash.closing).toBe(year.closing);
    expect(cash.opening).not.toBe(year.opening);
  });
});

describe("trial balance", () => {
  test("ties, as on any date", async () => {
    for (const asOn of [undefined, "2026-06-30", "2026-11-16"]) {
      const tb = await mockApi.reports.trialBalance(FIRM, asOn ? { asOn } : {});
      expect([asOn, tb.totalDebit]).toEqual([asOn, tb.totalCredit]);
    }
  });
});

describe("GSTR-1", () => {
  test("totals equal the output tax posted by the listed invoices", async () => {
    const r = await mockApi.reports.gstr1(FIRM, NOV);
    expect(r.b2b.map((x) => x.invoiceNo)).toEqual(["AD / 204", "AD / 205", "AD / 206", "AD / 207", "AD / 208"]);
    expect(r.b2b.every((x) => x.gstin.length === 15)).toBe(true);
    const out = (await mockApi.reports.dayBook(FIRM, NOV)).documents
      .filter((d) => d.docType === "sales")
      .flatMap((d) => d.lines)
      .filter((l) => l.accountId.startsWith("output-"));
    expect(add(...out.map((l) => l.credit ?? "0"))).toBe(r.totals.tax);
    expect(r.totals.tax).toBe(add(r.totals.igst, r.totals.cgst, r.totals.sgst));
    expect(r.totals.taxableValue).toBe(add(r.b2bTotals.taxableValue, r.b2cTotals.taxableValue));
    // Gokul Agro (Gujarat, same state as the firm): CGST + SGST; Frigorifico (Maharashtra): IGST.
    const allana = r.b2b.find((x) => x.invoiceNo === "AD / 204");
    expect([allana?.igst, allana?.cgst, allana?.placeOfSupplyName]).toEqual(["7830.00", "0.00", "Maharashtra"]);
    const gokul = r.b2b.find((x) => x.invoiceNo === "AD / 205");
    expect([gokul?.igst, gokul?.cgst, gokul?.sgst]).toEqual(["0.00", "3996.00", "3996.00"]);
  });

  test("a sale to an unregistered party is B2C and still equals the postings", async () => {
    const before = await mockApi.reports.gstr1(FIRM, NOV);
    expect(before.b2c).toEqual([]);
    const item = { id: "i1", productId: "bentonite", classification: "Goods" as const, bags: "", side: "Cr" as const, quantity: "1000", unit: "Kilogram", rate: "10.00" };
    await mockApi.invoices.save(FIRM, {
      kind: "sales",
      draft: {
        series: "AD", number: "", date: "2026-11-16", payment: "Debit", invoiceTypeId: "tax", ledgerAccountId: "sales", partyId: "abc-enterprise", shippingAddress: "", placeOfSupply: "24", gstRate: "18",
        items: [item], charges: [], eway: null,
      },
    });
    const r = await mockApi.reports.gstr1(FIRM, NOV);
    expect(r.b2c.map((x) => [x.placeOfSupply, x.rate, x.invoices, x.taxableValue, x.cgst, x.sgst])).toEqual([["24", "18", 1, "10000.00", "900.00", "900.00"]]);
    expect(r.b2b.length).toBe(5);
    expect(sub(r.totals.tax, before.totals.tax)).toBe("1800.00");
    // Seeded output tax is mostly a balance brought forward: only the documents are listed.
    expect((await mockApi.reports.gstr1(FIRM, FY)).broughtForwardTax).not.toBe("0.00");
  });

  test("a period without invoices is empty", async () => {
    const r = await mockApi.reports.gstr1(FIRM, { from: "2026-12-01", to: "2026-12-31" });
    expect(r.b2b).toEqual([]);
    expect(r.totals.tax).toBe("0.00");
  });
});

describe("GSTR-3B", () => {
  test("net payable = output tax less input tax credit", async () => {
    const r = await mockApi.reports.gstr3b(FIRM, NOV);
    const g1 = await mockApi.reports.gstr1(FIRM, NOV);
    expect(r.outward.tax).toBe(g1.totals.tax);
    expect(r.outward.invoices).toBe(5);
    expect(r.inputCredit.invoices).toBe(4);
    expect(r.net.tax).toBe(sub(r.outward.tax, r.inputCredit.tax));
    expect(r.net.igst).toBe(sub(r.outward.igst, r.inputCredit.igst));
    expect(r.net.cgst).toBe(sub(r.outward.cgst, r.inputCredit.cgst));
  });
});

describe("HSN summary", () => {
  test("totals equal GSTR-1, and quantities are per HSN", async () => {
    const hsn = await mockApi.reports.hsnSummary(FIRM, NOV);
    const g1 = await mockApi.reports.gstr1(FIRM, NOV);
    expect(hsn.totals).toEqual(g1.totals);
    const be = hsn.rows.find((r) => r.hsn === "38029019");
    expect([be?.unit, be?.quantity]).toEqual(["Kg", "7400"]);
  });
});

describe("TDS report", () => {
  test("lists the vouchers with TDS and the party-wise total, honestly without sections", async () => {
    const r = await mockApi.reports.tds(FIRM, FY);
    expect(r.sectionRecorded).toBe(false);
    expect(r.vouchers.map((v) => [v.voucherNo, v.party, v.tds])).toEqual([["B / 1110", "A.D. Engineers", "1000.00"]]);
    expect(r.parties).toEqual([{ partyId: "ad-engineers", party: "A.D. Engineers", pan: "AAVPP9898E", vouchers: 1, amount: "50000.00", tds: "1000.00" }]);
    expect(r.totalTds).toBe("1000.00");
    expect(r.totalTds).toBe(add(...r.parties.map((p) => p.tds)));
  });

  test("a new voucher with TDS appears, and an empty period is empty", async () => {
    await mockApi.vouchers.save(FIRM, [
      { draft: { book: "cash", date: "2026-11-16", type: "payment", bookAccountId: "cash", reverseCharge: false, lines: [{ drCr: "Dr", accountId: "aarohi", amount: "10000.00", tdsAmount: "100.00", narration: "Freight" }] } },
    ]);
    const r = await mockApi.reports.tds(FIRM, FY);
    expect(r.totalTds).toBe("1100.00");
    expect((await mockApi.reports.tds(FIRM, { from: "2026-05-01", to: "2026-05-31" })).vouchers).toEqual([]);
  });
});
