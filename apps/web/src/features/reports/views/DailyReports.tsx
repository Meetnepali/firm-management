import type { BookLedger, DayBook } from "@fm/domain";
import { formatDrCr, formatIndian } from "@fm/money";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useBookLedger, useDayBook } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { Card } from "@/shared/ui";
import { AccountLink, DocLink } from "../components/Links";
import { Note, reportState } from "../components/ReportState";
import { ReportShell, type CsvOutput } from "../components/ReportShell";
import { headRow, num, rowLine, td, tdNum, th, thR, totalCell, totalRow } from "../components/table";
import { drCrPlain } from "../csv";
import { useReportPeriod } from "../periodStore";
import type { ReportView } from "../catalog";

interface Shared {
  views: ReportView[];
  active: string;
  setView: (id: string) => void;
}

/** Daily Reports: Day book, Cash book and Bank book. */
export function DailyReports({ views, active, setView }: Shared) {
  return active === "day-book" ? <DayBookView views={views} active={active} setView={setView} /> : <BookView book={active === "bank-book" ? "bank" : "cash"} views={views} active={active} setView={setView} />;
}

function dayBookCsv(book: DayBook): CsvOutput {
  return {
    rows: [
      ["Date", "Voucher type", "Voucher no.", "Dr/Cr", "Account", "Narration", "Debit", "Credit"],
      ...book.documents.flatMap((d) => d.lines.map((l) => [formatDate(d.date), d.voucherType, d.voucherNo, l.debit ? "Dr" : "Cr", l.account, l.narration, l.debit ?? "", l.credit ?? ""])),
      ["", "", "", "", "Total", "", book.totalDebit, book.totalCredit],
    ],
  };
}

