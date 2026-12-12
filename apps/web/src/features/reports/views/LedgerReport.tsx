import { formatDrCr, formatIndian } from "@fm/money";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useAccounts, useLedger } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { Card } from "@/shared/ui";
import { DocLink } from "../components/Links";
import { Note, reportState } from "../components/ReportState";
import { ReportShell } from "../components/ReportShell";
import { num, td, th } from "../components/table";
import { drCrPlain } from "../csv";
import { useReportPeriod } from "../periodStore";

/** Ledger Account: pick an account, see opening, entries in the period and the running balance. The account and period live in the address. */
export function LedgerReport() {
  const period = useReportPeriod();
  const navigate = useNavigate();
  const accounts = useAccounts();
  const search = useSearch({ strict: false }) as { account?: unknown };
  const wanted = search.account === undefined ? "" : String(search.account);
  const account = accounts.find((a) => a.id === wanted) ?? accounts.find((a) => a.id === "cash") ?? accounts[0];

  const query = useLedger(account ? { accountId: account.id, from: period.from, to: period.to } : null);
  const ledger = query.data;
  const state = reportState(query);

  const csvRows = ledger && [
    ["Date", "Voucher type", "Voucher no.", "Particulars", "Narration", "Debit", "Credit", "Balance"],
    [formatDate(ledger.from), "", "", "Opening balance", "", "", "", drCrPlain(ledger.opening)],
    ...ledger.rows.map((r) => [formatDate(r.entry.date), r.entry.voucherType, r.entry.voucherNo, r.particulars, r.entry.narration, r.debit ?? "", r.credit ?? "", drCrPlain(r.balance)]),
    ["", "", "", "Total", "", ledger.totalDebit, ledger.totalCredit, drCrPlain(ledger.closing)],
  ];

  return (
    <ReportShell title="Ledger Account" csv={csvRows ? { rows: csvRows } : undefined}>
      <Card className="flex w-full flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <label className="flex items-center gap-2.5 text-[13px]/[normal] font-medium text-text">
            Account
            <select
              aria-label="Account"
              className="min-w-[280px] cursor-pointer rounded-lg bg-surface px-2.5 py-[7px] text-[13px]/[normal] font-normal text-text outline outline-1 -outline-offset-1 outline-border focus-visible:outline-2 focus-visible:outline-primary print:hidden"
              value={account?.id ?? ""}
              onChange={(e) => void navigate({ search: ((prev: Record<string, unknown>) => ({ ...prev, account: e.target.value })) as never, replace: true })}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <span className="hidden font-semibold print:inline">{account?.name}</span>
          </label>
          {ledger && (
            <p className="text-[13px]/[normal] text-muted">
              Closing balance <span className="ml-1.5 font-semibold text-text tabular" data-testid="ledger-closing">₹ {formatDrCr(ledger.closing)}</span>
            </p>
          )}
        </div>

        {state ? (
          <div className="px-4 py-10 text-center text-[13px]/[normal] text-muted">{query.isError ? "This ledger could not be read." : "Loading…"}</div>
        ) : (
          ledger && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg text-left">
                    <th scope="col" className={th}>Date</th>
                    <th scope="col" className={th}>Voucher type</th>
                    <th scope="col" className={th}>Voucher no.</th>
                    <th scope="col" className={`${th} w-full`}>Particulars</th>
                    <th scope="col" className={`${th} text-right`}>Debit</th>
                    <th scope="col" className={`${th} text-right`}>Credit</th>
                    <th scope="col" className={`${th} text-right`}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border">
                    <td className={td}>{formatDate(period.from)}</td>
                    <td className={`${td} text-muted`} colSpan={2} />
                    <td className={`${td} font-medium`}>Opening balance</td>
                    <td className={td} />
                    <td className={td} />
                    <td className={`${td} ${num}`}>{formatDrCr(ledger.opening)}</td>
                  </tr>
                  {ledger.rows.map((row) => (
                    <tr key={row.entry.id} className="border-b border-border">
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
                      <td className={`${td} ${num}`}>{row.debit && formatIndian(row.debit)}</td>
                      <td className={`${td} ${num}`}>{row.credit && formatIndian(row.credit)}</td>
                      <td className={`${td} ${num}`}>{formatDrCr(row.balance)}</td>
                    </tr>
                  ))}
                  {ledger.rows.length === 0 && (
                    <tr className="border-b border-border">
                      <td colSpan={7} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">
                        No entries for this account in the selected period.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-bg">
                    <td className={`${td} font-semibold`} colSpan={4}>
                      {ledger.rows.length} {ledger.rows.length === 1 ? "entry" : "entries"} · Closing balance
                    </td>
                    <td className={`${td} ${num} font-semibold`}>{formatIndian(ledger.totalDebit)}</td>
                    <td className={`${td} ${num} font-semibold`}>{formatIndian(ledger.totalCredit)}</td>
                    <td className={`${td} ${num} font-semibold`}>{formatDrCr(ledger.closing)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        )}
      </Card>
      <Note>
        Closing balances match the account master.
      </Note>
    </ReportShell>
  );
}
