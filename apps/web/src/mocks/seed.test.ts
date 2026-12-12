import { AGEING_BUCKETS, landedCostOf, statementSideTotal, type Statement, type StatementSide } from "@fm/domain";
import { add, isZero, mul } from "@fm/money";
import { beforeEach, describe, expect, test } from "vitest";
import { mockApi } from ".";
import { booksOf, resetDb } from "./db";
import { openingTotal } from "./handlers/accounts";
import { balances, documents, trialBalance } from "./ledger";
import { ADTON_STOCK_FACTS } from "./seed/adtonStock";
import { factsClosing } from "./stock";

/**
 * The seed rules: before anything is entered, every headline figure is the one drawn in the design,
 * and the books balance. Each test names the design it protects.
 */

const FIRM = "adton";
const TODAY = "2026-11-16";

beforeEach(() => resetDb());

const line = (side: StatementSide, group: string, label: string): string | undefined => side.groups.find((g) => g.label === group)?.lines.find((l) => l.label === label)?.amount;
const shape = (side: StatementSide): Array<[string, string[]]> => side.groups.map((g) => [g.label, g.lines.map((l) => l.label)]);
const tallies = (s: Statement): boolean => statementSideTotal(s.left) === statementSideTotal(s.right);

describe("the books balance", () => {
  test("trial balance is zero at seed: debits equal credits and all balances add up to 0.00", () => {
    const books = booksOf(FIRM);
    const tb = trialBalance(books);
    expect(tb.totalDebit).toBe(tb.totalCredit);
    expect(isZero(tb.totalDebit)).toBe(false);
    expect(add(...balances(books).values())).toBe("0.00");
    expect(openingTotal(books)).toBe("0.00");
  });

  test("every seeded document posts balanced entries", () => {
    const docs = documents(booksOf(FIRM));
    expect(docs.length).toBe(13 + 7 + 10 + 1);
    for (const doc of docs) expect([doc.docNo, add(...doc.postings.map((p) => p.amount))]).toEqual([doc.docNo, "0.00"]);
  });

  test("partners' capital, the balancing figure, is the 3,68,00,000.00 of the balance sheet design", async () => {
    const capital = await mockApi.accounts.get(FIRM, "partners-capital");
    expect(capital.balance).toBe("-36800000.00");
    expect(capital.openingBalance).toBe("-36800000.00");
  });
});

describe("dashboard (design 03)", () => {
  test("the six tiles", async () => {
    const { kpis } = await mockApi.dashboard.get(FIRM);
    expect(Object.fromEntries(kpis.map((k) => [k.id, k.amount]))).toEqual({
      cash: "476750.00",
      bank: "-40385174.14",
      sales: "209476096.00",
      purchase: "148539212.36",
      stock: "18474302.00",
      outstanding: "12808363.07",
    });
    expect(kpis.map((k) => k.label)).toEqual(["Cash", "Bank", "Sales", "Purchase", "Stock", "Outstanding"]);
  });

  test("cash and bank books; the Bank tile is their sum", async () => {
    const { books, kpis } = await mockApi.dashboard.get(FIRM);
    expect(books).toEqual([
      { id: "cash", name: "Cash", kind: "cash", closing: "476750.00" },
      { id: "bank", name: "Bank", kind: "bank", closing: "0.00" },
      { id: "hdfc-ca", name: "HDFC Bank C/A No. 99992122122120", kind: "bank", closing: "-5557043.69" },
      // Deviation from the design (41,474,188.73 Dr / 4,468,029.10 Dr): both are borrowings, so they are
      // credit balances, and the loan is the figure that makes the books agree with the Bank tile.
      { id: "hdfc-loan", name: "HDFC Bank Loan", kind: "bank", closing: "-30360101.35" },
      { id: "hdfc-cc", name: "HDFC C.C. A/c No. 50200086553641", kind: "bank", closing: "-4468029.10" },
    ]);
    expect(add(...books.filter((b) => b.kind === "bank").map((b) => b.closing))).toBe(kpis.find((k) => k.id === "bank")?.amount);
  });

  test("licence", async () => {
    expect((await mockApi.dashboard.get(FIRM)).licence).toEqual({ licenceNo: "PN230331026", activatedOn: "2023-04-28", validTill: "2027-04-26" });
    expect(await mockApi.settings.licence()).toEqual({ licenceNo: "PN230331026", activatedOn: "2023-04-28", validTill: "2027-04-26" });
  });
});

