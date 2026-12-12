import { accountGroup, type TrialBalance } from "@fm/domain";
import { formatIndian, isZero, sub } from "@fm/money";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Card } from "@/shared/ui";
import { AccountLink } from "../components/Links";
import { headRow, rowLine, th, thR, td, tdNum, totalCell, totalRow, num } from "../components/table";

const amount = (v: string): string => (isZero(v) ? "" : formatIndian(v));

/** Trial balance: every account with a balance, in the debit or credit column, with totals that tie. */
export function TrialBalanceTable({ report }: { report: TrialBalance }) {
  const diff = sub(report.totalDebit, report.totalCredit);
  const tied = isZero(diff);
  return (
    <>
      <Card className="w-full overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className={headRow}>
                <th scope="col" className={`${th} w-full`}>Account</th>
                <th scope="col" className={th}>Group</th>
                <th scope="col" className={thR}>Debit (₹)</th>
                <th scope="col" className={thR}>Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.accountId} className={rowLine}>
                  <td className={td}>
                    <AccountLink accountId={row.accountId}>{row.name}</AccountLink>
                  </td>
                  <td className={`${td} text-muted`}>{accountGroup(row.group).label}</td>
                  <td className={tdNum}>{amount(row.debit)}</td>
                  <td className={tdNum}>{amount(row.credit)}</td>
                </tr>
              ))}
              {report.rows.length === 0 && (
                <tr className={rowLine}>
                  <td colSpan={4} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No account has a balance on this date.</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className={totalRow}>
                <td className={totalCell} colSpan={2}>{report.rows.length} accounts · Total</td>
                <td className={`${totalCell} ${num}`} data-testid="tb-debit">{formatIndian(report.totalDebit)}</td>
                <td className={`${totalCell} ${num}`} data-testid="tb-credit">{formatIndian(report.totalCredit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
      <p role="status" className={`flex items-center gap-1.5 text-[12px]/[normal] ${tied ? "text-credit" : "text-debit"}`}>
        {tied ? <CircleCheck size={14} aria-hidden /> : <CircleAlert size={14} aria-hidden />}
        {tied ? "Debit and credit totals tie" : `Difference of ₹ ${formatIndian(diff)} between debit and credit`}
      </p>
    </>
  );
}

export const trialBalanceCsv = (report: TrialBalance): string[][] => [
  ["Account", "Group", "Debit (INR)", "Credit (INR)"],
  ...report.rows.map((r) => [r.name, accountGroup(r.group).label, r.debit, r.credit]),
  ["Total", "", report.totalDebit, report.totalCredit],
];
