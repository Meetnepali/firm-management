import { voucherNo, type TdsPartyRow, type TdsReport, type TdsVoucherRow } from "@fm/domain";
import { add, isZero, sub } from "@fm/money";
import { accountOf } from "../ledger";
import type { FirmBooks } from "../types";

/**
 * TDS deducted on payments, from the TDS amounts on cash and bank vouchers (the same lines the posting
 * engine credits to TDS payable). Vouchers have no section field, so nothing here is split by section.
 */
export function tdsReport(books: FirmBooks, from: string, to: string): TdsReport {
  const cfg = books.config;
  const vouchers: TdsVoucherRow[] = [];
  let receivableTds = "0.00";

  const posted = books.vouchers.filter((v) => v.status !== "cancelled" && v.date >= from && v.date <= to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.series === b.series ? a.number - b.number : a.series < b.series ? -1 : 1));
  for (const v of posted) {
    for (const line of v.lines) {
      if (isZero(line.tdsAmount)) continue;
      // TDS on a credit line was deducted by the payer from a receipt: it is receivable, not part of this report.
      if (line.drCr === "Cr") {
        receivableTds = add(receivableTds, line.tdsAmount);
        continue;
      }
      const party = accountOf(books, line.accountId);
      vouchers.push({
        id: `${v.id}:${line.id}`,
        voucherId: v.id,
        book: v.book,
        voucherNo: voucherNo(v.series, v.number),
        date: v.date,
        partyId: line.accountId,
        party: party?.name ?? line.accountId,
        pan: party?.pan ?? "",
        narration: line.narration,
        amount: line.amount,
        tds: line.tdsAmount,
        net: sub(line.amount, line.tdsAmount),
      });
    }
  }

  const parties: TdsPartyRow[] = [];
  for (const row of vouchers) {
    let p = parties.find((x) => x.partyId === row.partyId);
    if (!p) parties.push((p = { partyId: row.partyId, party: row.party, pan: row.pan, vouchers: 0, amount: "0.00", tds: "0.00" }));
    p.vouchers += 1;
    p.amount = add(p.amount, row.amount);
    p.tds = add(p.tds, row.tds);
  }
  parties.sort((a, b) => (a.party.toLowerCase() < b.party.toLowerCase() ? -1 : 1));

  return {
    from,
    to,
    sectionRecorded: false,
    vouchers,
    parties,
    totalAmount: add(...vouchers.map((r) => r.amount)),
    totalTds: add(...vouchers.map((r) => r.tds)),
    payableAccountId: cfg.tdsPayableAccountId,
    broughtForward: sub(0, accountOf(books, cfg.tdsPayableAccountId)?.openingBalance ?? "0.00"),
    receivableAccountId: cfg.tdsReceivableAccountId,
    receivableTds,
  };
}