describe("account master (account picker of designs 05 and 06)", () => {
  test("balances drawn in the picker", async () => {
    const accounts = await mockApi.accounts.list(FIRM);
    const balance = (id: string) => accounts.find((a) => a.id === id)?.balance;
    expect(balance("cash")).toBe("476750.00");
    expect(balance("hdfc-ca")).toBe("-5557043.69");
    expect(balance("aarohi")).toBe("196.00");
    expect(balance("abc-enterprise")).toBe("41153.50");
    expect(balance("freight")).toBe("84200.00");
    expect(balance("office-exp")).toBe("18650.00");
    for (const id of ["20-microns", "ak-soni", "a-ritus", "ad-engineers", "aarti-sarkar", "aavad", "abdulkarim", "abhay-solvents", "abhi-thakkar", "accurate-hardware", "jagdish-amaliyar"]) {
      expect([id, balance(id)]).toEqual([id, "0.00"]);
    }
    // Deviation: Frigorifico Allana is in Outstanding, so it cannot be 0.00 as the picker draws it.
    expect(balance("frigorifico-allana")).toBe("3835500.50");
  });

  test("every account of the old picker list is still there, with its tax ids", async () => {
    const accounts = await mockApi.accounts.list(FIRM);
    expect(accounts.find((a) => a.id === "hdfc-ca")).toMatchObject({ name: "HDFC Bank C/A No. 99992122122120", shortName: "HDFC C/A", kind: "bank" });
    expect(accounts.find((a) => a.id === "20-microns")).toMatchObject({ name: "20 Microns Ltd", kind: "party", gstin: "24AAACZ0580B1ZS", pan: "AAACZ0580B", city: "Nagor", state: "Gujarat", stateCode: "24" });
    expect(accounts.find((a) => a.id === "abhay-solvents")).toMatchObject({ state: "Karnataka", stateCode: "29" });
    expect(new Set(accounts.map((a) => a.id)).size).toBe(accounts.length);
    expect(new Set(accounts.map((a) => a.name.toLowerCase())).size).toBe(accounts.length);
  });

  test("party profile of the sales form's sample party", async () => {
    expect(await mockApi.accounts.get(FIRM, "frigorifico-allana")).toMatchObject({
      shortName: "Frigorifico Allana Pvt. Ltd.",
      gstin: "27AAACF0861F1ZY",
      stateCode: "27",
      creditDays: 0,
      creditLimit: "0.00",
      paymentTerms: "30 days",
      addresses: [
        { label: "Village Sarsan, Khalapur, Raigad", stateCode: "27" },
        { label: "Allana House, Colaba, Mumbai", stateCode: "27" },
        { label: "Plot A-12, Sahibabad Industrial Area, Ghaziabad", stateCode: "09" },
      ],
    });
    // A party without a profile gets the defaults the form showed before.
    expect(await mockApi.accounts.get(FIRM, "abc-enterprise")).toMatchObject({ creditDays: 0, creditLimit: "0.00", paymentTerms: "—", addresses: [{ label: "Gujarat", stateCode: "24" }] });
  });
});

