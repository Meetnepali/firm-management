import { GST_STATES } from "@fm/gst";
import { computeInvoice, invoiceNo, invoiceTotals, netOf, type Book, type Invoice, type InvoiceKind, type ItemRow, type PaymentMode, type Voucher, type VoucherLine, type VoucherType } from "@fm/domain";
import { dec, sub, type Money } from "@fm/money";
import { balances } from "../ledger";
import { costRateOf, factsClosing, stockMovements, stockOnHand } from "../stock";
import type { FirmBooks, FirmRecord, JournalEntry, OpeningBill, ProductRecord } from "../types";
import { ADTON_STOCK_FACTS, ALT_UNIT, PRODUCT_FAMILIES, PRODUCT_GROUPS, SLOW_MOVING_DAYS, STOCK_DAILY_RANGE, STOCK_PERIOD } from "./adtonStock";
import { account, party, standardAccounts, standardConfig, withOpening, type AccountSeed } from "./common";

/**
 * The books of Adton Bleach Chem LLP (Gujarat, state code 24): ONE account master, ONE product master
 * and the seeded documents. Opening balances are not written down here: they are derived backwards
 * from `CLOSING`, the balance every account must show once all seeded documents are posted, so that
 * the figures drawn in the design come out exactly (dashboard 03, account picker, reports, analytics).
 */

const FY_START = "2026-04-01";
const USER = "Demo User";

/** Value of all stock at cost on the dashboard (design 03). Stock analytics itemises only part of it. */
const STOCK_VALUE = "18474302.00";

// ── account master ──────────────────────────────────────────────────────────────────────────────

const std = (id: string): AccountSeed => {
  const found = standardAccounts().find((a) => a.id === id);
  if (!found) throw new Error(`No standard account "${id}"`);
  return found;
};

const debtor = (id: string, name: string, extra: Partial<AccountSeed> = {}): AccountSeed => account(id, name, "party", "sundry-debtors", extra);
const creditor = (id: string, name: string, extra: Partial<AccountSeed> = {}): AccountSeed => account(id, name, "party", "sundry-creditors", extra);
const terms = (creditDays: number, creditLimit: Money): Partial<AccountSeed> => ({ creditDays, creditLimit, paymentTerms: `${creditDays} days` });

