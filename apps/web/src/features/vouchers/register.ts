import { voucherNo, voucherTotal, type Account, type Voucher } from "@fm/domain";
import { formatDate } from "@/shared/lib/dates";
import { VOUCHER_TYPE_LABEL, type BookInfo } from "./books";

export const REGISTER_HEAD = ["Voucher No", "Voucher Date", "Account Name", "City", "Voucher Type", "Mode / Chq. no.", "Chq. date", "Total Voucher Amt.", "C/D", "Status", "Audited", "Narration"];

/** The rows of the register as text: one array per voucher, in the column order of REGISTER_HEAD. Amounts are plain numbers for CSV. */
export function registerRows(vouchers: Voucher[], book: BookInfo, accountOf: (id: string | undefined) => Account | undefined, plainAmounts = false): string[][] {
  return vouchers.map((v) => {
    const first = v.lines[0];
    const account = accountOf(first?.accountId);
    const more = v.lines.length > 1 ? ` +${v.lines.length - 1} more` : "";
    return [
      voucherNo(v.series, v.number),
      plainAmounts ? v.date : formatDate(v.date),
      `${account?.name ?? ""}${more}`,
      account?.city ?? "",
      VOUCHER_TYPE_LABEL[v.type],
      book.hasPaymentDetails && v.payment ? [v.payment.mode, v.payment.instrumentNo].filter(Boolean).join(" · ") : "",
      v.payment?.mode === "Cheque" ? (plainAmounts ? v.payment.instrumentDate : formatDate(v.payment.instrumentDate)) : "",
      voucherTotal(v),
      v.type === "payment" ? "Dr" : "Cr",
      v.status === "cancelled" ? "Cancelled" : "Posted",
      v.audited ? "Yes" : "No",
      first?.narration ?? "",
    ];
  });
}
