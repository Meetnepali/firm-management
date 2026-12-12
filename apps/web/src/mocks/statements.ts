import { accountGroup, type AccountGroupId, type BalanceSheet, type ProfitAndLoss, type StatementGroup, type StatementLine } from "@fm/domain";
import { add, isNegative, isZero, sub, type Money } from "@fm/money";
import { balances, movements } from "./ledger";
import { stockValue } from "./stock";
import type { AccountRecord, FirmBooks } from "./types";

/** Profit & Loss and Balance Sheet, rolled up from the account balances by account group. */

const negate = (v: Money): Money => sub(0, v);

const dayBefore = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const inGroup = (books: FirmBooks, group: AccountGroupId): AccountRecord[] => books.accounts.filter((a) => a.group === group);

/** One line per account of the group that has a balance. `sign` −1 shows credit balances as positive. */
const accountLines = (books: FirmBooks, bal: Map<string, Money>, group: AccountGroupId, sign: 1 | -1): StatementLine[] =>
  inGroup(books, group)
    .map((a) => ({ label: a.name, amount: sign === 1 ? (bal.get(a.id) ?? "0.00") : negate(bal.get(a.id) ?? "0.00"), accountId: a.id }))
    .filter((l) => !isZero(l.amount));

/** The whole group as one line, e.g. "Sundry debtors". */
const groupLine = (books: FirmBooks, bal: Map<string, Money>, group: AccountGroupId, sign: 1 | -1): StatementLine[] => {
  const total = add(...inGroup(books, group).map((a) => bal.get(a.id) ?? "0.00"));
  return isZero(total) ? [] : [{ label: accountGroup(group).label, amount: sign === 1 ? total : negate(total) }];
};

const section = (label: string, lines: StatementLine[]): StatementGroup[] => (lines.length ? [{ label, lines }] : []);
const total = (groups: StatementGroup[]): Money => add(...groups.flatMap((g) => g.lines.map((l) => l.amount)));

/**
 * Profit & Loss for a period. Stock is valued at both ends: the opening stock is the stock account's
 * balance when the period starts with the financial year, otherwise the stock value the day before.
 * Net profit (or loss) is the balancing figure, placed on the lighter side.
 */
export function profitAndLoss(books: FirmBooks, from: string, to: string): ProfitAndLoss {
  const mov = movements(books, from, to);
  const fromYearStart = from <= books.config.fyStart;
  const openingStock = fromYearStart ? add(...inGroup(books, "stock").map((a) => balances(books, to).get(a.id) ?? "0.00")) : stockValue(books, dayBefore(from));
  const closingStock = stockValue(books, to);

  // The trading groups are always shown, even when empty, so the statement keeps its shape.
  const always = (label: string, lines: StatementLine[]): StatementGroup[] => [{ label, lines: lines.length ? lines : [{ label, amount: "0.00" }] }];

  const expenses: StatementGroup[] = [
    { label: "Opening stock", lines: [{ label: "Opening stock", amount: openingStock }] },
    ...always("Purchases", accountLines(books, mov, "purchase", 1)),
    ...section("Direct expenses", accountLines(books, mov, "direct-expenses", 1)),
    ...section("Indirect expenses", accountLines(books, mov, "indirect-expenses", 1)),
  ];
  const income: StatementGroup[] = [
    ...always("Sales", accountLines(books, mov, "sales", -1)),
    ...section("Direct income", accountLines(books, mov, "direct-income", -1)),
    { label: "Closing stock", lines: [{ label: "Closing stock", amount: closingStock }] },
    ...section("Indirect income", accountLines(books, mov, "indirect-income", -1)),
  ];

  const netProfit = sub(total(income), total(expenses));
  const loss = isNegative(netProfit);
  const result: StatementGroup = loss
    ? { label: "Net loss", lines: [{ label: "Net loss", amount: negate(netProfit) }] }
    : { label: "Net profit", lines: [{ label: "Net profit", amount: netProfit }] };
  return {
    from,
    to,
    netProfit,
    left: { title: "Expenses", groups: loss ? expenses : [...expenses, result] },
    right: { title: "Income", groups: loss ? [...income, result] : income },
  };
}

/**
 * Balance sheet as on a date. Net profit comes from the Profit & Loss for the year to that date, stock is
 * the closing stock at cost, and a bank account that is overdrawn is a borrowing, not an asset.
 */
export function balanceSheet(books: FirmBooks, asOn: string): BalanceSheet {
  const bal = balances(books, asOn);
  const netProfit = profitAndLoss(books, books.config.fyStart, asOn).netProfit;
  const banks = inGroup(books, "bank-accounts").map((a) => ({ account: a, balance: bal.get(a.id) ?? "0.00" }));
  const overdrawn = banks.filter((b) => isNegative(b.balance)).map((b): StatementLine => ({ label: `${b.account.name} (overdrawn)`, amount: negate(b.balance), accountId: b.account.id }));
  const inFunds = banks.filter((b) => !isNegative(b.balance) && !isZero(b.balance)).map((b): StatementLine => ({ label: b.account.name, amount: b.balance, accountId: b.account.id }));

  return {
    asOn,
    left: {
      title: "Liabilities",
      groups: [
        { label: "Capital account", lines: [...accountLines(books, bal, "capital", -1), { label: "Net profit for the period", amount: netProfit }] },
        ...section("Bank borrowings", [...accountLines(books, bal, "bank-borrowings", -1), ...overdrawn]),
        ...section("Current liabilities", [...groupLine(books, bal, "sundry-creditors", -1), ...groupLine(books, bal, "gst-payable", -1), ...groupLine(books, bal, "tds-payable", -1)]),
      ],
    },
    right: {
      title: "Assets",
      groups: [
        ...section("Fixed assets", accountLines(books, bal, "fixed-assets", 1)),
        {
          label: "Current assets",
          lines: [
            { label: "Closing stock", amount: stockValue(books, asOn) },
            ...groupLine(books, bal, "sundry-debtors", 1),
            ...accountLines(books, bal, "cash", 1),
            ...inFunds,
            ...groupLine(books, bal, "gst-input", 1),
            ...groupLine(books, bal, "deposits-advances", 1),
          ],
        },
      ],
    },
  };
}