/** In chart order: this is also the order of the lines within a group of the Profit & Loss and Balance Sheet. */
const ACCOUNTS: AccountSeed[] = [
  // Cash and bank books, in the order of the dashboard's "Cash & bank books".
  std("cash"),
  std("bank"),
  account("hdfc-ca", "HDFC Bank C/A No. 99992122122120", "bank", "bank-accounts", { shortName: "HDFC C/A" }),
  account("hdfc-loan", "HDFC Bank Loan", "bank", "bank-borrowings"),
  account("hdfc-cc", "HDFC C.C. A/c No. 50200086553641", "bank", "bank-borrowings"),

  // Parties of the account picker design (06).
  creditor("20-microns", "20 Microns Ltd", { gstin: "24AAACZ0580B1ZS", pan: "AAACZ0580B", city: "Nagor", state: "Gujarat" }),
  creditor("ak-soni", "A K Soni", { state: "Gujarat" }),
  creditor("a-ritus", "A Ritus and Company", { gstin: "24AOEPK4309J1Z3", pan: "AOEPK4309J", city: "Navrangpura", state: "Gujarat" }),
  creditor("ad-engineers", "A.D. Engineers", { gstin: "24AAVPP9898E1ZP", pan: "AAVPP9898E", city: "Naroda", state: "Gujarat" }),
  creditor("aarohi", "Aarohi Logistics", {
    gstin: "24GDNPP8188N1ZD",
    pan: "GDNPP8188N",
    city: "Mundra",
    state: "Gujarat",
    creditDays: 15,
    creditLimit: "500000.00",
    paymentTerms: "15 days",
    addresses: [{ label: "Unit 4, Bhiwandi Logistics Park, Mumbai", stateCode: "27" }],
  }),
  creditor("aarti-sarkar", "Aarti Sarkar", { state: "Gujarat" }),
  debtor("aavad", "Aavad Instrument Pvt. Ltd.", { gstin: "24AAXCA8978K1ZL", pan: "AAXCA8978K", city: "Kadi", state: "Gujarat" }),
  debtor("abc-enterprise", "ABC Enterprise", { state: "Gujarat" }),
  creditor("abdulkarim", "Abdulkarim Musabhai", { gstin: "24AJHPH7047N1ZW", pan: "AJHPH7047N", city: "Kutch", state: "Gujarat" }),
  debtor("abhay-solvents", "Abhay Solvents Pvt. Ltd.", { gstin: "29AACCA1284D1ZY", pan: "AACCA1284D", city: "Koppal", state: "Karnataka" }),
  debtor("abhi-thakkar", "Abhi Thakkar", { state: "Gujarat" }),
  creditor("accurate-hardware", "Accurate Hardware And Tools", { city: "Ta Morbi", state: "Gujarat" }),
  debtor("frigorifico-allana", "Frigorifico Allana Private Limited", {
    shortName: "Frigorifico Allana Pvt. Ltd.",
    gstin: "27AAACF0861F1ZY",
    pan: "AAACF0861F",
    city: "Raigad",
    state: "Maharashtra",
    creditDays: 0,
    creditLimit: "0.00",
    paymentTerms: "30 days",
    addresses: [
      { label: "Village Sarsan, Khalapur, Raigad", stateCode: "27" },
      { label: "Allana House, Colaba, Mumbai", stateCode: "27" },
      { label: "Plot A-12, Sahibabad Industrial Area, Ghaziabad", stateCode: "09" },
    ],
  }),
  creditor("jagdish-amaliyar", "Jagdish Amaliyar", { state: "Gujarat" }),

  // Customers named in Outstanding and in stock analytics.
  party("sanjivani", "Sanjivani Edible Oils", "sundry-debtors", "27", "AAKFS4521M", "Latur", "Maharashtra", terms(30, "3500000.00")),
  party("riddhi", "Riddhi Refineries", "sundry-debtors", "24", "AAHFR7310K", "Rajkot", "Gujarat", terms(45, "3000000.00")),
  party("ruchi-soya", "Ruchi Soya Industries", "sundry-debtors", "23", "AAACR2892L", "Indore", "Madhya Pradesh", terms(30, "1500000.00")),
  party("gokul-agro", "Gokul Agro Resources", "sundry-debtors", "24", "AAECG6205P", "Gandhidham", "Gujarat", terms(30, "1000000.00")),
  party("nk-proteins", "N K Proteins", "sundry-debtors", "24", "AABCN5129H", "Kadi", "Gujarat", terms(30, "1000000.00")),
  party("adani-wilmar", "Adani Wilmar Ltd", "sundry-debtors", "24", "AABCA8056G", "Ahmedabad", "Gujarat", terms(30, "1500000.00")),
  party("cargill", "Cargill India Pvt Ltd", "sundry-debtors", "06", "AAACC2037F", "Gurugram", "Haryana", terms(45, "1500000.00")),
  party("kaleesuwari", "Kaleesuwari Refinery", "sundry-debtors", "33", "AABCK2691E", "Chennai", "Tamil Nadu", terms(60, "1500000.00")),
  party("shree-chem", "Shree Chem Traders", "sundry-debtors", "24", "ABWFS3378D", "Ankleshwar", "Gujarat"),
  party("narmada-recyclers", "Narmada Effluent Recyclers", "sundry-debtors", "24", "AAOFN8846C", "Bharuch", "Gujarat"),

  // Suppliers and transporters.
  party("ashapura", "Ashapura Minechem Ltd", "sundry-creditors", "24", "AAACA4287B", "Bhuj", "Gujarat", terms(30, "0.00")),
  party("kutch-bentoclay", "Kutch Bentoclay", "sundry-creditors", "24", "AAJFK5512R", "Kutch", "Gujarat", terms(30, "0.00")),
  party("gujarat-mineral", "Gujarat Mineral Traders", "sundry-creditors", "24", "AANFG2206Q", "Bhavnagar", "Gujarat", terms(30, "0.00")),
  party("gacl", "Gujarat Alkalies & Chemicals Ltd", "sundry-creditors", "24", "AAACG8896M", "Vadodara", "Gujarat", terms(15, "0.00")),
  party("meghmani", "Meghmani Finechem", "sundry-creditors", "24", "AAFCM9532J", "Dahej", "Gujarat", terms(15, "0.00")),
  party("hindalco", "Hindalco Industries (Birla Copper)", "sundry-creditors", "24", "AAACH1201R", "Dahej", "Gujarat", terms(15, "0.00")),
  party("gsfc", "Gujarat State Fertilizers", "sundry-creditors", "24", "AAACG7996A", "Vadodara", "Gujarat", terms(15, "0.00")),
  party("raza-transport", "Raza Transport", "sundry-creditors", "24", "AAVFR6140N", "Gandhidham", "Gujarat"),
  party("kutch-carriers", "Kutch Carriers", "sundry-creditors", "24", "AAGFK4521L", "Bhuj", "Gujarat"),

  // Capital and liabilities.
  std("partners-capital"),
  std("output-igst"),
  std("output-cgst"),
  std("output-sgst"),
  std("tds-payable"),

  // Assets.
  account("plant-machinery", "Plant & machinery", "other", "fixed-assets"),
  account("factory-building", "Factory building", "other", "fixed-assets"),
  account("vehicles", "Vehicles", "other", "fixed-assets"),
  std("stock"),
  std("input-igst"),
  std("input-cgst"),
  std("input-sgst"),
  account("deposits-advances", "Deposits & advances", "other", "deposits-advances"),
  std("tds-receivable"),

  // Income.
  std("sales"),
  account("sales-export", "Sales (Export)", "income", "sales"),
  account("sales-job-work", "Job Work Income", "income", "sales"),
  std("discount-received"),

  // Expenses.
  std("purchase"),
  account("purchase-import", "Purchase (Import)", "expense", "purchase"),
  account("purchase-packing", "Packing Material Purchase", "expense", "purchase"),
  account("power-fuel", "Power & fuel", "expense", "direct-expenses"),
  account("wages", "Wages", "expense", "direct-expenses"),
  account("packing-material", "Packing material", "expense", "direct-expenses"),
  std("freight"),
  std("freight-inward"),
  std("insurance-charges"),
  std("packing-forwarding"),
  std("loading-unloading"),
  account("salaries", "Salaries", "expense", "indirect-expenses"),
  account("interest-bank-loan", "Interest on bank loan", "expense", "indirect-expenses"),
  account("depreciation", "Depreciation", "expense", "indirect-expenses"),
  std("office-exp"),
  std("discount-allowed"),
  std("round-off"),
];