describe("documents", () => {
  test("the cash and bank vouchers of designs 04 and 06 are unchanged; next numbers are C 66 and B 1113", async () => {
    const cash = await mockApi.vouchers.list(FIRM, { book: "cash" });
    const bank = await mockApi.vouchers.list(FIRM, { book: "bank" });
    const row = (v: (typeof cash)[number]) => [v.number, v.date, v.type, v.lines[0]?.accountId, v.lines[0]?.amount, v.lines[0]?.tdsAmount, v.audited];
    expect(cash.filter((v) => v.number >= 60).map(row)).toEqual([
      [60, "2026-11-13", "receipt", "abc-enterprise", "15000.00", "0.00", true],
      [61, "2026-11-14", "payment", "office-exp", "1850.00", "0.00", true],
      [62, "2026-11-16", "payment", "ak-soni", "12500.00", "0.00", true],
      [63, "2026-11-16", "payment", "aarohi", "8200.00", "0.00", true],
      [64, "2026-11-16", "receipt", "abhi-thakkar", "25000.00", "0.00", false],
      [65, "2026-11-16", "payment", "accurate-hardware", "3640.00", "0.00", false],
    ]);
    expect(bank.filter((v) => v.number >= 1108).map(row)).toEqual([
      [1108, "2026-11-14", "payment", "20-microns", "118000.00", "0.00", true],
      [1109, "2026-11-16", "receipt", "abc-enterprise", "41153.50", "0.00", true],
      [1110, "2026-11-16", "payment", "ad-engineers", "50000.00", "1000.00", false],
      [1111, "2026-11-16", "payment", "aarohi", "23600.00", "0.00", false],
      [1112, "2026-11-16", "receipt", "aavad", "75000.00", "0.00", false],
    ]);
    // Only the vouchers of the design are dated on the working date: the lists open on that day.
    expect(cash.filter((v) => v.date === TODAY).map((v) => v.number)).toEqual([62, 63, 64, 65]);
    expect(bank.every((v) => v.bookAccountId === "hdfc-ca" && v.payment)).toBe(true);
    expect((await mockApi.series.next(FIRM)).vouchers).toEqual({ C: 66, B: 1113 });
  });

  test("next invoice numbers stay AD 209, EXP 14, PU 87, IMP 6", async () => {
    expect((await mockApi.series.next(FIRM)).invoices).toEqual({
      sales: [
        { prefix: "AD", next: 209 },
        { prefix: "EXP", next: 14 },
      ],
      purchase: [
        { prefix: "PU", next: 87 },
        { prefix: "IMP", next: 6 },
      ],
    });
    const sales = await mockApi.invoices.list(FIRM, { kind: "sales" });
    const purchase = await mockApi.invoices.list(FIRM, { kind: "purchase" });
    expect(sales.map((i) => i.invoiceNo)).toEqual(["AD / 118", "AD / 204", "AD / 205", "AD / 206", "AD / 207", "AD / 208"]);
    expect(purchase.map((i) => i.invoiceNo)).toEqual(["PU / 83", "PU / 84", "PU / 85", "PU / 86"]);
    // Whole-rupee bills: no seeded invoice needs a round-off.
    for (const inv of [...sales, ...purchase]) expect([inv.invoiceNo, inv.totals.roundOff]).toEqual([inv.invoiceNo, "0.00"]);
    expect(sales.find((i) => i.number === 204)?.totals).toMatchObject({ treatment: "inter_state", subTotal: "43500.00", igst: "7830.00", billAmount: "51330.00" });
    expect(purchase.find((i) => i.number === 83)?.totals).toMatchObject({ treatment: "intra_state", subTotal: "147600.00", cgst: "13284.00", sgst: "13284.00", billAmount: "174168.00" });
  });

  test("the Cash ledger shows the entries of the old report journal as real documents", async () => {
    const ledger = await mockApi.reports.ledger(FIRM, { accountId: "cash", from: "2026-04-01", to: "2027-03-31" });
    expect(ledger.closing).toBe("476750.00");
    const rows = ledger.rows.map((r) => [r.entry.date, r.entry.voucherType, r.entry.voucherNo, r.particulars, r.debit, r.credit]);
    expect(rows).toEqual([
      ["2026-04-05", "Receipt", "C / 4", "Sales", "150000.00", null],
      ["2026-05-18", "Payment", "C / 11", "Office Expenses", null, "6200.00"],
      ["2026-06-12", "Contra", "B / 37", "HDFC Bank C/A No. 99992122122120", "200000.00", null],
      ["2026-07-03", "Payment", "C / 24", "Aarohi Logistics", null, "42296.00"],
      ["2026-08-10", "Sales", "AD / 118", "Sales", "1062.00", null],
      ["2026-08-21", "Payment", "C / 33", "Office Expenses", null, "10600.00"],
      ["2026-09-15", "Receipt", "C / 41", "ABC Enterprise", "75000.00", null],
      ["2026-10-09", "Payment", "C / 52", "Freight Outward", null, "42100.00"],
      ["2026-11-02", "Contra", "B / 96", "HDFC Bank C/A No. 99992122122120", null, "100000.00"],
      ["2026-11-12", "Receipt", "C / 59", "Sales", "39496.00", null],
      ["2026-11-13", "Receipt", "C / 60", "ABC Enterprise", "15000.00", null],
      ["2026-11-14", "Payment", "C / 61", "Office Expenses", null, "1850.00"],
      ["2026-11-16", "Payment", "C / 62", "A K Soni", null, "12500.00"],
      ["2026-11-16", "Payment", "C / 63", "Aarohi Logistics", null, "8200.00"],
      ["2026-11-16", "Receipt", "C / 64", "Abhi Thakkar", "25000.00", null],
      ["2026-11-16", "Payment", "C / 65", "Accurate Hardware And Tools", null, "3640.00"],
    ]);
    expect(ledger.rows.at(-1)?.balance).toBe("476750.00");
    expect(add(ledger.opening, ledger.totalDebit)).toBe(add(ledger.closing, ledger.totalCredit));
    // The freight bill journal (J / 9) is on the transporter's ledger.
    const aarohi = await mockApi.reports.ledger(FIRM, { accountId: "aarohi", from: "2026-04-01", to: TODAY });
    expect(aarohi.rows.map((r) => r.entry.voucherNo)).toEqual(["C / 24", "J / 9", "C / 63", "B / 1111"]);
    expect(aarohi.closing).toBe("196.00");
  });

  test("a ledger for part of the year brings the earlier entries forward", async () => {
    const november = await mockApi.reports.ledger(FIRM, { accountId: "cash", from: "2026-11-01", to: "2026-11-15" });
    expect(november.rows.map((r) => r.entry.voucherNo)).toEqual(["B / 96", "C / 59", "C / 60", "C / 61"]);
    expect(november.closing).toBe(add(november.opening, "-100000.00", "39496.00", "15000.00", "-1850.00"));
  });
});

