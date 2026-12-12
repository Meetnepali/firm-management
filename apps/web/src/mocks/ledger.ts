import {
  AGEING_BUCKETS,
  ApiError,
  computeInvoice,
  invoiceNo,
  productDocumentName,
  voucherNo,
  type AgeingBuckets,
  type ComputedInvoice,
  type DocType,
  type Invoice,
  type Ledger,
  type LedgerRow,
  type LedgerVoucherType,
  type OpenBill,
  type Outstanding,
  type OutstandingRow,
  type OutstandingSide,
  type TrialBalance,
  type Voucher,
} from "@fm/domain";
import { add, dec, isNegative, isZero, sub, toMoney, type Money } from "@fm/money";
import type { AccountRecord, FirmBooks, JournalEntry } from "./types";

/**
 * The posting engine: every posted document becomes ledger postings, and every figure on every screen
 * (balances, ledgers, statements, outstanding, dashboard tiles) is derived from those postings.
 * Pure functions over `FirmBooks`; nothing here reads or writes the database.
 */

/** One side of a double entry. `amount` is signed: positive = Dr, negative = Cr. */
export interface Posting {
  /** Unique within the books: `${docId}:${leg}`. */
  id: string;
  /** ISO yyyy-mm-dd */
  date: string;
  accountId: string;
  accountName: string;
  amount: Money;
  docType: DocType;
  docId: string;
  /** "C / 61", "AD / 209", "J / 9" */
  docNo: string;
  voucherType: LedgerVoucherType;
  narration: string;
  /** Accounts on the other side of this leg. */
  counterAccountIds: string[];
  /** Their names, joined: the "Particulars" column of a ledger. */
  particulars: string;
}

/** A posted document with its (balanced) postings, e.g. one row of a day book. */
export interface LedgerDocument {
  docType: DocType;
  docId: string;
  docNo: string;
  date: string;
  voucherType: LedgerVoucherType;
  /** Party of an invoice, or the first line account of a voucher. */
  partyId?: string;
  /** Document total: the amount that hit the book (voucher), the bill amount (invoice), the Dr total (journal). */
  amount: Money;
  narration: string;
  postings: Posting[];
}

interface Leg {
  accountId: string;
  amount: Money;
  narration: string;
  counter: string[];
}

const negate = (v: Money): Money => sub(0, v);

export const accountOf = (books: FirmBooks, id: string | null | undefined): AccountRecord | undefined => books.accounts.find((a) => a.id === id);

const nameOf = (books: FirmBooks, id: string): string => accountOf(books, id)?.name ?? id;

const isBookAccount = (books: FirmBooks, id: string): boolean => {
  const kind = accountOf(books, id)?.kind;
  return kind === "cash" || kind === "bank";
};

// ── documents → legs ────────────────────────────────────────────────────────────────────────────

/**
 * Cash / bank voucher. A payment line: Dr the account with the full amount, Cr TDS payable with the TDS,
 * Cr the book with the net. A receipt line is the mirror image (TDS deducted by the payer is receivable).
 */
function voucherLegs(v: Voucher, books: FirmBooks): Leg[] {
  if (v.status === "cancelled") return [];
  const legs: Leg[] = [];
  for (const line of v.lines) {
    const sign = line.drCr === "Dr" ? 1 : -1;
    const signed = (amount: Money): Money => (sign === 1 ? toMoney(amount) : negate(amount));
    legs.push({ accountId: line.accountId, amount: signed(line.amount), narration: line.narration, counter: [v.bookAccountId] });
    if (!isZero(line.tdsAmount)) {
      const tdsAccount = line.drCr === "Dr" ? books.config.tdsPayableAccountId : books.config.tdsReceivableAccountId;
      legs.push({ accountId: tdsAccount, amount: negate(signed(line.tdsAmount)), narration: line.narration, counter: [line.accountId] });
    }
    legs.push({ accountId: v.bookAccountId, amount: negate(signed(line.netAmount)), narration: line.narration, counter: [line.accountId] });
  }
  return legs.filter((l) => !isZero(l.amount));
}

/** Totals of an invoice exactly as the form computes them. */
export const computeFor = (inv: Pick<Invoice, "draft" | "kind">, books: FirmBooks): ComputedInvoice => computeInvoice(inv.draft, inv.kind, books.stateCode);

/**
 * Sales invoice: Dr party (or Cash) bill amount; Cr sales account, Cr each charge (a discount is a debit),
 * Cr output tax, round-off to its own account. A purchase invoice is the mirror image with input tax.
 */