/**
 * Balance of every account after the seeded documents (positive = Dr); accounts not listed close at 0.00.
 * The partners' capital is the balancing figure: with it the trial balance adds up to zero.
 */
const CLOSING: Record<string, Money> = {
  // Dashboard 03 and the account picker.
  cash: "476750.00",
  "hdfc-ca": "-5557043.69",
  // The Bank tile (−4,03,85,174.14) is the sum of the bank books. All three are borrowings (credit balances).
  "hdfc-loan": "-30360101.35",
  "hdfc-cc": "-4468029.10",
  aarohi: "196.00",

  // Receivables: Outstanding 1,28,08,363.07.
  "frigorifico-allana": "3835500.50",
  sanjivani: "2770000.00",
  riddhi: "2722000.00",
  "abc-enterprise": "41153.50",
  "ruchi-soya": "642080.00",
  "gokul-agro": "452392.00",
  "nk-proteins": "386032.32",
  "adani-wilmar": "376108.00",
  cargill: "615250.25",
  kaleesuwari: "967846.50",

  // Payables: Sundry creditors 2,36,48,920.15 (net of Aarohi's 196.00 Dr).
  ashapura: "-8412650.00",
  "kutch-bentoclay": "-4236480.40",
  "gujarat-mineral": "-1984300.00",
  gacl: "-2318760.25",
  meghmani: "-1126540.00",
  hindalco: "-3164225.50",
  gsfc: "-1405960.00",
  "raza-transport": "-412600.00",
  "kutch-carriers": "-587600.00",

  "partners-capital": "-36800000.00",
  // GST payable 6,18,345.00, TDS payable 1,27,590.64, GST input credit 8,62,410.50.
  "output-igst": "-352180.00",
  "output-cgst": "-133082.50",
  "output-sgst": "-133082.50",
  "tds-payable": "-127590.64",
  "input-igst": "214630.50",
  "input-cgst": "323890.00",
  "input-sgst": "323890.00",

  "plant-machinery": "62540000.00",
  "factory-building": "21000000.00",
  vehicles: "1860000.00",
  "deposits-advances": "1245000.00",
  // Opening stock of the year; the closing stock is valued from the product master.
  stock: "16210450.00",

  // Profit & Loss.
  sales: "-209476096.00",
  purchase: "148539212.36",
  "power-fuel": "21840600.00",
  wages: "9635200.00",
  "packing-material": "4127880.00",
  freight: "84200.00",
  salaries: "3840000.00",
  "interest-bank-loan": "3692410.00",
  depreciation: "2275000.00",
  "office-exp": "18650.00",
};

