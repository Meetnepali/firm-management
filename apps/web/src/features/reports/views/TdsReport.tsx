import { formatIndian, isZero } from "@fm/money";
import { useTdsReport } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { Card } from "@/shared/ui";
import type { ReportView } from "../catalog";
import { AccountLink, DocLink } from "../components/Links";
import { Note, reportState } from "../components/ReportState";
import { ReportShell, type CsvOutput } from "../components/ReportShell";
import { headRow, num, rowLine, td, tdNum, th, thR, totalCell, totalRow } from "../components/table";
import { useReportPeriod } from "../periodStore";

interface Props {
  views: ReportView[];
  active: string;
  setView: (id: string) => void;
}

const NO_SECTION = "Section not recorded";

/** TDS Report: Section-wise (one honest heading), Party-wise and Voucher-wise, from the TDS on payment vouchers. */
export function TdsReport({ views, active, setView }: Props) {
  const period = useReportPeriod();
  const query = useTdsReport({ from: period.from, to: period.to });
  const r = query.data;
  const state = reportState(query);

  let csv: CsvOutput | undefined;
  if (r) {
    if (active === "voucher-wise")
      csv = { rows: [["Date", "Voucher no.", "Party", "PAN", "Narration", "Amount", "TDS", "Paid"], ...r.vouchers.map((v) => [formatDate(v.date), v.voucherNo, v.party, v.pan, v.narration, v.amount, v.tds, v.net]), ["Total", "", "", "", "", r.totalAmount, r.totalTds, ""]] };
    else if (active === "party-wise")
      csv = { rows: [["Party", "PAN", "Vouchers", "Amount", "TDS"], ...r.parties.map((p) => [p.party, p.pan, String(p.vouchers), p.amount, p.tds]), ["Total", "", String(r.vouchers.length), r.totalAmount, r.totalTds]] };
    else csv = { rows: [["Section", "Parties", "Vouchers", "Amount", "TDS"], [NO_SECTION, String(r.parties.length), String(r.vouchers.length), r.totalAmount, r.totalTds]] };
  }

  return (
    <ReportShell title="TDS Report" views={views} activeView={active} onViewChange={setView} csv={csv}>
      {state ??
        (r && (
          <Card className="w-full overflow-hidden">
            <div className="overflow-x-auto">
              {active === "voucher-wise" ? (
                <table className="w-full border-collapse" data-testid="tds-vouchers">
                  <thead>
                    <tr className={headRow}>
                      <th scope="col" className={th}>Date</th>
                      <th scope="col" className={th}>Voucher no.</th>
                      <th scope="col" className={`${th} w-full`}>Party</th>
                      <th scope="col" className={th}>PAN</th>
                      <th scope="col" className={thR}>Amount</th>
                      <th scope="col" className={thR}>TDS</th>
                      <th scope="col" className={thR}>Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.vouchers.map((v) => (
                      <tr key={v.id} className={rowLine}>
                        <td className={td}>{formatDate(v.date)}</td>
                        <td className={td}>
                          <DocLink docType={v.book} docId={v.voucherId}>{v.voucherNo}</DocLink>
                        </td>
                        <td className={td}>
                          <AccountLink accountId={v.partyId}>{v.party}</AccountLink>
                          {v.narration && <span className="ml-2 text-muted">{v.narration}</span>}
                        </td>
                        <td className={`${td} tabular`}>{v.pan}</td>
                        <td className={tdNum}>{formatIndian(v.amount)}</td>
                        <td className={tdNum}>{formatIndian(v.tds)}</td>
                        <td className={tdNum}>{formatIndian(v.net)}</td>
                      </tr>
                    ))}
                    {r.vouchers.length === 0 && <Empty cols={7} />}
                  </tbody>
                  <tfoot>
                    <tr className={totalRow}>
                      <td className={totalCell} colSpan={4}>{r.vouchers.length} {r.vouchers.length === 1 ? "voucher" : "vouchers"} · Total</td>
                      <td className={`${totalCell} ${num}`}>{formatIndian(r.totalAmount)}</td>
                      <td className={`${totalCell} ${num}`} data-testid="tds-total">{formatIndian(r.totalTds)}</td>
                      <td className={td} />
                    </tr>
                  </tfoot>
                </table>
              ) : active === "party-wise" ? (
                <table className="w-full border-collapse" data-testid="tds-parties">
                  <thead>
                    <tr className={headRow}>
                      <th scope="col" className={`${th} w-full`}>Party</th>
                      <th scope="col" className={th}>PAN</th>
                      <th scope="col" className={thR}>Vouchers</th>
                      <th scope="col" className={thR}>Amount</th>
                      <th scope="col" className={thR}>TDS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.parties.map((p) => (
                      <tr key={p.partyId} className={rowLine}>
                        <td className={td}>
                          <AccountLink accountId={p.partyId}>{p.party}</AccountLink>
                        </td>
                        <td className={`${td} tabular`}>{p.pan}</td>
                        <td className={tdNum}>{p.vouchers}</td>
                        <td className={tdNum}>{formatIndian(p.amount)}</td>
                        <td className={tdNum}>{formatIndian(p.tds)}</td>
                      </tr>
                    ))}
                    {r.parties.length === 0 && <Empty cols={5} />}
                  </tbody>
                  <tfoot>
                    <tr className={totalRow}>
                      <td className={totalCell} colSpan={2}>{r.parties.length} {r.parties.length === 1 ? "party" : "parties"} · Total</td>
                      <td className={`${totalCell} ${num}`}>{r.vouchers.length}</td>
                      <td className={`${totalCell} ${num}`}>{formatIndian(r.totalAmount)}</td>
                      <td className={`${totalCell} ${num}`} data-testid="tds-total">{formatIndian(r.totalTds)}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <table className="w-full border-collapse" data-testid="tds-sections">
                  <thead>
                    <tr className={headRow}>
                      <th scope="col" className={`${th} w-full`}>Section</th>
                      <th scope="col" className={thR}>Parties</th>
                      <th scope="col" className={thR}>Vouchers</th>
                      <th scope="col" className={thR}>Amount</th>
                      <th scope="col" className={thR}>TDS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.vouchers.length > 0 ? (
                      <tr className={rowLine}>
                        <td className={td}>{NO_SECTION}</td>
                        <td className={tdNum}>{r.parties.length}</td>
                        <td className={tdNum}>{r.vouchers.length}</td>
                        <td className={tdNum}>{formatIndian(r.totalAmount)}</td>
                        <td className={tdNum}>{formatIndian(r.totalTds)}</td>
                      </tr>
                    ) : (
                      <Empty cols={5} />
                    )}
                  </tbody>
                  <tfoot>
                    <tr className={totalRow}>
                      <td className={totalCell} colSpan={3}>Total</td>
                      <td className={`${totalCell} ${num}`}>{formatIndian(r.totalAmount)}</td>
                      <td className={`${totalCell} ${num}`} data-testid="tds-total">{formatIndian(r.totalTds)}</td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </Card>
        ))}
      {active === "section-wise" && <Note testId="tds-note">Vouchers record the TDS amount but not the section (194C, 194J …), so TDS cannot be split by section; everything is shown under one heading. See Party-wise and Voucher-wise.</Note>}
      {r && !isZero(r.broughtForward) && (
        <Note>TDS payable also holds ₹ {formatIndian(r.broughtForward)} brought forward as a balance (no vouchers behind it); only vouchers entered in the books are listed.</Note>
      )}
      {r && !isZero(r.receivableTds) && <Note>TDS deducted by customers on receipts in this period (₹ {formatIndian(r.receivableTds)}) is not part of this report.</Note>}
    </ReportShell>
  );
}

function Empty({ cols }: { cols: number }) {
  return (
    <tr className={rowLine}>
      <td colSpan={cols} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No TDS was deducted on payments in the selected period.</td>
    </tr>
  );
}