function invoiceLegs(inv: Invoice, books: FirmBooks): Leg[] {
  if (inv.status === "cancelled") return [];
  const c = computeFor(inv, books);
  const cfg = books.config;
  /** +1 turns a "natural" amount into a credit on a sales invoice and a debit on a purchase invoice. */
  const natural = (amount: Money): Money => (inv.kind === "sales" ? negate(amount) : toMoney(amount));
  const settleId = inv.draft.payment === "Cash" ? cfg.cashAccountId : inv.partyId;
  const narration = inv.draft.items
    .map((i) => books.products.find((p) => p.id === i.productId))
    .flatMap((p) => (p ? [productDocumentName(p)] : []))
    .join(", ");

  const legs: Leg[] = [{ accountId: settleId, amount: negate(natural(c.billAmount)), narration, counter: [inv.draft.ledgerAccountId] }];
  legs.push({ accountId: inv.draft.ledgerAccountId, amount: natural(c.subTotal), narration, counter: [settleId] });
  for (const charge of c.charges) {
    const ledger = cfg.chargeLedger[charge.account.id]?.[inv.kind];
    if (!ledger) throw new ApiError("VALIDATION", `Charge account "${charge.account.name}" is not linked to a ledger account`);
    legs.push({ accountId: ledger, amount: natural(charge.signed), narration: charge.account.name, counter: [settleId] });
  }
  for (const tax of c.taxes) {
    const ledger = (inv.kind === "sales" ? cfg.taxAccounts.output : cfg.taxAccounts.input)[tax.id];
    legs.push({ accountId: ledger, amount: natural(tax.amount), narration: tax.label, counter: [settleId] });
  }
  legs.push({ accountId: cfg.roundOffAccountId, amount: natural(c.roundOff), narration: "Round off", counter: [settleId] });
  return legs.filter((l) => !isZero(l.amount));
}

function journalLegs(j: JournalEntry): Leg[] {
  const side = (drCr: "Dr" | "Cr"): string[] => [...new Set(j.lines.filter((l) => l.drCr === drCr).map((l) => l.accountId))];
  return j.lines
    .map((l): Leg => ({ accountId: l.accountId, amount: l.drCr === "Dr" ? toMoney(l.amount) : negate(l.amount), narration: j.narration, counter: side(l.drCr === "Dr" ? "Cr" : "Dr") }))
    .filter((l) => !isZero(l.amount));
}

// ── documents ───────────────────────────────────────────────────────────────────────────────────

function toDocument(books: FirmBooks, head: Omit<LedgerDocument, "postings">, legs: Leg[]): LedgerDocument {
  const postings = legs.map(
    (leg, i): Posting => ({
      id: `${head.docId}:${i + 1}`,
      date: head.date,
      accountId: leg.accountId,
      accountName: nameOf(books, leg.accountId),
      amount: leg.amount,
      docType: head.docType,
      docId: head.docId,
      docNo: head.docNo,
      voucherType: head.voucherType,
      narration: leg.narration,
      counterAccountIds: leg.counter,
      particulars: leg.counter.map((id) => nameOf(books, id)).join(", "),
    }),
  );
  return { ...head, postings };
}

/** A voucher whose every line is another cash / bank book moves money between books: a contra. */
const voucherTypeOf = (v: Voucher, books: FirmBooks): LedgerVoucherType =>
  v.lines.length > 0 && v.lines.every((l) => isBookAccount(books, l.accountId)) ? "Contra" : v.type === "payment" ? "Payment" : "Receipt";

export const voucherDocument = (v: Voucher, books: FirmBooks): LedgerDocument => {
  const legs = voucherLegs(v, books);
  const bookLegs = legs.filter((l) => l.accountId === v.bookAccountId);
  return toDocument(
    books,
    {
      docType: v.book,
      docId: v.id,
      docNo: voucherNo(v.series, v.number),
      date: v.date,
      voucherType: voucherTypeOf(v, books),
      partyId: v.lines[0]?.accountId,
      amount: toMoney(dec(add(...bookLegs.map((l) => l.amount))).abs()),
      narration: v.lines[0]?.narration ?? "",
    },
    legs,
  );
};

export const invoiceDocument = (inv: Invoice, books: FirmBooks): LedgerDocument => {
  const legs = invoiceLegs(inv, books);
  return toDocument(
    books,
    {
      docType: inv.kind,
      docId: inv.id,
      docNo: invoiceNo(inv.series, inv.number),
      date: inv.date,
      voucherType: inv.kind === "sales" ? "Sales" : "Purchase",
      partyId: inv.partyId,
      amount: inv.status === "cancelled" ? "0.00" : computeFor(inv, books).billAmount,
      narration: legs[0]?.narration ?? "",
    },
    legs,
  );
};