/** Bills behind the receivables brought forward. With the seeded invoices and receipts they give the ageing of Outstanding. */
const OPENING_BILLS: Array<[accountId: string, ref: string, date: string, amount: Money]> = [
  ["frigorifico-allana", "AD / 141", "2026-09-02", "430000.00"],
  ["frigorifico-allana", "AD / 172", "2026-10-03", "1265000.00"],
  ["frigorifico-allana", "AD / 196", "2026-10-24", "1197700.00"],
  ["frigorifico-allana", "AD / 201", "2026-11-05", "891470.50"],
  ["sanjivani", "AD / 168", "2026-09-29", "920000.00"],
  ["sanjivani", "AD / 199", "2026-10-30", "1802505.00"],
  ["riddhi", "AD / 109", "2026-07-28", "512000.00"],
  ["riddhi", "AD / 137", "2026-08-27", "760000.00"],
  ["riddhi", "AD / 175", "2026-10-06", "1450000.00"],
  ["abc-enterprise", "AD / 131", "2026-08-20", "75000.00"],
  ["abc-enterprise", "AD / 178", "2026-10-10", "15000.00"],
  ["abc-enterprise", "AD / 189", "2026-10-20", "41153.50"],
  ["abc-enterprise", "AD / 203", "2026-11-10", "41153.50"],
  ["ruchi-soya", "AD / 198", "2026-10-29", "576000.00"],
  ["gokul-agro", "AD / 200", "2026-11-03", "400000.00"],
  ["nk-proteins", "AD / 202", "2026-11-07", "386032.32"],
  ["adani-wilmar", "AD / 197", "2026-10-27", "340000.00"],
  ["cargill", "AD / 139", "2026-08-29", "615250.25"],
  ["kaleesuwari", "AD / 98", "2026-07-14", "967846.50"],
  ["aavad", "AD / 192", "2026-10-22", "75000.00"],
  ["abhi-thakkar", "AD / 194", "2026-10-23", "25000.00"],
];

// ── product master ──────────────────────────────────────────────────────────────────────────────

type ProductSeed = Omit<ProductRecord, "openingStock"> & {
  /** Stock on hand after the seeded invoices, for products that are not part of stock analytics. */
  closingStock?: string;
};

const GRADE = { hsn: "38029019", classification: "Goods", kind: "finished", groupId: "bleaching-earth", parentId: "bleaching-earth", unit: "Kilogram", bagSize: "25", gstRate: "18" } as const;
const RAW = { classification: "Goods", kind: "raw", groupId: "raw-material", unit: "Kilogram", gstRate: "18" } as const;

/** In the display order of stock analytics, then the items only the invoice form uses. */
const PRODUCTS: ProductSeed[] = [
  { ...RAW, id: "bentonite", name: "Bentonite", hsn: "25081090", salesRate: "10.50", purchaseRate: "8.20" },
  // The invoice design's "Activated Bleaching Earth" is this grade: the sample invoice AD / 209 sells it.
  { ...GRADE, id: "bleaching-earth-pure-choice", name: "Pure Choice", printName: "Activated Bleaching Earth", gradeNo: 1, salesRate: "29.00", purchaseRate: "21.50" },
  { ...GRADE, id: "bleaching-earth-hyper-clean", name: "Hyper Clean", printName: "Activated Bleaching Earth (Hyper Clean)", gradeNo: 2, salesRate: "28.00", purchaseRate: "22.00" },
  { ...GRADE, id: "bleaching-earth-crystal-brite", name: "Crystal Brite", printName: "Activated Bleaching Earth (Crystal Brite)", gradeNo: 3, salesRate: "34.00", purchaseRate: "25.00" },
  { ...RAW, id: "hydrochloric-acid", name: "Hydrochloric Acid", hsn: "28061000", salesRate: "15.50", purchaseRate: "12.60" },
  { ...RAW, id: "sulphuric-acid", name: "Sulphuric Acid", hsn: "28070010", salesRate: "14.50", purchaseRate: "10.60" },
  { id: "spent-acid", name: "Spent Acid", alias: "Used acid", hsn: "38249900", classification: "Goods", kind: "by-product", groupId: "by-product", unit: "Kilogram", salesRate: "0.90", purchaseRate: "0.90", gstRate: "18" },
  { id: "hdpe-bag", name: "HDPE Woven Bag 25 kg", hsn: "39232990", classification: "Goods", kind: "packing", unit: "Nos", salesRate: "12.00", purchaseRate: "9.40", gstRate: "18", closingStock: "22600" },
  { id: "job-work", name: "Job Work Charges", hsn: "998842", classification: "Service", kind: "service", unit: "Nos", salesRate: "2500.00", purchaseRate: "2500.00", gstRate: "18", closingStock: "0" },
];