describe("profit & loss", () => {
  test("the income and expense lines of the report design, and its net profit", async () => {
    const pl = await mockApi.reports.profitAndLoss(FIRM, { from: "2026-04-01", to: "2027-03-31" });
    expect(shape(pl.left)).toEqual([
      ["Opening stock", ["Opening stock"]],
      ["Purchases", ["Purchase"]],
      ["Direct expenses", ["Power & fuel", "Wages", "Packing material", "Freight Outward"]],
      ["Indirect expenses", ["Salaries", "Interest on bank loan", "Depreciation", "Office Expenses"]],
      ["Net profit", ["Net profit"]],
    ]);
    expect(shape(pl.right)).toEqual([
      ["Sales", ["Sales"]],
      ["Closing stock", ["Closing stock"]],
    ]);
    expect(pl.left.groups.flatMap((g) => g.lines.map((l) => l.amount))).toEqual([
      "16210450.00",
      "148539212.36",
      "21840600.00",
      "9635200.00",
      "4127880.00",
      "84200.00",
      "3840000.00",
      "3692410.00",
      "2275000.00",
      "18650.00",
      "17686795.64",
    ]);
    expect(pl.right.groups.flatMap((g) => g.lines.map((l) => l.amount))).toEqual(["209476096.00", "18474302.00"]);
    expect(pl.netProfit).toBe("17686795.64");
    expect(tallies(pl)).toBe(true);
  });

  test("a shorter period shows only what was posted in it", async () => {
    const pl = await mockApi.reports.profitAndLoss(FIRM, { from: "2026-11-12", to: "2026-11-12" });
    // AD / 204 (43,500.00) + AD / 205 (44,400.00) + cash sales C / 59 (39,496.00)
    expect(line(pl.right, "Sales", "Sales")).toBe("127396.00");
    // PU / 83 (1,47,600.00) + PU / 84 (42,400.00)
    expect(line(pl.left, "Purchases", "Purchase")).toBe("190000.00");
    expect(tallies(pl)).toBe(true);
  });
});

describe("balance sheet", () => {
  test("derived from the same accounts, and both sides tally", async () => {
    const bs = await mockApi.reports.balanceSheet(FIRM, { asOn: TODAY });
    expect(bs.left.groups).toEqual([
      {
        label: "Capital account",
        lines: [
          { label: "Partners' capital", amount: "36800000.00", accountId: "partners-capital" },
          { label: "Net profit for the period", amount: "17686795.64" },
        ],
      },
      {
        label: "Bank borrowings",
        lines: [
          { label: "HDFC Bank Loan", amount: "30360101.35", accountId: "hdfc-loan" },
          { label: "HDFC C.C. A/c No. 50200086553641", amount: "4468029.10", accountId: "hdfc-cc" },
          // An overdrawn current account is a liability, not an asset.
          { label: "HDFC Bank C/A No. 99992122122120 (overdrawn)", amount: "5557043.69", accountId: "hdfc-ca" },
        ],
      },
      {
        label: "Current liabilities",
        lines: [
          { label: "Sundry creditors", amount: "23648920.15" },
          { label: "GST payable", amount: "618345.00" },
          { label: "TDS payable", amount: "127590.64" },
        ],
      },
    ]);
    expect(bs.right.groups).toEqual([
      {
        label: "Fixed assets",
        lines: [
          { label: "Plant & machinery", amount: "62540000.00", accountId: "plant-machinery" },
          { label: "Factory building", amount: "21000000.00", accountId: "factory-building" },
          { label: "Vehicles", amount: "1860000.00", accountId: "vehicles" },
        ],
      },
      {
        label: "Current assets",
        lines: [
          { label: "Closing stock", amount: "18474302.00" },
          { label: "Sundry debtors", amount: "12808363.07" },
          { label: "Cash", amount: "476750.00", accountId: "cash" },
          { label: "GST input credit", amount: "862410.50" },
          { label: "Deposits & advances", amount: "1245000.00" },
        ],
      },
    ]);
    expect(statementSideTotal(bs.left)).toBe("119266825.57");
    expect(tallies(bs)).toBe(true);
  });

  test("it also tallies on an earlier date", async () => {
    for (const asOn of ["2026-04-01", "2026-08-31", "2026-11-13"]) expect([asOn, tallies(await mockApi.reports.balanceSheet(FIRM, { asOn }))]).toEqual([asOn, true]);
  });
});

