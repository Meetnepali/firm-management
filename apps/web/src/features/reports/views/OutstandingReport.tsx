import { AGEING_BUCKETS, outstandingRowTotal } from "@fm/domain";
import { formatIndian, isZero } from "@fm/money";
import { useOutstanding } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { Card } from "@/shared/ui";
import { AccountLink } from "../components/Links";
import { Note, reportState } from "../components/ReportState";
import { ReportShell } from "../components/ReportShell";
import { useAsOnDate } from "../periodStore";

const th = "px-4 py-2.5 text-[12px]/[normal] font-medium whitespace-nowrap text-muted";
const td = "px-4 py-2.5 text-[13px]/[normal] whitespace-nowrap tabular";

/** Outstanding: party-wise receivables split into ageing buckets, with column totals. */
export function OutstandingReport() {
  const asOn = useAsOnDate();
  const query = useOutstanding({ asOn });
  const report = query.data;
  const state = reportState(query);

  const csv = report && {
    rows: [
      ["Party", ...AGEING_BUCKETS, "Total (INR)"],
      ...report.rows.map((r) => [r.party, ...r.buckets, outstandingRowTotal(r)]),
      ["Total receivable", ...report.bucketTotals, report.total],
    ],
  };

  return (
    <ReportShell title="Outstanding" note={`Receivables as on ${formatDate(asOn)}`} csv={csv}>
      {state ?? (
        report && (
          <Card className="w-full overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg text-left">
                    <th scope="col" className={`${th} w-full`}>Party</th>
                    {AGEING_BUCKETS.map((bucket) => (
                      <th key={bucket} scope="col" className={`${th} text-right`}>{bucket}</th>
                    ))}
                    <th scope="col" className={`${th} text-right`}>Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <tr key={row.id} className="border-b border-border">
                      <th scope="row" className="px-4 py-2.5 text-left text-[13px]/[normal] font-normal whitespace-nowrap text-text">
                        <AccountLink accountId={row.id}>{row.party}</AccountLink>
                      </th>
                      {row.buckets.map((amount, i) => (
                        <td key={AGEING_BUCKETS[i]} className={`${td} text-right ${isZero(amount) ? "text-muted" : i === 3 ? "text-debit" : "text-text"}`}>
                          {isZero(amount) ? "—" : formatIndian(amount)}
                        </td>
                      ))}
                      <td className={`${td} text-right font-medium text-text`}>{formatIndian(outstandingRowTotal(row))}</td>
                    </tr>
                  ))}
                  {report.rows.length === 0 && (
                    <tr className="border-b border-border">
                      <td colSpan={6} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">Nothing is receivable on this date.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-bg">
                    <th scope="row" className="px-4 py-2.5 text-left text-[13px]/[normal] font-semibold text-text">Total receivable</th>
                    {report.bucketTotals.map((total, i) => (
                      <td key={AGEING_BUCKETS[i]} className={`${td} text-right font-semibold text-text`}>{formatIndian(total)}</td>
                    ))}
                    <td className={`${td} text-right font-semibold text-debit`} data-testid="outstanding-total">{formatIndian(report.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        )
      )}
      <Note>Ageing is counted from each bill's date to the as-on date; receipts are set off against the oldest bills first.</Note>
    </ReportShell>
  );
}