// ── cash and bank vouchers ──────────────────────────────────────────────────────────────────────

interface VoucherSeed {
  number: number;
  date: string;
  type: VoucherType;
  accountId: string;
  amount: string;
  tds?: string;
  narration: string;
  audited?: boolean;
  mode?: PaymentMode;
  chqNo?: string;
  at: string;
}

const BOOK = { cash: { series: "C", accountId: "cash" }, bank: { series: "B", accountId: "hdfc-ca" } } as const;

const voucher = (book: Book, r: VoucherSeed): Voucher => {
  const { series, accountId: bookAccountId } = BOOK[book];
  const tds = r.tds ?? "0.00";
  const line: VoucherLine = {
    id: `${series}${r.number}-1`,
    drCr: r.type === "payment" ? "Dr" : "Cr",
    accountId: r.accountId,
    amount: r.amount,
    tdsAmount: tds,
    netAmount: netOf(r.amount, tds),
    narration: r.narration,
  };
  return {
    id: `${series}-${r.number}`,
    book,
    series,
    number: r.number,
    date: r.date,
    type: r.type,
    bookAccountId,
    reverseCharge: false,
    lines: [line],
    payment: book === "bank" ? { mode: r.mode ?? "NEFT", instrumentNo: r.chqNo ?? "", instrumentDate: r.date } : undefined,
    status: "posted",
    audited: r.audited ?? false,
    version: 1,
    revisions: [{ at: r.at, action: "created", by: USER }, ...(r.audited ? [{ at: `${r.date}T18:05:00+05:30`, action: "audited" as const, by: USER }] : [])],
  };
};

/**
 * Cash book. C / 60 … C / 65 are the vouchers of the cash list design (04) and stay exactly as drawn.
 * The earlier ones are the history the Cash ledger shows: they used to be a hard-coded journal in the reports.
 */
const CASH_VOUCHERS: VoucherSeed[] = [
  { number: 4, date: "2026-04-05", type: "receipt", accountId: "sales", amount: "150000.00", narration: "Cash sales", audited: true, at: "2026-04-05T12:10:00+05:30" },
  { number: 11, date: "2026-05-18", type: "payment", accountId: "office-exp", amount: "6200.00", narration: "Stationery and printing", audited: true, at: "2026-05-18T15:30:00+05:30" },
  { number: 24, date: "2026-07-03", type: "payment", accountId: "aarohi", amount: "42296.00", narration: "Freight advance", audited: true, at: "2026-07-03T11:45:00+05:30" },
  { number: 33, date: "2026-08-21", type: "payment", accountId: "office-exp", amount: "10600.00", narration: "Office maintenance", audited: true, at: "2026-08-21T16:20:00+05:30" },
  { number: 41, date: "2026-09-15", type: "receipt", accountId: "abc-enterprise", amount: "75000.00", narration: "Cash received", audited: true, at: "2026-09-15T12:05:00+05:30" },
  { number: 52, date: "2026-10-09", type: "payment", accountId: "freight", amount: "42100.00", narration: "Freight charges", audited: true, at: "2026-10-09T17:15:00+05:30" },
  { number: 59, date: "2026-11-12", type: "receipt", accountId: "sales", amount: "39496.00", narration: "Cash sales", audited: true, at: "2026-11-12T13:25:00+05:30" },
  { number: 60, date: "2026-11-13", type: "receipt", accountId: "abc-enterprise", amount: "15000.00", narration: "Against bill", audited: true, at: "2026-11-13T11:20:00+05:30" },
  { number: 61, date: "2026-11-14", type: "payment", accountId: "office-exp", amount: "1850.00", narration: "Stationery", audited: true, at: "2026-11-14T16:42:00+05:30" },
  { number: 62, date: "2026-11-16", type: "payment", accountId: "ak-soni", amount: "12500.00", narration: "Labour advance", audited: true, at: "2026-11-16T10:12:00+05:30" },
  { number: 63, date: "2026-11-16", type: "payment", accountId: "aarohi", amount: "8200.00", narration: "Freight charges", audited: true, at: "2026-11-16T10:48:00+05:30" },
  { number: 64, date: "2026-11-16", type: "receipt", accountId: "abhi-thakkar", amount: "25000.00", narration: "Cash received", at: "2026-11-16T12:30:00+05:30" },
  { number: 65, date: "2026-11-16", type: "payment", accountId: "accurate-hardware", amount: "3640.00", narration: "Hardware items", at: "2026-11-16T15:05:00+05:30" },
];