describe("outstanding", () => {
  test("total 1,28,08,363.07 with the ageing of the report design, by real parties", async () => {
    const report = await mockApi.reports.outstanding(FIRM, { asOn: TODAY });
    expect(AGEING_BUCKETS).toHaveLength(4);
    expect(report.total).toBe("12808363.07");
    // Column totals of the old report (which had an "Others (6 parties)" row).
    expect(report.bucketTotals).toEqual(["5888266.32", "3635000.00", "1805250.25", "1479846.50"]);
    expect(report.rows.map((r) => [r.party, ...r.buckets])).toEqual([
      ["Frigorifico Allana Private Limited", "2140500.50", "1265000.00", "430000.00", "0.00"],
      ["Sanjivani Edible Oils", "1850000.00", "920000.00", "0.00", "0.00"],
      ["Riddhi Refineries", "0.00", "1450000.00", "760000.00", "512000.00"],
      ["Kaleesuwari Refinery", "0.00", "0.00", "0.00", "967846.50"],
      ["Ruchi Soya Industries", "642080.00", "0.00", "0.00", "0.00"],
      ["Cargill India Pvt Ltd", "0.00", "0.00", "615250.25", "0.00"],
      ["Gokul Agro Resources", "452392.00", "0.00", "0.00", "0.00"],
      ["N K Proteins", "386032.32", "0.00", "0.00", "0.00"],
      ["Adani Wilmar Ltd", "376108.00", "0.00", "0.00", "0.00"],
      ["ABC Enterprise", "41153.50", "0.00", "0.00", "0.00"],
    ]);
    // The six parties behind "Others (6 parties)": 18,56,612.32 / 0.00 / 6,15,250.25 / 9,67,846.50.
    const others = report.rows.filter((r) => ["kaleesuwari", "ruchi-soya", "cargill", "gokul-agro", "nk-proteins", "adani-wilmar"].includes(r.id));
    expect([0, 1, 2, 3].map((i) => add(...others.map((r) => r.buckets[i] ?? "0")))).toEqual(["1856612.32", "0.00", "615250.25", "967846.50"]);
  });

  test("each party's open bills add up to its balance; receipts settled the oldest bills first", async () => {
    const report = await mockApi.reports.outstanding(FIRM, { asOn: TODAY });
    const accounts = await mockApi.accounts.list(FIRM);
    for (const row of report.rows) {
      expect([row.party, row.total]).toEqual([row.party, accounts.find((a) => a.id === row.id)?.balance]);
      expect(add(...row.bills.map((b) => b.pending))).toBe(row.total);
    }
    // ABC Enterprise paid 75,000 + 15,000 + 41,153.50: only its newest bill is left.
    expect(report.rows.find((r) => r.id === "abc-enterprise")?.bills).toEqual([{ ref: "AD / 203", date: "2026-11-10", amount: "41153.50", pending: "41153.50", ageDays: 6 }]);
    // A seeded invoice is a bill like any other.
    expect(report.rows.find((r) => r.id === "frigorifico-allana")?.bills.at(-1)).toEqual({ ref: "AD / 204", date: "2026-11-12", amount: "51330.00", pending: "51330.00", ageDays: 4 });
  });

  test("opening bills explain the whole opening balance of every debtor", () => {
    const books = booksOf(FIRM);
    for (const a of books.accounts.filter((x) => x.group === "sundry-debtors")) {
      expect([a.id, add(...books.openingBills.filter((b) => b.accountId === a.id).map((b) => b.amount))]).toEqual([a.id, a.openingBalance]);
    }
  });

  test("payables: sundry creditors of the balance sheet", async () => {
    const report = await mockApi.reports.outstanding(FIRM, { asOn: TODAY, side: "payable" });
    // 2,36,48,920.15 net of Aarohi Logistics, who is 196.00 in debit.
    expect(report.total).toBe("23649116.15");
  });
});