function DayBookView({ views, active, setView }: Shared) {
  const period = useReportPeriod();
  const query = useDayBook({ from: period.from, to: period.to });
  const book = query.data;
  const state = reportState(query);
  return (
    <ReportShell title="Daily Reports" views={views} activeView={active} onViewChange={setView} csv={book && dayBookCsv(book)}>
      {state ??
        (book && (
          <Card className="w-full overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className={headRow}>
                    <th scope="col" className={th}>Date</th>
                    <th scope="col" className={th}>Voucher type</th>
                    <th scope="col" className={th}>Voucher no.</th>
                    <th scope="col" className={`${th} w-full`}>Particulars</th>
                    <th scope="col" className={thR}>Debit</th>
                    <th scope="col" className={thR}>Credit</th>
                  </tr>
                </thead>
                {book.documents.map((doc) => (
                  <tbody key={`${doc.docType}:${doc.docId}`} className="border-b border-border">
                    {doc.lines.map((line, i) => {
                      const pad = `${i === 0 ? "pt-2.5" : "pt-0.5"} ${i === doc.lines.length - 1 ? "pb-2.5" : "pb-0.5"}`;
                      const cell = `px-4 text-[13px]/[normal] whitespace-nowrap text-text ${pad}`;
                      return (
                        <tr key={i}>
                          <td className={cell}>{i === 0 && formatDate(doc.date)}</td>
                          <td className={cell}>{i === 0 && doc.voucherType}</td>
                          <td className={cell}>
                            {i === 0 && (
                              <DocLink docType={doc.docType} docId={doc.docId}>
                                {doc.voucherNo}
                              </DocLink>
                            )}
                          </td>
                          <td className={cell}>
                            <span className="mr-2 inline-block w-5 text-[12px] text-muted">{line.debit ? "Dr" : "Cr"}</span>
                            <AccountLink accountId={line.accountId}>{line.account}</AccountLink>
                            {line.narration && <span className="ml-2 text-muted">{line.narration}</span>}
                          </td>
                          <td className={`${cell} ${num}`}>{line.debit && formatIndian(line.debit)}</td>
                          <td className={`${cell} ${num}`}>{line.credit && formatIndian(line.credit)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
                {book.documents.length === 0 && (
                  <tbody>
                    <tr className={rowLine}>
                      <td colSpan={6} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No documents were entered in the selected period.</td>
                    </tr>
                  </tbody>
                )}
                <tfoot>
                  <tr className={totalRow}>
                    <td className={totalCell} colSpan={4}>
                      {book.documents.length} {book.documents.length === 1 ? "document" : "documents"} · Total
                    </td>
                    <td className={`${totalCell} ${num}`} data-testid="daybook-debit">{formatIndian(book.totalDebit)}</td>
                    <td className={`${totalCell} ${num}`} data-testid="daybook-credit">{formatIndian(book.totalCredit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        ))}
      <Note>Every document posted in the period in date order, with its debit and credit lines; cancelled documents post nothing and are not listed.</Note>
    </ReportShell>
  );
}

function bookCsv(l: BookLedger): CsvOutput {
  return {
    rows: [
      ["Date", "Voucher type", "Voucher no.", "Particulars", "Narration", "Receipts", "Payments", "Balance"],
      [formatDate(l.from), "", "", "Opening balance", "", "", "", drCrPlain(l.opening)],
      ...l.rows.map((r) => [formatDate(r.entry.date), r.entry.voucherType, r.entry.voucherNo, r.particulars, r.entry.narration, r.debit ?? "", r.credit ?? "", drCrPlain(r.balance)]),
      ["", "", "", "Total", "", l.totalDebit, l.totalCredit, drCrPlain(l.closing)],
    ],
  };
}

function BookView({ book, views, active, setView }: Shared & { book: "cash" | "bank" }) {
  const period = useReportPeriod();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { bank?: unknown };
  const accountId = book === "bank" && search.bank !== undefined ? String(search.bank) : undefined;
  const query = useBookLedger({ book, accountId, from: period.from, to: period.to });
  const ledger = query.data;
  const state = reportState(query);
  const name = book === "cash" ? "Cash book" : "Bank book";

  return (
    <ReportShell title="Daily Reports" note={name} views={views} activeView={active} onViewChange={setView} csv={ledger && bookCsv(ledger)}>
      {state ??
        (ledger && (
          <Card className="flex w-full flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              {book === "bank" ? (
                <label className="flex items-center gap-2.5 text-[13px]/[normal] font-medium text-text">
                  Bank account
                  <select
                    aria-label="Bank account"
                    className="min-w-[280px] cursor-pointer rounded-lg bg-surface px-2.5 py-[7px] text-[13px]/[normal] font-normal text-text outline outline-1 -outline-offset-1 outline-border focus-visible:outline-2 focus-visible:outline-primary print:hidden"
                    value={ledger.accountId}
                    onChange={(e) => void navigate({ search: ((prev: Record<string, unknown>) => ({ ...prev, bank: e.target.value })) as never, replace: true })}
                  >
                    {ledger.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <span className="hidden font-semibold print:inline">{ledger.accountName}</span>
                </label>
              ) : (
                <p className="text-[13px]/[normal] font-medium text-text">{ledger.accountName}</p>
              )}
              <p className="text-[13px]/[normal] text-muted">
                Closing balance <span className="ml-1.5 font-semibold text-text tabular" data-testid="book-closing">₹ {formatDrCr(ledger.closing)}</span>
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className={headRow}>
                    <th scope="col" className={th}>Date</th>
                    <th scope="col" className={th}>Voucher type</th>
                    <th scope="col" className={th}>Voucher no.</th>
                    <th scope="col" className={`${th} w-full`}>Particulars</th>
                    <th scope="col" className={thR}>Receipts</th>
                    <th scope="col" className={thR}>Payments</th>
                    <th scope="col" className={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={rowLine}>
                    <td className={td}>{formatDate(ledger.from)}</td>
                    <td className={td} colSpan={2} />
                    <td className={`${td} font-medium`}>Opening balance</td>
                    <td className={td} />
                    <td className={td} />
                    <td className={tdNum}>{formatDrCr(ledger.opening)}</td>
                  </tr>
                  {ledger.rows.map((row) => (
                    <tr key={row.entry.id} className={rowLine}>
                      <td className={td}>{formatDate(row.entry.date)}</td>
                      <td className={td}>{row.entry.voucherType}</td>
                      <td className={td}>
                        <DocLink docType={row.entry.docType} docId={row.entry.docId}>
                          {row.entry.voucherNo}
                        </DocLink>
                      </td>
                      <td className={td}>
                        {row.particulars}
                        <span className="ml-2 text-muted">{row.entry.narration}</span>
                      </td>
                      <td className={tdNum}>{row.debit && formatIndian(row.debit)}</td>
                      <td className={tdNum}>{row.credit && formatIndian(row.credit)}</td>
                      <td className={tdNum}>{formatDrCr(row.balance)}</td>
                    </tr>
                  ))}
                  {ledger.rows.length === 0 && (
                    <tr className={rowLine}>
                      <td colSpan={7} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No entries in this book in the selected period.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className={totalRow}>
                    <td className={totalCell} colSpan={4}>
                      {ledger.rows.length} {ledger.rows.length === 1 ? "entry" : "entries"} · Closing balance
                    </td>
                    <td className={`${totalCell} ${num}`}>{formatIndian(ledger.totalDebit)}</td>
                    <td className={`${totalCell} ${num}`}>{formatIndian(ledger.totalCredit)}</td>
                    <td className={`${totalCell} ${num}`}>{formatDrCr(ledger.closing)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        ))}
      <Note>Receipts are what came into the {book === "cash" ? "cash account" : "bank account"}, payments what went out; the closing balance equals the account's balance.</Note>
    </ReportShell>
  );
}
