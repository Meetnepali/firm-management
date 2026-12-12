import { formatINR } from "@fm/money";
import type { Account, Firm, Voucher } from "@fm/domain";
import { formatDate } from "@/shared/lib/dates";
import type { BookInfo } from "../books";
import type { ListFilter } from "../store";
import { REGISTER_HEAD, registerRows } from "../register";
import { PrintLetterhead, PrintSheet } from "./PrintSheet";

/** The cash / bank book rows currently shown on the list, as a printable table. */
export function PrintRegister({
  rows,
  book,
  filter,
  firm,
  accountOf,
  receipts,
  payments,
}: {
  rows: Voucher[];
  book: BookInfo;
  filter: ListFilter;
  firm: Firm | undefined;
  accountOf: (id: string | undefined) => Account | undefined;
  receipts: string;
  payments: string;
}) {
  const head = REGISTER_HEAD.filter((_, i) => i !== 10);
  const body = registerRows(rows, book, accountOf).map((r) => r.filter((_, i) => i !== 10));
  return (
    <PrintSheet>
      <PrintLetterhead name={firm?.legalName || firm?.name || ""} lines={[firm?.gstin ? `GSTIN ${firm.gstin}` : ""]} />
      <h2 style={{ textAlign: "center", fontSize: 15, fontWeight: 700, margin: "6px 0 2px" }}>{book.registerName}</h2>
      <p style={{ textAlign: "center", margin: "0 0 10px" }}>
        {formatDate(filter.from)} to {formatDate(filter.to)}
        {filter.type !== "all" && ` · ${filter.type === "payment" ? "Payments" : "Receipts"} only`}
      </p>
      <table>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} className={i === 7 ? "num" : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r) => (
            <tr key={r[0]}>
              {r.map((cell, i) => (
                <td key={head[i]} className={i === 7 ? "num" : undefined}>
                  {i === 7 ? formatINR(cell) : cell}
                </td>
              ))}
            </tr>
          ))}
          {body.length === 0 && (
            <tr>
              <td colSpan={head.length}>No vouchers in this range.</td>
            </tr>
          )}
        </tbody>
      </table>
      <p style={{ marginTop: 8 }}>
        {rows.length} vouchers · Receipts {receipts} Cr · Payments {payments} Dr (cancelled vouchers excluded)
      </p>
    </PrintSheet>
  );
}