describe("product master and stock (designs 07, 10, 10b, 10c)", () => {
  test("one product master: the analytics products with the invoice fields, plus the invoice-only items", async () => {
    const products = await mockApi.products.list(FIRM);
    expect(products.map((p) => [p.id, p.name, p.unit, p.classification])).toEqual([
      ["bentonite", "Bentonite", "Kilogram", "Goods"],
      ["bleaching-earth-pure-choice", "Pure Choice", "Kilogram", "Goods"],
      ["bleaching-earth-hyper-clean", "Hyper Clean", "Kilogram", "Goods"],
      ["bleaching-earth-crystal-brite", "Crystal Brite", "Kilogram", "Goods"],
      ["hydrochloric-acid", "Hydrochloric Acid", "Kilogram", "Goods"],
      ["sulphuric-acid", "Sulphuric Acid", "Kilogram", "Goods"],
      ["spent-acid", "Spent Acid", "Kilogram", "Goods"],
      ["hdpe-bag", "HDPE Woven Bag 25 kg", "Nos", "Goods"],
      ["job-work", "Job Work Charges", "Nos", "Service"],
    ]);
    // The sample invoice AD / 209 sells Pure Choice as "Activated Bleaching Earth", 25 Kg bags at 29.00, 18% GST.
    expect(products[1]).toMatchObject({ printName: "Activated Bleaching Earth", hsn: "38029019", bagSize: "25", salesRate: "29.00", gstRate: "18", parentId: "bleaching-earth", gradeNo: 1, costRate: "19.33", stockQ1: "2000.00", stockQ2: "80.00", stockValue: "38660.00" });
    expect(products.find((p) => p.id === "job-work")).toMatchObject({ stockQ1: "0.00", stockValue: "0.00", costRate: "0.00" });
    expect(products.find((p) => p.id === "hdpe-bag")).toMatchObject({ stockQ1: "22600.00", costRate: "9.40", stockValue: "212440.00" });
  });

  test("stock facts are exactly the analytics sample data, although the seeded invoices are real documents", async () => {
    const facts = await mockApi.analytics.stockFacts(FIRM);
    expect(facts.period).toEqual({ from: "2026-04-01", to: "2026-11-16" });
    expect(facts.dailyRange).toEqual({ from: "2026-11-12", to: "2026-11-16" });
    expect(facts.slowMovingDays).toBe(90);
    expect(facts.altUnit).toEqual({ label: "MT", perBase: "1000" });
    expect(facts.groups.map((g) => g.id)).toEqual(["raw-material", "bleaching-earth", "by-product"]);
    expect(facts.families).toEqual([{ id: "bleaching-earth", name: "Bleaching Earth", groupId: "bleaching-earth", unit: "Kg" }]);
    expect(facts.products.map((p) => p.id)).toEqual(Object.keys(ADTON_STOCK_FACTS));

    for (const p of facts.products) {
      const seed = ADTON_STOCK_FACTS[p.id]!;
      expect(p.unit).toBe("Kg");
      expect([p.id, p.periodOpening]).toEqual([p.id, seed.periodOpening]);
      expect([p.id, p.movement]).toEqual([p.id, seed.movement]);
      expect([p.id, p.daily]).toEqual([p.id, seed.daily]);
      expect([p.id, p.rateHistory]).toEqual([p.id, seed.rateHistory]);
      expect([p.id, p.costLines, p.costHeads]).toEqual([p.id, seed.costLines, seed.costHeads]);
      expect([p.id, p.description, p.inwardType, p.outwardType, p.lastMovementDate]).toEqual([p.id, seed.description, seed.inwardType, seed.outwardType, seed.lastMovementDate]);
      // Party volumes: same parties, quantities and average rates as the design.
      expect([p.id, p.parties.map((v) => [v.party, v.qty])]).toEqual([p.id, seed.parties.map((v) => [v.party, v.qty])]);
      for (const [i, v] of p.parties.entries()) expect(mul(v.qty, v.rate)).toBe(mul(seed.parties[i]!.value, 1));
    }
    const byId = Object.fromEntries(facts.products.map((p) => [p.id, p]));
    expect(byId["bentonite"]).toMatchObject({ name: "Bentonite", kind: "raw", groupId: "raw-material", hsn: "25081090" });
    expect(byId["bleaching-earth-pure-choice"]).toMatchObject({ name: "Pure Choice", kind: "finished", groupId: "bleaching-earth", parentId: "bleaching-earth", gradeNo: 1, hsn: "38029019" });
    expect(byId["spent-acid"]).toMatchObject({ name: "Spent Acid", alias: "Used acid", kind: "by-product", groupId: "by-product" });
    expect(byId["bleaching-earth-pure-choice"]?.parties[0]).toEqual({ partyId: "frigorifico-allana", party: "Frigorifico Allana Pvt Ltd", qty: "72000", rate: "29.00" });
  });

  test("closing quantities, landed costs and stock value of design 10b", async () => {
    const facts = await mockApi.analytics.stockFacts(FIRM);
    const rows = facts.products.map((p) => [p.id, factsClosing(p), landedCostOf(p.costLines)]);
    expect(rows).toEqual([
      ["bentonite", "555014.82", "9.50"],
      ["bleaching-earth-pure-choice", "2000", "19.33"],
      ["bleaching-earth-hyper-clean", "18400", "21.10"],
      ["bleaching-earth-crystal-brite", "9600", "23.40"],
      ["hydrochloric-acid", "32500", "14.00"],
      ["sulphuric-acid", "48600", "11.85"],
      ["spent-acid", "12400", "0.90"],
    ]);
    // Stock analytics "Stock value at cost": Σ closing quantity × landed cost (what features/analytics/calc.ts totals).
    const analyticsTotal = add(...facts.products.map((p) => mul(factsClosing(p), landedCostOf(p.costLines))));
    expect(analyticsTotal).toBe("6966250.79");

    // The product master shows the same stock, and the dashboard tile is that plus the HDPE bags and the stock that is not itemised.
    const products = await mockApi.products.list(FIRM);
    for (const p of facts.products) expect([p.id, products.find((x) => x.id === p.id)?.stockQ1]).toEqual([p.id, add(factsClosing(p))]);
    expect(add(...facts.products.map((p) => products.find((x) => x.id === p.id)?.stockValue ?? "0"))).toBe(analyticsTotal);
    expect(add(analyticsTotal, "212440.00", booksOf(FIRM).stock.unitemisedValue)).toBe("18474302.00");
    expect(booksOf(FIRM).stock.unitemisedValue).toBe("11295611.21");
  });

  test("last sale references are real invoices", async () => {
    const facts = await mockApi.analytics.stockFacts(FIRM);
    const lastSale = Object.fromEntries(facts.products.map((p) => [p.id, p.lastSale]));
    expect(lastSale).toEqual({
      bentonite: undefined,
      // Design 10c shows AD/209 · 14/11/2026: the invoice on the sales form, which is not saved yet.
      "bleaching-earth-pure-choice": { voucherNo: "AD/208", date: "2026-11-14" },
      "bleaching-earth-hyper-clean": { voucherNo: "AD/206", date: "2026-11-13" },
      "bleaching-earth-crystal-brite": { voucherNo: "AD/207", date: "2026-11-13" },
      "hydrochloric-acid": undefined,
      "sulphuric-acid": undefined,
      "spent-acid": { voucherNo: "AD/118", date: "2026-08-10" },
    });
    const sales = await mockApi.invoices.list(FIRM, { kind: "sales" });
    for (const ref of Object.values(lastSale)) if (ref) expect(sales.some((i) => `${i.series}/${i.number}` === ref.voucherNo && i.date === ref.date)).toBe(true);
  });

  test("saved views of the analytics screen", async () => {
    const views = await mockApi.analytics.listViews(FIRM);
    expect(views.map((v) => [v.id, v.name])).toEqual([
      ["seed-monthly-group", "Monthly movement by product group"],
      ["seed-ytd-mt", "Year to date in MT"],
    ]);
    expect(views[1]?.definition).toEqual({
      controls: { dataType: "ytd", fromDate: "2026-04-01", toDate: "2026-11-16", entryType: "all", reportType: "opening-closing", groupBy: "product", stockUnit: "2", percent: "none" },
      materialFilter: "all",
    });
  });
});