/** Bank book (HDFC C/A). B / 37 and B / 96 are the cash withdrawal and deposit (contra) of the old report journal. */
const BANK_VOUCHERS: VoucherSeed[] = [
  { number: 37, date: "2026-06-12", type: "payment", accountId: "cash", amount: "200000.00", narration: "Cash withdrawn from bank", mode: "Cheque", chqNo: "004388", audited: true, at: "2026-06-12T11:30:00+05:30" },
  { number: 96, date: "2026-11-02", type: "receipt", accountId: "cash", amount: "100000.00", narration: "Cash deposited in bank", mode: "Cheque", chqNo: "", audited: true, at: "2026-11-02T12:40:00+05:30" },
  { number: 1108, date: "2026-11-14", type: "payment", accountId: "20-microns", amount: "118000.00", narration: "Bill no. 482", mode: "RTGS", audited: true, at: "2026-11-14T11:02:00+05:30" },
  { number: 1109, date: "2026-11-16", type: "receipt", accountId: "abc-enterprise", amount: "41153.50", narration: "Against invoice", mode: "NEFT", audited: true, at: "2026-11-16T10:20:00+05:30" },
  { number: 1110, date: "2026-11-16", type: "payment", accountId: "ad-engineers", amount: "50000.00", tds: "1000.00", narration: "Maintenance contract", mode: "Cheque", chqNo: "004512", at: "2026-11-16T11:15:00+05:30" },
  { number: 1111, date: "2026-11-16", type: "payment", accountId: "aarohi", amount: "23600.00", narration: "Freight Oct", mode: "IMPS", at: "2026-11-16T13:40:00+05:30" },
  { number: 1112, date: "2026-11-16", type: "receipt", accountId: "aavad", amount: "75000.00", narration: "Advance", mode: "UPI", at: "2026-11-16T16:10:00+05:30" },
];

/** History that is neither a cash/bank voucher nor an invoice. */
const JOURNALS: JournalEntry[] = [
  {
    id: "J-9",
    number: "J / 9",
    date: "2026-07-05",
    narration: "Freight bill",
    lines: [
      { accountId: "freight", drCr: "Dr", amount: "42100.00" },
      { accountId: "aarohi", drCr: "Cr", amount: "42100.00" },
    ],
  },
];

// ── invoices ────────────────────────────────────────────────────────────────────────────────────

interface InvoiceSeed {
  kind: InvoiceKind;
  series: string;
  number: number;
  date: string;
  partyId: string;
  /** [product id, quantity, rate] */
  lines: Array<[string, string, string]>;
  payment?: "Cash";
}

/**
 * Recent invoices, so that registers, outstanding, GST reports and "last sale" have real documents.
 * Their quantities are part of the stock analytics totals for those days (see `bake`), and the next
 * free numbers stay AD 209, EXP 14, PU 87 and IMP 6.
 */
const INVOICES: InvoiceSeed[] = [
  { kind: "sales", series: "AD", number: 118, date: "2026-08-10", partyId: "shree-chem", lines: [["spent-acid", "1000", "0.90"]], payment: "Cash" },
  { kind: "sales", series: "AD", number: 204, date: "2026-11-12", partyId: "frigorifico-allana", lines: [["bleaching-earth-pure-choice", "1500", "29.00"]] },
  { kind: "sales", series: "AD", number: 205, date: "2026-11-12", partyId: "gokul-agro", lines: [["bleaching-earth-hyper-clean", "1600", "27.75"]] },
  { kind: "sales", series: "AD", number: 206, date: "2026-11-13", partyId: "ruchi-soya", lines: [["bleaching-earth-hyper-clean", "2000", "28.00"]] },
  { kind: "sales", series: "AD", number: 207, date: "2026-11-13", partyId: "adani-wilmar", lines: [["bleaching-earth-crystal-brite", "900", "34.00"]] },
  { kind: "sales", series: "AD", number: 208, date: "2026-11-14", partyId: "sanjivani", lines: [["bleaching-earth-pure-choice", "1400", "28.75"]] },
  { kind: "purchase", series: "PU", number: 83, date: "2026-11-12", partyId: "ashapura", lines: [["bentonite", "18000", "8.20"]] },
  { kind: "purchase", series: "PU", number: 84, date: "2026-11-12", partyId: "hindalco", lines: [["sulphuric-acid", "4000", "10.60"]] },
  { kind: "purchase", series: "PU", number: 85, date: "2026-11-13", partyId: "gacl", lines: [["hydrochloric-acid", "3000", "12.60"]] },
  { kind: "purchase", series: "PU", number: 86, date: "2026-11-14", partyId: "kutch-bentoclay", lines: [["bentonite", "12000", "8.20"]] },
];

