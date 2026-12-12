import { gstTreatment, splitRate, type GstTreatment } from "@fm/gst";
import { add, amountInWords, isZero, mul, percentOf, roundOff, sub, toMoney, type Money } from "@fm/money";
import { CHARGE_ACCOUNTS, INVOICE_TYPES, naturalSide, TAX_ACCOUNT_NAMES } from "./invoice";
import type { ChargeAccount, ChargeRow, InvoiceDraft, InvoiceKind, InvoiceTotals, InvoiceTypeOption, TaxId } from "./invoice";

/** Typed-in numeric text → a string decimal.js accepts. */
export const num = (v: string): string => (v === "" || v === "." ? "0" : v);

export interface ComputedLine {
  /** Signed: a line on the opposite side (e.g. Dr on a sales invoice) reduces the bill. */
  amount: Money | null;
  tax: Money | null;
}

export interface ComputedCharge {
  row: ChargeRow;
  account: ChargeAccount;
  onAmount: Money | null;
  amount: Money;
  signed: Money;
}

export interface ComputedTax {
  id: TaxId;
  name: string;
  label: string;
  rate: string;
  onAmount: Money;
  amount: Money;
}

export interface ComputedInvoice {
  treatment: GstTreatment;
  taxed: boolean;
  lines: Record<string, ComputedLine>;
  subTotal: Money;
  charges: ComputedCharge[];
  taxableValue: Money;
  taxes: ComputedTax[];
  roundOff: Money;
  billAmount: Money;
  words: string;
}

/** Lookups the computation depends on; the defaults are the lists every firm starts with. */
export interface InvoiceRuleOptions {
  chargeAccounts?: ChargeAccount[];
  invoiceTypes?: InvoiceTypeOption[];
}

const negate = (v: Money): Money => sub("0", v);
const trimRate = (rate: string): string => (rate.includes(".") ? rate.replace(/0+$/, "").replace(/\.$/, "") : rate);

/** "Eleven Lakh … Rupees Only", the wording used on the invoice. */
export const billAmountInWords = (v: Money): string => {
  const words = amountInWords(v).replace(/^Rupees /, "");
  return words.includes(" and ") ? words.replace(" and ", " Rupees and ") : words.replace(/ Only$/, " Rupees Only");
};

/**
 * Totals of an invoice. The form shows them while typing and the server posts from them, so both use this one function.
 * An unknown charge account or invoice type falls back to the first of its list, as the form does.
 */
export function computeInvoice(draft: InvoiceDraft, kind: InvoiceKind, firmStateCode: string, options: InvoiceRuleOptions = {}): ComputedInvoice {
  const chargeAccounts = options.chargeAccounts?.length ? options.chargeAccounts : CHARGE_ACCOUNTS;
  const invoiceTypes = options.invoiceTypes?.length ? options.invoiceTypes : INVOICE_TYPES;
  const chargeAccountById = (id: string): ChargeAccount => chargeAccounts.find((c) => c.id === id) ?? chargeAccounts[0]!;

  const treatment = gstTreatment(firmStateCode, draft.placeOfSupply);
  const taxed = (invoiceTypes.find((t) => t.id === draft.invoiceTypeId) ?? invoiceTypes[0]!).taxed;
  const split = splitRate(Number(num(draft.gstRate)), treatment);
  const components = (
    treatment === "inter_state" ? [{ id: "igst", rate: split.igst }] : [{ id: "cgst", rate: split.cgst }, { id: "sgst", rate: split.sgst }]
  ) as Array<{ id: TaxId; rate: string }>;

  const lineAmounts = draft.items.map((item): Money | null => {
    if (!item.productId || item.quantity === "" || item.rate === "") return null;
    const amount = mul(num(item.quantity), num(item.rate));
    return item.side === naturalSide(kind) ? amount : negate(amount);
  });
  const subTotal = add(...lineAmounts.map((a) => a ?? "0"));

  const charges = draft.charges.map((row): ComputedCharge => {
    const amount = row.mode === "percent" ? percentOf(subTotal, num(row.value)) : toMoney(num(row.value));
    return {
      row,
      account: chargeAccountById(row.accountId),
      onAmount: row.mode === "percent" ? subTotal : null,
      amount,
      signed: row.sign === "+" ? amount : negate(amount),
    };
  });
  const chargesNet = add(...charges.map((c) => c.signed));
  const taxableValue = add(subTotal, chargesNet);

  // GST is rounded per line (and once on the net other charges), then summed per tax account.
  const taxOn = (base: Money, rate: string): Money => (taxed ? percentOf(base, rate) : "0.00");
  const taxes = taxed
    ? components.map(({ id, rate }): ComputedTax => ({
        id,
        name: TAX_ACCOUNT_NAMES[id].name,
        label: `${TAX_ACCOUNT_NAMES[id].short} ${trimRate(rate)}%`,
        rate,
        onAmount: taxableValue,
        amount: add(...lineAmounts.map((a) => taxOn(a ?? "0", rate)), taxOn(chargesNet, rate)),
      }))
    : [];

  const lines: Record<string, ComputedLine> = {};
  draft.items.forEach((item, i) => {
    const amount = lineAmounts[i] ?? null;
    lines[item.id] = { amount, tax: amount === null ? null : add(...components.map((c) => taxOn(amount, c.rate))) };
  });

  const total = add(taxableValue, ...taxes.map((t) => t.amount));
  const ro = roundOff(total);
  const billAmount = add(total, ro);
  return {
    treatment,
    taxed,
    lines,
    subTotal,
    charges,
    taxableValue,
    taxes,
    roundOff: isZero(ro) ? "0.00" : ro,
    billAmount,
    words: billAmountInWords(billAmount),
  };
}

/** The figures of a computed invoice that are stored with the saved document. */
export function invoiceTotals(computed: ComputedInvoice): InvoiceTotals {
  const tax = (id: TaxId): Money => computed.taxes.find((t) => t.id === id)?.amount ?? "0.00";
  return {
    treatment: computed.treatment,
    taxed: computed.taxed,
    subTotal: computed.subTotal,
    chargesTotal: add(...computed.charges.map((c) => c.signed)),
    taxableValue: computed.taxableValue,
    igst: tax("igst"),
    cgst: tax("cgst"),
    sgst: tax("sgst"),
    taxTotal: add(...computed.taxes.map((t) => t.amount)),
    roundOff: computed.roundOff,
    billAmount: computed.billAmount,
  };
}

export interface InvoiceErrors {
  party?: string;
  items?: string;
  number?: string;
}

export function validateInvoice(draft: InvoiceDraft): InvoiceErrors {
  const errors: InvoiceErrors = {};
  if (!draft.partyId) errors.party = "Choose a party";
  if (!/^\d+$/.test(draft.number)) errors.number = "Enter a number";
  const filled = draft.items.filter((i) => i.productId);
  const positive = (v: string) => v !== "" && !isZero(num(v));
  if (filled.length === 0) errors.items = "Add at least one item with quantity and rate";
  else if (filled.some((i) => !positive(i.quantity) || !positive(i.rate))) errors.items = "Every item needs a quantity and a rate";
  return errors;
}