describe("lookups", () => {
  test("what the voucher and invoice forms read from their data files", async () => {
    const lookups = await mockApi.lookups.get(FIRM);
    expect(lookups.firmStateCode).toBe("24");
    expect(lookups.books).toEqual({
      cash: { book: "cash", series: "C", bookAccountId: "cash", hasPaymentDetails: false },
      bank: { book: "bank", series: "B", bookAccountId: "hdfc-ca", hasPaymentDetails: true },
    });
    expect(lookups.paymentModes).toEqual(["IMPS", "RTGS", "NEFT", "UPI", "GooglePay", "PhonePe", "Paytm", "Cheque"]);
    expect(lookups.defaultPaymentMode).toBe("NEFT");
    expect(lookups.units.map((u) => u.name)).toEqual(["Kilogram", "Tonne", "Litre", "Bag", "Nos"]);
    expect(lookups.invoiceTypes.map((t) => t.id)).toEqual(["tax", "bill-of-supply", "export"]);
    expect(lookups.chargeAccounts.map((c) => c.id)).toEqual(["discount", "insurance", "freight", "packing", "loading"]);
    expect(lookups.ledgerAccounts).toEqual({
      sales: [
        { id: "sales", name: "Sales" },
        { id: "sales-export", name: "Sales (Export)" },
        { id: "sales-job-work", name: "Job Work Income" },
      ],
      purchase: [
        { id: "purchase", name: "Purchase" },
        { id: "purchase-import", name: "Purchase (Import)" },
        { id: "purchase-packing", name: "Packing Material Purchase" },
      ],
    });
    expect(lookups.invoiceSeries).toEqual({ sales: ["AD", "EXP"], purchase: ["PU", "IMP"] });
    expect(lookups.transporters.map((t) => t.id)).toEqual(["raza", "aarohi", "kutch-carriers", "shree-roadlines"]);
    expect(lookups.eway.fromAddresses).toEqual(["Same as company address", "Godown · Plot 14, GIDC Estate, Bhuj", "Factory · Survey 212, Anjar Road, Kutch"]);
    expect(lookups.eway.transportModes).toEqual(["Road", "Rail", "Air", "Ship"]);
  });

  test("every ledger account the posting engine is configured with exists", () => {
    const books = booksOf(FIRM);
    const cfg = books.config;
    const ids = [
      cfg.cashAccountId,
      cfg.tdsPayableAccountId,
      cfg.tdsReceivableAccountId,
      cfg.roundOffAccountId,
      cfg.capitalAccountId,
      cfg.books.cash.bookAccountId,
      cfg.books.bank.bookAccountId,
      ...Object.values(cfg.taxAccounts.output),
      ...Object.values(cfg.taxAccounts.input),
      ...Object.values(cfg.chargeLedger).flatMap((x) => Object.values(x)),
      ...cfg.ledgerAccounts.sales,
      ...cfg.ledgerAccounts.purchase,
    ];
    for (const id of ids) expect([id, books.accounts.some((a) => a.id === id)]).toEqual([id, true]);
  });
});