export const journalDocument = (j: JournalEntry, books: FirmBooks): LedgerDocument => {
  const legs = journalLegs(j);
  return toDocument(
    books,
    { docType: "journal", docId: j.id, docNo: j.number, date: j.date, voucherType: "Journal", amount: add(...legs.filter((l) => !isNegative(l.amount)).map((l) => l.amount)), narration: j.narration },
    legs,
  );
};

/** Every document that posts (cancelled ones post nothing and are left out), oldest first. */
export function documents(books: FirmBooks): LedgerDocument[] {
  const all = [
    ...books.journals.map((j) => journalDocument(j, books)),
    ...books.vouchers.filter((v) => v.status !== "cancelled").map((v) => voucherDocument(v, books)),
    ...books.invoices.filter((i) => i.status !== "cancelled").map((i) => invoiceDocument(i, books)),
  ];
  // Array.prototype.sort is stable: documents of one day keep the order journals, vouchers, invoices.
  return all.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Every posting of the books, oldest first. Optionally only up to and including `asOn`. */
export const postings = (books: FirmBooks, asOn?: string): Posting[] =>
  documents(books)
    .filter((d) => !asOn || d.date <= asOn)
    .flatMap((d) => d.postings);

// ── balances ────────────────────────────────────────────────────────────────────────────────────

/** Closing balance of every account (Dr positive): opening balance + postings. */
export function balances(books: FirmBooks, asOn?: string): Map<string, Money> {
  const out = new Map<string, Money>(books.accounts.map((a) => [a.id, toMoney(a.openingBalance)]));
  for (const p of postings(books, asOn)) out.set(p.accountId, add(out.get(p.accountId) ?? "0.00", p.amount));
  return out;
}

export const balanceOf = (books: FirmBooks, accountId: string, asOn?: string): Money => balances(books, asOn).get(accountId) ?? "0.00";

/**
 * Movement of every account between two dates, both inclusive. Opening balances count as dated on the
 * first day of the financial year, so a period that starts there (or earlier) includes them.
 */
export function movements(books: FirmBooks, from: string, to: string): Map<string, Money> {
  const includeOpening = from <= books.config.fyStart;
  const out = new Map<string, Money>(books.accounts.map((a) => [a.id, includeOpening ? toMoney(a.openingBalance) : "0.00"]));
  for (const p of postings(books, to)) if (p.date >= from) out.set(p.accountId, add(out.get(p.accountId) ?? "0.00", p.amount));
  return out;
}

/** Sum of the balances of the accounts that pass `pick` (Dr positive). */
export const sumBalances = (books: FirmBooks, bal: Map<string, Money>, pick: (a: AccountRecord) => boolean): Money =>
  add(...books.accounts.filter(pick).map((a) => bal.get(a.id) ?? "0.00"));

export function trialBalance(books: FirmBooks, asOn?: string): TrialBalance {
  const bal = balances(books, asOn);
  const rows = books.accounts
    .map((a) => {
      const b = bal.get(a.id) ?? "0.00";
      return { accountId: a.id, name: a.name, group: a.group, debit: isNegative(b) ? "0.00" : b, credit: isNegative(b) ? negate(b) : "0.00" };
    })
    .filter((r) => !isZero(r.debit) || !isZero(r.credit));
  return { asOn: asOn ?? null, rows, totalDebit: add(...rows.map((r) => r.debit)), totalCredit: add(...rows.map((r) => r.credit)) };
}

/** Ledger of one account for a date range: balance brought forward, the entries, the running balance. */
export function accountLedger(books: FirmBooks, accountId: string, from: string, to: string): Ledger {
  const account = accountOf(books, accountId);
  if (!account) throw new ApiError("NOT_FOUND", `Account "${accountId}" does not exist`);
  const mine = postings(books, to).filter((p) => p.accountId === accountId);
  const opening = add(account.openingBalance, ...mine.filter((p) => p.date < from).map((p) => p.amount));

  let balance = opening;
  const rows = mine
    .filter((p) => p.date >= from)
    .map((p): LedgerRow => {
      balance = add(balance, p.amount);
      const isDebit = !isNegative(p.amount);
      return {
        entry: { id: p.id, date: p.date, voucherType: p.voucherType, voucherNo: p.docNo, narration: p.narration, docType: p.docType, docId: p.docId },
        particulars: p.particulars,
        debit: isDebit ? p.amount : null,
        credit: isDebit ? null : negate(p.amount),
        balance,
      };
    });

  return {
    accountId,
    accountName: account.name,
    from,
    to,
    opening,
    rows,
    totalDebit: add(...rows.map((r) => r.debit ?? "0")),
    totalCredit: add(...rows.map((r) => r.credit ?? "0")),
    closing: balance,
  };
}

// ── outstanding ─────────────────────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
export const daysBetween = (fromIso: string, toIso: string): number => Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);

