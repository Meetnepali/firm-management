import { GST_STATES } from "@fm/gst";
import { invoiceNo, type ComputedInvoice, type GstAmounts, type GstB2cRow, type GstInvoiceRow, type Gstr1, type Gstr3b, type Gstr3bSection, type HsnRow, type HsnSummary, type Invoice, type InvoiceKind, type TaxId } from "@fm/domain";
import { add, dec, isZero, percentOf, sub, type Money } from "@fm/money";
import { accountOf, computeFor } from "../ledger";
import { UNITS } from "../stock";
import type { FirmBooks } from "../types";

/**
 * GST reports. Only invoices carry GST detail, so every row here is a posted invoice of the books;
 * tax that exists only as an opening balance of a tax account is reported as "brought forward", never as rows.
 */

interface Computed {
  inv: Invoice;
  c: ComputedInvoice;
}

const ZERO: GstAmounts = { taxableValue: "0.00", igst: "0.00", cgst: "0.00", sgst: "0.00", tax: "0.00" };

const sum = (rows: GstAmounts[]): GstAmounts => ({
  taxableValue: add(...rows.map((r) => r.taxableValue)),
  igst: add(...rows.map((r) => r.igst)),
  cgst: add(...rows.map((r) => r.cgst)),
  sgst: add(...rows.map((r) => r.sgst)),
  tax: add(...rows.map((r) => r.tax)),
});

const taxOf = (c: ComputedInvoice, id: TaxId): Money => c.taxes.find((t) => t.id === id)?.amount ?? "0.00";

const amountsOf = (c: ComputedInvoice): GstAmounts => ({ taxableValue: c.taxableValue, igst: taxOf(c, "igst"), cgst: taxOf(c, "cgst"), sgst: taxOf(c, "sgst"), tax: add(...c.taxes.map((t) => t.amount)) });

/** Posted invoices of one kind dated in the range, oldest first, with their totals as the posting engine computes them. */
function invoicesOf(books: FirmBooks, kind: InvoiceKind, from: string, to: string): Computed[] {
  return books.invoices
    .filter((inv) => inv.kind === kind && inv.status !== "cancelled" && inv.date >= from && inv.date <= to)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.series === b.series ? a.number - b.number : a.series < b.series ? -1 : 1))
    .map((inv) => ({ inv, c: computeFor(inv, books) }));
}

const stateName = (code: string): string => GST_STATES[code] ?? code;
const plainRate = (c: ComputedInvoice, inv: Invoice): string => (c.taxed ? dec(inv.draft.gstRate === "" ? 0 : inv.draft.gstRate).toString() : "0");

function invoiceRow(books: FirmBooks, { inv, c }: Computed): GstInvoiceRow {
  const party = accountOf(books, inv.partyId);
  return {
    invoiceId: inv.id,
    kind: inv.kind,
    invoiceNo: invoiceNo(inv.series, inv.number),
    date: inv.date,
    partyId: inv.partyId,
    party: party?.name ?? inv.partyName,
    gstin: party?.gstin ?? "",
    placeOfSupply: inv.draft.placeOfSupply,
    placeOfSupplyName: stateName(inv.draft.placeOfSupply),
    invoiceValue: c.billAmount,
    ...amountsOf(c),
  };
}

/** Sum of the opening balances of tax accounts, as a positive amount on their natural side. */
const openingOf = (books: FirmBooks, side: "output" | "input"): Money => {
  const total = add(...Object.values(books.config.taxAccounts[side]).map((id) => accountOf(books, id)?.openingBalance ?? "0.00"));
  return side === "output" ? sub(0, total) : total;
};

/** GSTR-1: sales invoices to registered parties one by one (B2B), the rest summarised by place of supply and rate (B2C). */
export function gstr1(books: FirmBooks, from: string, to: string): Gstr1 {
  const sales = invoicesOf(books, "sales", from, to);
  const rows = sales.map((s) => ({ ...s, row: invoiceRow(books, s) }));
  const b2b = rows.filter((r) => r.row.gstin !== "").map((r) => r.row);

  const b2c: GstB2cRow[] = [];
  for (const { inv, c, row } of rows.filter((r) => r.row.gstin === "")) {
    const rate = plainRate(c, inv);
    let line = b2c.find((x) => x.placeOfSupply === row.placeOfSupply && x.rate === rate);
    if (!line) b2c.push((line = { placeOfSupply: row.placeOfSupply, placeOfSupplyName: row.placeOfSupplyName, rate, invoices: 0, ...ZERO }));
    Object.assign(line, sum([line, row]), { invoices: line.invoices + 1 });
  }
  b2c.sort((a, b) => (a.placeOfSupply === b.placeOfSupply ? Number(a.rate) - Number(b.rate) : a.placeOfSupply < b.placeOfSupply ? -1 : 1));

  return { from, to, b2b, b2bTotals: sum(b2b), b2c, b2cTotals: sum(b2c), totals: sum(rows.map((r) => r.row)), broughtForwardTax: openingOf(books, "output") };
}