const SERIES_NEXT = { vouchers: { C: 66, B: 1113 }, invoices: { "sales:AD": 209, "sales:EXP": 14, "purchase:PU": 87, "purchase:IMP": 6 } };

const STATE_CODE_BY_NAME: Record<string, string> = Object.fromEntries(Object.entries(GST_STATES).map(([code, name]) => [name.toLowerCase(), code]));

function invoice(seed: InvoiceSeed, firmStateCode: string): Invoice {
  const id = `${seed.kind}-${seed.series}-${seed.number}`;
  const partyAccount = ACCOUNTS.find((a) => a.id === seed.partyId);
  if (!partyAccount) throw new Error(`Seed invoice ${id}: no account "${seed.partyId}"`);
  const partyState = partyAccount.gstin?.slice(0, 2) ?? STATE_CODE_BY_NAME[partyAccount.state?.toLowerCase() ?? ""] ?? firmStateCode;
  const shipping = partyAccount.addresses?.[0];
  const items = seed.lines.map(([productId, quantity, rate], i): ItemRow => {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) throw new Error(`Seed invoice ${id}: no product "${productId}"`);
    const bags = product.bagSize ? dec(quantity).dividedBy(product.bagSize).toString() : "";
    return { id: `${id}-item-${i + 1}`, productId, classification: product.classification, bags, side: seed.kind === "sales" ? "Cr" : "Dr", quantity, unit: product.unit, rate };
  });
  const draft: Invoice["draft"] = {
    series: seed.series,
    number: String(seed.number),
    date: seed.date,
    payment: seed.payment ?? "Debit",
    invoiceTypeId: "tax",
    ledgerAccountId: seed.kind === "sales" ? "sales" : "purchase",
    partyId: seed.partyId,
    shippingAddress: shipping?.label ?? [partyAccount.city, partyAccount.state].filter(Boolean).join(", "),
    placeOfSupply: shipping?.stateCode ?? partyState,
    gstRate: "18",
    items,
    charges: [
      { id: `${id}-charge-1`, accountId: "discount", sign: "-", mode: "percent", value: "0" },
      { id: `${id}-charge-2`, accountId: "insurance", sign: "+", mode: "percent", value: "0" },
      { id: `${id}-charge-3`, accountId: "freight", sign: "+", mode: "amount", value: "0" },
    ],
    eway: null,
  };
  return {
    id,
    kind: seed.kind,
    series: seed.series,
    number: seed.number,
    invoiceNo: invoiceNo(seed.series, seed.number),
    date: seed.date,
    partyId: seed.partyId,
    partyName: partyAccount.name,
    status: "posted",
    draft,
    totals: invoiceTotals(computeInvoice(draft, seed.kind, firmStateCode)),
    version: 1,
    revisions: [{ at: `${seed.date}T17:30:00+05:30`, action: "created", by: USER }],
  };
}

// ── putting it together ─────────────────────────────────────────────────────────────────────────

const minus = (a: string, b: string): string => dec(a).minus(b).toString();

/**
 * The stock analytics totals already include what the seeded invoices moved. Take the invoices' share
 * out of the stored facts (and out of the products' opening stock), because it is added back from the
 * invoices themselves whenever stock is read. Cancel a seeded invoice and its quantity really is gone.
 */
function bake(books: FirmBooks): void {
  for (const m of stockMovements(books)) {
    const facts = books.stock.facts[m.productId];
    if (!facts) continue;
    const key = m.kind === "purchase" ? "inward" : "outward";
    const month = facts.movement.find((x) => x.month === m.date.slice(0, 7));
    if (month) month[key] = minus(month[key], m.docQty);
    let day = facts.daily.find((x) => x.date === m.date);
    if (!day) facts.daily.push((day = { date: m.date, inward: "0", outward: "0" }));
    day[key] = minus(day[key], m.docQty);
    if ((facts.inwardType === "purchase" ? "purchase" : "sales") === m.kind) {
      let volume = facts.parties.find((x) => x.partyId === m.partyId);
      if (!volume) facts.parties.push((volume = { partyId: m.partyId, party: m.partyId, qty: "0", value: "0" }));
      volume.qty = minus(volume.qty, m.docQty);
      volume.value = minus(volume.value, m.value);
    }
  }
}

