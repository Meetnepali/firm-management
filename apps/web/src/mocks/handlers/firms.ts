import { stateCodeOf } from "@fm/gst";
import { ApiError, slugify, validateNewFirm, type Firm, type NewFirmInput } from "@fm/domain";
import { add } from "@fm/money";
import { booksOf, commit, db, firmOf } from "../db";
import { balances, sumBalances, totalReceivable } from "../ledger";
import { BADGE_COLORS } from "../seed";
import type { FirmRecord } from "../types";

/** Net balance on the firm card: cash in hand + receivables (plus the firm's seeded offset). */
function toFirm(record: FirmRecord): Firm {
  const { netBalanceOffset, ...firm } = record;
  const books = booksOf(record.id);
  const bal = balances(books);
  const cash = sumBalances(books, bal, (a) => a.kind === "cash");
  return { ...firm, netBalance: add(netBalanceOffset, cash, totalReceivable(books, bal)) };
}

export const list = (): Firm[] => db().firms.map(toFirm);

export const get = (firmId: string): Firm => toFirm(firmOf(firmId));

/** A new firm starts with the default chart of accounts and empty books. */
export function create(input: NewFirmInput): Firm {
  const firms = db().firms;
  const name = input.name.trim().replace(/\s+/g, " ");
  const gstin = input.gstin.trim().toUpperCase();
  const errors = validateNewFirm({ name, gstin }, firms);
  if (Object.keys(errors).length) throw new ApiError("VALIDATION", errors.name ?? errors.gstin ?? "Check the firm details.", errors);

  const base = slugify(name, "firm");
  let id = base;
  for (let n = 2; firms.some((f) => f.id === id); n++) id = `${base}-${n}`;
  const record: FirmRecord = { id, name, legalName: name, gstin, stateCode: stateCodeOf(gstin), fyLabel: input.fyLabel, netBalanceOffset: "0.00", color: BADGE_COLORS[firms.length % BADGE_COLORS.length] };
  firms.push(record);
  booksOf(id);
  commit();
  return toFirm(record);
}