/** GSTR-3B summary: output tax of the sales invoices, input tax credit of the purchase invoices, and the difference. */
export function gstr3b(books: FirmBooks, from: string, to: string): Gstr3b {
  const section = (kind: InvoiceKind): Gstr3bSection => {
    const list = invoicesOf(books, kind, from, to);
    return { ...sum(list.map((x) => amountsOf(x.c))), invoices: list.length };
  };
  const outward = section("sales");
  const inputCredit = section("purchase");
  return {
    from,
    to,
    outward,
    inputCredit,
    net: { igst: sub(outward.igst, inputCredit.igst), cgst: sub(outward.cgst, inputCredit.cgst), sgst: sub(outward.sgst, inputCredit.sgst), tax: sub(outward.tax, inputCredit.tax) },
    broughtForward: { output: openingOf(books, "output"), input: openingOf(books, "input") },
  };
}

const unitShort = (name: string): string => UNITS.find((u) => u.name === name)?.short ?? name;

/**
 * HSN summary of outward supplies: goods and service lines by HSN, unit and rate. Other charges
 * (freight, packing, discount) belong to no HSN and get a row of their own, so the totals equal GSTR-1.
 */
export function hsnSummary(books: FirmBooks, from: string, to: string): HsnSummary {
  const rows: HsnRow[] = [];
  const names = new Map<HsnRow, string[]>();
  const rowFor = (hsn: string, unit: string, rate: string, name: string): HsnRow => {
    let row = rows.find((r) => r.hsn === hsn && r.unit === unit && r.rate === rate);
    if (!row) rows.push((row = { hsn, description: "", unit, quantity: "0", rate, ...ZERO }));
    const list = names.get(row) ?? [];
    if (!list.includes(name)) names.set(row, [...list, name]);
    return row;
  };

  for (const { inv, c } of invoicesOf(books, "sales", from, to)) {
    const rate = plainRate(c, inv);
    const heads = (base: Money): Record<TaxId, Money> => {
      const of = (id: TaxId): Money => {
        const t = c.taxes.find((x) => x.id === id);
        return t ? percentOf(base, t.rate) : "0.00";
      };
      return { igst: of("igst"), cgst: of("cgst"), sgst: of("sgst") };
    };
    const lines: GstAmounts[] = [];
    for (const item of inv.draft.items) {
      const amount = c.lines[item.id]?.amount;
      const product = books.products.find((p) => p.id === item.productId);
      if (!product || amount === null || amount === undefined) continue;
      const tax = heads(amount);
      const line: GstAmounts = { taxableValue: amount, ...tax, tax: add(tax.igst, tax.cgst, tax.sgst) };
      lines.push(line);
      const row = rowFor(product.hsn, unitShort(product.unit), rate, product.name);
      // A line on the opposite side is a return: its amount is already negative, so is its quantity.
      const qty = dec(item.quantity === "" ? 0 : item.quantity).times(dec(amount).isNegative() ? -1 : 1);
      Object.assign(row, sum([row, line]), { quantity: dec(row.quantity).plus(qty).toString() });
    }
    // What the invoice carries beyond its item lines: the other charges and the tax on them.
    const all = amountsOf(c);
    const items = sum(lines);
    const rest: GstAmounts = { taxableValue: sub(all.taxableValue, items.taxableValue), igst: sub(all.igst, items.igst), cgst: sub(all.cgst, items.cgst), sgst: sub(all.sgst, items.sgst), tax: sub(all.tax, items.tax) };
    if (!isZero(rest.taxableValue) || !isZero(rest.tax)) Object.assign(rowFor("", "", rate, "Other charges (freight, packing, discount)"), sum([rowFor("", "", rate, ""), rest]));
  }

  for (const row of rows) row.description = (names.get(row) ?? []).filter(Boolean).join(", ");
  rows.sort((a, b) => (a.hsn === b.hsn ? Number(a.rate) - Number(b.rate) : a.hsn === "" ? 1 : b.hsn === "" ? -1 : a.hsn < b.hsn ? -1 : 1));
  return { from, to, rows, totals: sum(rows), broughtForwardTax: openingOf(books, "output") };
}
