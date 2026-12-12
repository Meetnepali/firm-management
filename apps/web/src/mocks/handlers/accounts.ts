import { GST_STATES, isValidGstin } from "@fm/gst";
import { ApiError, defaultGroupOf, slugify, type Account, type AccountInput, type FieldErrors } from "@fm/domain";
import { add, sub, toMoney, type Money } from "@fm/money";
import { booksOf, commit } from "../db";
import { accountOf, balances } from "../ledger";
import type { AccountRecord, FirmBooks } from "../types";

const STATE_CODE_BY_NAME: Record<string, string> = Object.fromEntries(Object.entries(GST_STATES).map(([code, name]) => [name.toLowerCase(), code]));

const stateCodeOfAccount = (a: AccountRecord): string | undefined => (a.gstin ? a.gstin.slice(0, 2) : STATE_CODE_BY_NAME[a.state?.trim().toLowerCase() ?? ""]);

/** The account as the API returns it: with its live balance and, for parties, a complete party profile. */
export function toAccount(books: FirmBooks, record: AccountRecord, bal: Map<string, Money> = balances(books)): Account {
  const stateCode = stateCodeOfAccount(record);
  const account: Account = { ...record, ...(stateCode ? { stateCode } : {}), balance: bal.get(record.id) ?? "0.00" };
  if (record.kind !== "party") return account;
  const fallbackAddress = [record.city, record.state].filter(Boolean).join(", ") || "Same as billing address";
  return {
    ...account,
    creditDays: record.creditDays ?? 0,
    creditLimit: record.creditLimit ?? "0.00",
    paymentTerms: record.paymentTerms ?? "—",
    addresses: record.addresses?.length ? record.addresses : [{ label: fallbackAddress, stateCode: stateCode ?? books.stateCode }],
  };
}

export function list(firmId: string): Account[] {
  const books = booksOf(firmId);
  const bal = balances(books);
  return books.accounts.map((a) => toAccount(books, a, bal));
}

export function get(firmId: string, accountId: string): Account {
  const books = booksOf(firmId);
  const record = accountOf(books, accountId);
  if (!record) throw new ApiError("NOT_FOUND", `Account "${accountId}" does not exist`);
  return toAccount(books, record);
}

function validate(books: FirmBooks, input: Partial<AccountInput>, selfId?: string): FieldErrors {
  const errors: FieldErrors = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) errors.name = "Enter the account name.";
    else if (books.accounts.some((a) => a.id !== selfId && a.name.toLowerCase() === name.toLowerCase())) errors.name = "An account with this name already exists.";
  }
  if (input.gstin && !isValidGstin(input.gstin)) errors.gstin = "This is not a valid GSTIN.";
  if (input.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(input.pan)) errors.pan = "PAN has 10 characters, like AAACZ0580B.";
  else if (input.pan && input.gstin && !errors.gstin && input.gstin.slice(2, 12) !== input.pan) errors.pan = "PAN does not match the GSTIN.";
  if (input.creditDays !== undefined && (!Number.isInteger(input.creditDays) || input.creditDays < 0)) errors.creditDays = "Enter whole days.";
  if (input.creditLimit !== undefined && !/^\d+(\.\d+)?$/.test(input.creditLimit)) errors.creditLimit = "Enter an amount.";
  if (input.openingBalance !== undefined && !/^-?\d+(\.\d+)?$/.test(input.openingBalance)) errors.openingBalance = "Enter an amount.";
  return errors;
}

/**
 * Change an account's opening balance. The other side goes to the capital account, so the books stay
 * balanced (the trial balance still adds up to zero).
 */
function setOpening(books: FirmBooks, record: AccountRecord, opening: Money): void {
  const capital = accountOf(books, books.config.capitalAccountId);
  const change = sub(opening, record.openingBalance);
  record.openingBalance = toMoney(opening);
  if (capital && capital.id !== record.id) capital.openingBalance = sub(capital.openingBalance, change);
}

const clean = (input: Partial<AccountInput>): Partial<AccountRecord> => {
  const { openingBalance: _opening, ...rest } = input;
  const out: Partial<AccountRecord> = { ...rest };
  if (rest.name !== undefined) out.name = rest.name.trim().replace(/\s+/g, " ");
  if (rest.gstin) out.pan = rest.pan ?? rest.gstin.slice(2, 12);
  return out;
};

export function create(firmId: string, input: AccountInput): Account {
  const books = booksOf(firmId);
  const errors = validate(books, { ...input, name: input.name ?? "" });
  if (Object.keys(errors).length) throw new ApiError("VALIDATION", Object.values(errors)[0] ?? "Check the account details.", errors);
  const base = slugify(input.name, "account");
  let id = base;
  for (let n = 2; books.accounts.some((a) => a.id === id); n++) id = `${base}-${n}`;
  const record: AccountRecord = { ...clean(input), id, name: input.name.trim().replace(/\s+/g, " "), kind: input.kind, group: input.group ?? defaultGroupOf(input.kind), openingBalance: "0.00" };
  books.accounts.push(record);
  setOpening(books, record, input.openingBalance ?? "0.00");
  commit();
  return toAccount(books, record);
}

export function update(firmId: string, accountId: string, patch: Partial<AccountInput>): Account {
  const books = booksOf(firmId);
  const record = accountOf(books, accountId);
  if (!record) throw new ApiError("NOT_FOUND", `Account "${accountId}" does not exist`);
  const errors = validate(books, patch, accountId);
  if (Object.keys(errors).length) throw new ApiError("VALIDATION", Object.values(errors)[0] ?? "Check the account details.", errors);
  Object.assign(record, clean(patch));
  if (patch.openingBalance !== undefined) setOpening(books, record, patch.openingBalance);
  commit();
  return toAccount(books, record);
}

/** Opening balances of every account add up to this (zero when the books are balanced). */
export const openingTotal = (books: FirmBooks): Money => add(...books.accounts.map((a) => a.openingBalance));
