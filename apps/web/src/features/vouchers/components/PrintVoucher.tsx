import { netOf, sideTotal, voucherNo, voucherTotal, type Account, type Firm, type Voucher } from "@fm/domain";
import { amountInWords, formatIndian } from "@fm/money";
import { formatDate, weekdayOf } from "@/shared/lib/dates";
import { VOUCHER_TYPE_LABEL, type BookInfo } from "../books";
import { PrintLetterhead, PrintSheet } from "./PrintSheet";

/** A printable voucher: letterhead, number and date, account lines, amount in words, narration and signature lines. */
export function PrintVoucher({ voucher, book, firm, accountOf }: { voucher: Voucher; book: BookInfo; firm: Firm | undefined; accountOf: (id: string | undefined) => Account | undefined }) {
  const total = voucherTotal(voucher);
  const net = voucher.lines.map((l) => ({ drCr: l.drCr, netAmount: netOf(l.amount, l.tdsAmount) }));
  const narration = voucher.lines.map((l) => l.narration).filter(Boolean).join("; ");
  return (
    <PrintSheet>
      <PrintLetterhead name={firm?.legalName || firm?.name || ""} lines={[firm?.gstin ? `GSTIN ${firm.gstin}` : ""]} />
      <h2 style={{ textAlign: "center", fontSize: 15, fontWeight: 700, margin: "6px 0 10px", textDecoration: "underline" }}>
        {book.registerName.replace("Book", "")}
        {VOUCHER_TYPE_LABEL[voucher.type]} Voucher{voucher.status === "cancelled" ? " (CANCELLED)" : ""}
      </h2>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <div>
          Voucher no.: <strong>{voucherNo(voucher.series, voucher.number)}</strong>
        </div>
        <div>
          Date: <strong>{formatDate(voucher.date)}</strong> ({weekdayOf(voucher.date)})
        </div>
      </div>
      {voucher.payment && (
        <div style={{ marginBottom: 8 }}>
          Mode: {voucher.payment.mode}
          {voucher.payment.instrumentNo && ` · ${voucher.payment.mode === "Cheque" ? "Chq. no." : "Ref. no."} ${voucher.payment.instrumentNo}`} · Date {formatDate(voucher.payment.instrumentDate)}
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th style={{ width: 40 }}>Dr / Cr</th>
            <th>Account</th>
            <th className="num">Amount</th>
            <th className="num">TDS</th>
            <th className="num">Net amount</th>
            <th>Narration</th>
          </tr>
        </thead>
        <tbody>
          {voucher.lines.map((l) => (
            <tr key={l.id}>
              <td>{l.drCr}</td>
              <td>{accountOf(l.accountId)?.name ?? l.accountId}</td>
              <td className="num">{formatIndian(l.amount)}</td>
              <td className="num">{formatIndian(l.tdsAmount)}</td>
              <td className="num">{formatIndian(l.netAmount)}</td>
              <td>{l.narration}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="num">
              <strong>Total Dr {formatIndian(sideTotal(net, "Dr"))} · Total Cr {formatIndian(sideTotal(net, "Cr"))}</strong>
            </td>
            <td className="num">
              <strong>{formatIndian(total)}</strong>
            </td>
            <td />
          </tr>
        </tbody>
      </table>
      <p style={{ marginTop: 10 }}>
        <strong>Amount in words:</strong> {amountInWords(total)}
      </p>
      {narration && (
        <p>
          <strong>Narration:</strong> {narration}
        </p>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 56 }}>
        {["Prepared by", "Checked by", "Authorised signatory", "Receiver's signature"].map((s) => (
          <div key={s} style={{ borderTop: "1px solid #000", paddingTop: 4, width: "22%", textAlign: "center" }}>
            {s}
          </div>
        ))}
      </div>
    </PrintSheet>
  );
}