export function adtonBooks(firm: FirmRecord): FirmBooks {
  const config = standardConfig(FY_START, [
    { id: "raza", name: "Raza Transport", transporterId: "" },
    { id: "aarohi", name: "Aarohi Logistics", transporterId: "27AAPFU0939F1ZV" },
    { id: "kutch-carriers", name: "Kutch Carriers", transporterId: "24AAGFK4521L1Z6" },
    { id: "shree-roadlines", name: "Shree Roadlines", transporterId: "24ABCFS7812M1ZP" },
  ]);
  config.books.bank.bookAccountId = "hdfc-ca";
  config.invoiceSeries = { sales: ["AD", "EXP"], purchase: ["PU", "IMP"] };
  config.ledgerAccounts = { sales: ["sales", "sales-export", "sales-job-work"], purchase: ["purchase", "purchase-import", "purchase-packing"] };
  config.eway = { ...config.eway, fromAddresses: ["Same as company address", "Godown · Plot 14, GIDC Estate, Bhuj", "Factory · Survey 212, Anjar Road, Kutch"] };

  const facts = structuredClone(ADTON_STOCK_FACTS);
  const books: FirmBooks = {
    firmId: firm.id,
    stateCode: firm.stateCode,
    config,
    accounts: ACCOUNTS.map((a) => withOpening(a, "0.00")),
    openingBills: OPENING_BILLS.map(([accountId, ref, date, amount], i): OpeningBill => ({ id: `ob-${i + 1}`, accountId, ref, date, amount })),
    // Until the invoices are baked in, "opening stock" holds the stock on hand after them.
    products: PRODUCTS.map(({ closingStock, ...p }): ProductRecord => ({ ...p, openingStock: facts[p.id] ? factsClosing(facts[p.id]!) : (closingStock ?? "0") })),
    stock: { period: { ...STOCK_PERIOD }, dailyRange: { ...STOCK_DAILY_RANGE }, slowMovingDays: SLOW_MOVING_DAYS, altUnit: { ...ALT_UNIT }, groups: PRODUCT_GROUPS, families: PRODUCT_FAMILIES, unitemisedValue: "0.00", facts },
    vouchers: [...CASH_VOUCHERS.map((r) => voucher("cash", r)), ...BANK_VOUCHERS.map((r) => voucher("bank", r))],
    invoices: INVOICES.map((seed) => invoice(seed, firm.stateCode)),
    journals: structuredClone(JOURNALS),
    series: structuredClone(SERIES_NEXT),
    savedViews: [
      {
        id: "seed-monthly-group",
        name: "Monthly movement by product group",
        definition: {
          controls: { dataType: "monthly", fromDate: STOCK_PERIOD.from, toDate: STOCK_PERIOD.to, entryType: "all", reportType: "opening-in-out-closing", groupBy: "group", stockUnit: "1", percent: "none" },
          materialFilter: "all",
        },
      },
      {
        id: "seed-ytd-mt",
        name: "Year to date in MT",
        definition: {
          controls: { dataType: "ytd", fromDate: STOCK_PERIOD.from, toDate: STOCK_PERIOD.to, entryType: "all", reportType: "opening-closing", groupBy: "product", stockUnit: "2", percent: "none" },
          materialFilter: "all",
        },
      },
    ],
    nextViewId: 1,
  };

  // Opening balance = the balance the account must close at − what the seeded documents post to it.
  const posted = balances(books);
  for (const a of books.accounts) a.openingBalance = sub(CLOSING[a.id] ?? "0.00", posted.get(a.id) ?? "0.00");

  // Opening stock = stock on hand after the seeded invoices − what those invoices moved.
  const moved = new Map<string, string>(books.products.map((p) => [p.id, "0"]));
  for (const m of stockMovements(books)) moved.set(m.productId, dec(moved.get(m.productId) ?? "0").plus(m.qty).toString());
  for (const p of books.products) p.openingStock = minus(p.openingStock, moved.get(p.id) ?? "0");
  bake(books);

  // What the dashboard values but the product master does not itemise (stores, packing, work in progress).
  const onHand = stockOnHand(books);
  const itemised = books.products.filter((p) => p.classification === "Goods").reduce((acc, p) => acc.plus(dec(onHand.get(p.id) ?? "0").times(costRateOf(books, p)).toFixed(2)), dec(0));
  books.stock.unitemisedValue = sub(STOCK_VALUE, itemised.toFixed(2));
  return books;
}
