import { describe, expect, test } from "vitest";
import { billAmountInWords, computeInvoice, invoiceTotals, num, validateInvoice } from "./invoice-rules";
import type { ChargeRow, InvoiceDraft, ItemRow } from "./invoice";

const item = (patch: Partial<ItemRow>): ItemRow => ({ id: "item-1", productId: "bleaching-earth-pure-choice", classification: "Goods", bags: "", side: "Cr", quantity: "", unit: "Kilogram", rate: "", ...patch });
const charge = (accountId: string, sign: "+" | "-", mode: "percent" | "amount", value: string): ChargeRow => ({ id: `charge-${accountId}`, accountId, sign, mode, value });

/** Design 07: AD / 209 to Frigorifico Allana, 35,000 Kg at 29.00, Maharashtra, from a Gujarat firm. */
const sample = (patch: Partial<InvoiceDraft> = {}): InvoiceDraft => ({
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
  items: [item({ bags: "1400", quantity: "35000", rate: "29.00" }), item({ id: "item-2", productId: null })],
  charges: [charge("discount", "-", "percent", "0"), charge("insurance", "+", "percent", "0"), charge("freight", "+", "amount", "0")],
  eway: null,
  ...patch,
});

describe("computeInvoice", () => {
  test("the design's sample invoice AD / 209: 18% IGST on 10,15,000", () => {
    const c = computeInvoice(sample(), "sales", "24");
    expect(c.treatment).toBe("inter_state");
    expect(c.taxed).toBe(true);
    expect(c.subTotal).toBe("1015000.00");
    expect(c.taxableValue).toBe("1015000.00");
    expect(c.taxes).toEqual([{ id: "igst", name: "Integrated Tax (IGST)", label: "IGST 18%", rate: "18", onAmount: "1015000.00", amount: "182700.00" }]);
    expect(c.roundOff).toBe("0.00");
    expect(c.billAmount).toBe("1197700.00");
    expect(c.words).toBe("Eleven Lakh Ninety Seven Thousand Seven Hundred Rupees Only");
    expect(c.lines["item-1"]).toEqual({ amount: "1015000.00", tax: "182700.00" });
    expect(c.lines["item-2"]).toEqual({ amount: null, tax: null });
    expect(c.charges.map((x) => [x.account.id, x.amount, x.signed, x.onAmount])).toEqual([
      ["discount", "0.00", "0.00", "1015000.00"],
      ["insurance", "0.00", "0.00", "1015000.00"],
      ["freight", "0.00", "0.00", null],
    ]);
  });

  test("same state: the rate is split into CGST and SGST", () => {
    const c = computeInvoice(sample({ placeOfSupply: "24" }), "sales", "24");
    expect(c.treatment).toBe("intra_state");
    expect(c.taxes.map((t) => [t.id, t.label, t.amount])).toEqual([
      ["cgst", "CGST 9%", "91350.00"],
      ["sgst", "SGST 9%", "91350.00"],
    ]);
    expect(c.billAmount).toBe("1197700.00");
  });

  test("other charges change the taxable value; a discount is negative", () => {
    const c = computeInvoice(
      sample({ charges: [charge("discount", "-", "percent", "2"), charge("insurance", "+", "percent", "0.5"), charge("freight", "+", "amount", "12500")] }),
      "sales",
      "24",
    );
    expect(c.charges.map((x) => x.signed)).toEqual(["-20300.00", "5075.00", "12500.00"]);
    expect(c.taxableValue).toBe("1012275.00");
    // tax is rounded per line and once on the net charges: 182700.00 + (−2725.00 × 18% = −490.50)
    expect(c.taxes[0]?.amount).toBe("182209.50");
    expect(c.roundOff).toBe("0.50");
    expect(c.billAmount).toBe("1194485.00");
    const totals = invoiceTotals(c);
    expect(totals).toMatchObject({ subTotal: "1015000.00", chargesTotal: "-2725.00", taxableValue: "1012275.00", igst: "182209.50", cgst: "0.00", sgst: "0.00", taxTotal: "182209.50", roundOff: "0.50", billAmount: "1194485.00" });
  });

  test("the bill is rounded to the nearest rupee", () => {
    const c = computeInvoice(sample({ items: [item({ quantity: "1900", rate: "0.90" })] }), "sales", "24");
    expect(c.subTotal).toBe("1710.00");
    expect(c.taxes[0]?.amount).toBe("307.80");
    expect(c.roundOff).toBe("0.20");
    expect(c.billAmount).toBe("2018.00");
  });

  test("a line on the opposite side is a return and reduces the bill", () => {
    const c = computeInvoice(sample({ items: [item({ quantity: "1000", rate: "29" }), item({ id: "item-2", side: "Dr", quantity: "100", rate: "29" })] }), "sales", "24");
    expect(c.lines["item-2"]?.amount).toBe("-2900.00");
    expect(c.subTotal).toBe("26100.00");
    // on a purchase invoice Dr is the natural side
    expect(computeInvoice(sample({ items: [item({ side: "Dr", quantity: "100", rate: "29" })] }), "purchase", "24").subTotal).toBe("2900.00");
  });

  test("a bill of supply carries no tax", () => {
    const c = computeInvoice(sample({ invoiceTypeId: "bill-of-supply" }), "sales", "24");
    expect(c.taxed).toBe(false);
    expect(c.taxes).toEqual([]);
    expect(c.billAmount).toBe("1015000.00");
  });

  test("lookups can be passed in; an unknown id falls back to the first entry", () => {
    const options = {
      chargeAccounts: [{ id: "cartage", name: "Cartage", summaryLabel: "Cartage", defaultSign: "+" as const, defaultMode: "amount" as const }],
      invoiceTypes: [{ id: "exempt", name: "Exempt", taxed: false }],
    };
    const c = computeInvoice(sample({ charges: [charge("freight", "+", "amount", "100")] }), "sales", "24", options);
    expect(c.charges[0]?.account.id).toBe("cartage");
    expect(c.taxed).toBe(false);
    expect(c.billAmount).toBe("1015100.00");
  });
});

test("amount in words, as printed on the invoice", () => {
  expect(billAmountInWords("1197700.00")).toBe("Eleven Lakh Ninety Seven Thousand Seven Hundred Rupees Only");
  expect(billAmountInWords("2018.50")).toBe("Two Thousand Eighteen Rupees and Fifty Paise Only");
});

test("num turns typed text into something decimal.js accepts", () => {
  expect(num("")).toBe("0");
  expect(num(".")).toBe("0");
  expect(num("12.5")).toBe("12.5");
});

describe("validateInvoice", () => {
  test("the sample invoice is valid", () => {
    expect(validateInvoice(sample())).toEqual({});
  });
  test("party, number and items are required", () => {
    expect(validateInvoice(sample({ partyId: null, number: "", items: [item({ productId: null })] }))).toEqual({
      party: "Choose a party",
      number: "Enter a number",
      items: "Add at least one item with quantity and rate",
    });
    expect(validateInvoice(sample({ items: [item({ quantity: "0", rate: "29" })] }))).toEqual({ items: "Every item needs a quantity and a rate" });
  });
});