describe("firms", () => {
  test("the firm cards show the net balances of the firm selection screen", async () => {
    const firms = await mockApi.firms.list();
    expect(firms.map((f) => [f.id, f.name, f.netBalance, f.stateCode])).toEqual([
      ["shree", "Shree", "1842300.00", "24"],
      ["voltora", "Voltora", "915750.00", "24"],
      ["maruti", "Maruti Logistics", "0.00", "24"],
      ["adton", "Adton Bleach Chem", "12808363.07", "24"],
    ]);
    expect(firms[3]).toMatchObject({ legalName: "Adton Bleach Chem LLP", gstin: "24ACAFA9729Q1ZV", fyLabel: "FY 2026–27", color: "#0E9384" });
  });

  test("a firm without sample books gets the default chart of accounts: its net balance as cash, nothing else", async () => {
    const dashboard = await mockApi.dashboard.get("shree");
    expect(Object.fromEntries(dashboard.kpis.map((k) => [k.id, k.amount]))).toEqual({ cash: "1842300.00", bank: "0.00", sales: "0.00", purchase: "0.00", stock: "0.00", outstanding: "0.00" });
    expect(dashboard.books).toEqual([
      { id: "cash", name: "Cash", kind: "cash", closing: "1842300.00" },
      { id: "bank", name: "Bank", kind: "bank", closing: "0.00" },
    ]);
    const books = booksOf("shree");
    expect(add(...balances(books).values())).toBe("0.00");
    expect((await mockApi.series.next("shree")).vouchers).toEqual({ C: 1, B: 1 });
    expect(await mockApi.products.list("shree")).toEqual([]);
    expect((await mockApi.analytics.stockFacts("shree")).products).toEqual([]);
    const bs = await mockApi.reports.balanceSheet("shree", { asOn: TODAY });
    expect(tallies(bs)).toBe(true);
    expect(statementSideTotal(bs.right)).toBe("1842300.00");
    const pl = await mockApi.reports.profitAndLoss("shree", { from: "2026-04-01", to: TODAY });
    expect(pl.netProfit).toBe("0.00");
    expect(shape(pl.right)).toEqual([
      ["Sales", ["Sales"]],
      ["Closing stock", ["Closing stock"]],
    ]);
  });
});