const bucketOf = (ageDays: number): 0 | 1 | 2 | 3 => (ageDays <= 30 ? 0 : ageDays <= 60 ? 1 : ageDays <= 90 ? 2 : 3);

interface Bill {
  ref: string;
  date: string;
  amount: Money;
}

/**
 * Bills of one party that are still open on `asOn`. Bills are the opening bills plus every posting that
 * increases what the party owes (invoices); postings the other way (receipts) are set off against the
 * oldest bills first. `sign` is +1 for receivables (Dr balances) and −1 for payables.
 */
function openBills(books: FirmBooks, account: AccountRecord, all: Posting[], asOn: string, sign: 1 | -1): OpenBill[] {
  const directed = (v: Money): Money => (sign === 1 ? toMoney(v) : negate(v));
  const opening = books.openingBills.filter((b) => b.accountId === account.id);
  const openingBalance = directed(account.openingBalance);
  // An opening balance that is not (fully) explained by opening bills is one more bill, dated at the start of the year.
  const unexplained = sub(openingBalance, add(...opening.map((b) => b.amount)));

  const bills: Bill[] = opening.filter((b) => b.date <= asOn).map((b) => ({ ref: b.ref, date: b.date, amount: toMoney(b.amount) }));
  let settled: Money = "0.00";
  if (isNegative(unexplained)) settled = negate(unexplained);
  else if (!isZero(unexplained)) bills.push({ ref: "Opening balance", date: books.config.fyStart, amount: unexplained });

  for (const p of all) {
    if (p.accountId !== account.id) continue;
    const amount = directed(p.amount);
    if (isNegative(amount)) settled = sub(settled, amount);
    else bills.push({ ref: p.docNo, date: p.date, amount });
  }
  bills.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const open: OpenBill[] = [];
  for (const bill of bills) {
    const paid = dec(settled).greaterThan(bill.amount) ? bill.amount : settled;
    settled = sub(settled, paid);
    const pending = sub(bill.amount, paid);
    if (!isZero(pending)) open.push({ ref: bill.ref, date: bill.date, amount: bill.amount, pending, ageDays: Math.max(0, daysBetween(bill.date, asOn)) });
  }
  return open;
}

export const outstandingGroup = (side: OutstandingSide): AccountRecord["group"] => (side === "receivable" ? "sundry-debtors" : "sundry-creditors");

/** Party-wise receivables (or payables) on a date, split into ageing buckets by bill date. */
export function outstanding(books: FirmBooks, asOn: string, side: OutstandingSide = "receivable"): Outstanding {
  const all = postings(books, asOn);
  const group = outstandingGroup(side);
  const rows = books.accounts
    .filter((a) => a.group === group)
    .map((account): OutstandingRow => {
      const bills = openBills(books, account, all, asOn, side === "receivable" ? 1 : -1);
      const buckets: AgeingBuckets = ["0.00", "0.00", "0.00", "0.00"];
      for (const bill of bills) {
        const i = bucketOf(bill.ageDays);
        buckets[i] = add(buckets[i], bill.pending);
      }
      return { id: account.id, party: account.name, buckets, total: add(...buckets), bills };
    })
    .filter((r) => !isZero(r.total))
    .sort((a, b) => dec(b.total).comparedTo(a.total));
  const bucketTotals = AGEING_BUCKETS.map((_, i) => add(...rows.map((r) => r.buckets[i] ?? "0"))) as AgeingBuckets;
  return { asOn, side, rows, bucketTotals, total: add(...bucketTotals) };
}

/** Total receivable right now: what the dashboard's Outstanding tile shows. */
export const totalReceivable = (books: FirmBooks, bal: Map<string, Money> = balances(books)): Money =>
  add(...books.accounts.filter((a) => a.group === "sundry-debtors").map((a) => bal.get(a.id) ?? "0.00").filter((b) => !isNegative(b)));
