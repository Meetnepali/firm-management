import type { GstAmounts } from "@fm/domain";
import { formatIndian, isNegative, isZero } from "@fm/money";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useGstr1, useGstr3b, useHsnSummary } from "@/shared/api";
import { inputClass } from "@/shared/forms";
import { formatDate, monthOf } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { Card, cn } from "@/shared/ui";
import type { ReportView } from "../catalog";
import { DocLink, AccountLink } from "../components/Links";
import { Note, reportState } from "../components/ReportState";
import { ReportShell, type CsvOutput } from "../components/ReportShell";
import { headRow, num, rowLine, td, tdNum, th, thR, totalCell, totalRow } from "../components/table";

interface Shared {
  views: ReportView[];
  active: string;
  setView: (id: string) => void;
}

const money = (v: string): string => (isZero(v) ? "–" : formatIndian(v));
const BROUGHT_FORWARD = "Tax of earlier periods was brought forward as balances in the books; only the documents entered in the books are listed here.";

/** The month the GST reports are for: `?month=yyyy-mm` in the address, else the working date's month. */
function useMonth(): { month: string; from: string; to: string; label: string } {
  const workingDate = useSession((s) => s.workingDate);
  const search = useSearch({ strict: false }) as { month?: unknown };
  const month = typeof search.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month) ? search.month : workingDate.slice(0, 7);
  const m = monthOf(`${month}-01`);
  return { month, from: m.from, to: m.to, label: m.label };
}

function MonthPicker({ month }: { month: string }) {
  const navigate = useNavigate();
  return (
    <label className="flex items-center gap-2 text-[12px]/[normal] text-muted">
      Month
      <input
        type="month"
        aria-label="GST return month"
        className={cn(inputClass(), "px-2.5 py-[6px] text-[13px]/[normal]")}
        value={month}
        onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && void navigate({ search: ((prev: Record<string, unknown>) => ({ ...prev, month: e.target.value })) as never, replace: true })}
      />
    </label>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="border-b border-border px-4 py-3 text-[14px]/[normal] font-semibold text-text">{children}</h2>;
}

const amountCells = (a: GstAmounts) => (
  <>
    <td className={tdNum}>{money(a.taxableValue)}</td>
    <td className={tdNum}>{money(a.igst)}</td>
    <td className={tdNum}>{money(a.cgst)}</td>
    <td className={tdNum}>{money(a.sgst)}</td>
  </>
);
const amountTotals = (a: GstAmounts) => (
  <>
    <td className={`${totalCell} ${num}`}>{formatIndian(a.taxableValue)}</td>
    <td className={`${totalCell} ${num}`}>{formatIndian(a.igst)}</td>
    <td className={`${totalCell} ${num}`}>{formatIndian(a.cgst)}</td>
    <td className={`${totalCell} ${num}`}>{formatIndian(a.sgst)}</td>
  </>
);
const plain = (a: GstAmounts): string[] => [a.taxableValue, a.igst, a.cgst, a.sgst];

/** GST Reports: GSTR-1, GSTR-3B and HSN summary for one month. */
export function GstReports({ views, active, setView }: Shared) {
  const m = useMonth();
  const shell = { title: "GST Reports", views, activeView: active, onViewChange: setView, control: <MonthPicker month={m.month} />, periodLabel: m.label };
  if (active === "gstr-3b") return <Gstr3bView shell={shell} m={m} />;
  if (active === "hsn") return <HsnView shell={shell} m={m} />;
  return <Gstr1View shell={shell} m={m} />;
}

interface ViewProps {
  shell: { title: string; views: ReportView[]; activeView: string; onViewChange: (id: string) => void; control: React.ReactNode; periodLabel: string };
  m: { from: string; to: string };
}

function Gstr1View({ shell, m }: ViewProps) {
  const query = useGstr1({ from: m.from, to: m.to });
  const r = query.data;
  const state = reportState(query);
  const csv: CsvOutput | undefined = r && {
    rows: [
      ["B2B invoices"],
      ["Invoice no.", "Date", "Party", "GSTIN", "Place of supply", "Taxable value", "IGST", "CGST", "SGST", "Invoice value"],
      ...r.b2b.map((x) => [x.invoiceNo, formatDate(x.date), x.party, x.gstin, `${x.placeOfSupply}-${x.placeOfSupplyName}`, ...plain(x), x.invoiceValue]),
      ["Total B2B", "", "", "", "", ...plain(r.b2bTotals), ""],
      [],
      ["B2C summary (unregistered parties)"],
      ["Place of supply", "Rate %", "Invoices", "Taxable value", "IGST", "CGST", "SGST"],
      ...r.b2c.map((x) => [`${x.placeOfSupply}-${x.placeOfSupplyName}`, x.rate, String(x.invoices), ...plain(x)]),
      ["Total B2C", "", "", ...plain(r.b2cTotals)],
      [],
      ["Total outward supplies", "", "", "", "", ...plain(r.totals)],
    ],
  };
  return (
    <ReportShell {...shell} csv={csv}>
      {state ??
        (r && (
          <>
            <Card className="w-full overflow-hidden">
              <SectionTitle>B2B invoices (registered parties)</SectionTitle>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse" data-testid="gstr1-b2b">
                  <thead>
                    <tr className={headRow}>
                      <th scope="col" className={th}>Invoice no.</th>
                      <th scope="col" className={th}>Date</th>
                      <th scope="col" className={`${th} w-full`}>Party</th>
                      <th scope="col" className={th}>GSTIN</th>
                      <th scope="col" className={th}>Place of supply</th>
                      <th scope="col" className={thR}>Taxable value</th>
                      <th scope="col" className={thR}>IGST</th>
                      <th scope="col" className={thR}>CGST</th>
                      <th scope="col" className={thR}>SGST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.b2b.map((x) => (
                      <tr key={x.invoiceId} className={rowLine}>
                        <td className={td}>
                          <DocLink docType="sales" docId={x.invoiceId}>{x.invoiceNo}</DocLink>
                        </td>
                        <td className={td}>{formatDate(x.date)}</td>
                        <td className={td}>
                          <AccountLink accountId={x.partyId}>{x.party}</AccountLink>
                        </td>
                        <td className={`${td} tabular`}>{x.gstin}</td>
                        <td className={td}>{x.placeOfSupply} · {x.placeOfSupplyName}</td>
                        {amountCells(x)}
                      </tr>
                    ))}
                    {r.b2b.length === 0 && (
                      <tr className={rowLine}>
                        <td colSpan={10} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No sales invoices to registered parties in this month.</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className={totalRow}>
                      <td className={totalCell} colSpan={5}>{r.b2b.length} {r.b2b.length === 1 ? "invoice" : "invoices"} · Total B2B</td>
                      {amountTotals(r.b2bTotals)}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>

            <Card className="w-full overflow-hidden">
              <SectionTitle>B2C summary (unregistered parties)</SectionTitle>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse" data-testid="gstr1-b2c">
                  <thead>
                    <tr className={headRow}>
                      <th scope="col" className={`${th} w-full`}>Place of supply</th>
                      <th scope="col" className={thR}>Rate</th>
                      <th scope="col" className={thR}>Invoices</th>
                      <th scope="col" className={thR}>Taxable value</th>
                      <th scope="col" className={thR}>IGST</th>
                      <th scope="col" className={thR}>CGST</th>
                      <th scope="col" className={thR}>SGST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.b2c.map((x) => (
                      <tr key={`${x.placeOfSupply}-${x.rate}`} className={rowLine}>
                        <td className={td}>{x.placeOfSupply} · {x.placeOfSupplyName}</td>
                        <td className={tdNum}>{x.rate}%</td>
                        <td className={tdNum}>{x.invoices}</td>
                        {amountCells(x)}
                      </tr>
                    ))}
                    {r.b2c.length === 0 && (
                      <tr className={rowLine}>
                        <td colSpan={7} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No sales to unregistered parties in this month.</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className={totalRow}>
                      <td className={totalCell} colSpan={2}>Total B2C</td>
                      <td className={`${totalCell} ${num}`}>{r.b2c.reduce((n, x) => n + x.invoices, 0)}</td>
                      {amountTotals(r.b2cTotals)}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>

            <Card className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-bg px-4 py-3 text-[13px]/[normal] font-semibold text-text">
              <span>Total outward supplies</span>
              <span className="tabular">
                Taxable ₹ <span data-testid="gstr1-taxable">{formatIndian(r.totals.taxableValue)}</span> · IGST ₹ {formatIndian(r.totals.igst)} · CGST ₹ {formatIndian(r.totals.cgst)} · SGST ₹ {formatIndian(r.totals.sgst)} · Tax ₹{" "}
                <span data-testid="gstr1-tax">{formatIndian(r.totals.tax)}</span>
              </span>
            </Card>
            {!isZero(r.broughtForwardTax) && <Note testId="gst-note">{BROUGHT_FORWARD}</Note>}
          </>
        ))}
    </ReportShell>
  );
}

function Gstr3bView({ shell, m }: ViewProps) {
  const query = useGstr3b({ from: m.from, to: m.to });
  const r = query.data;
  const state = reportState(query);
  const csv: CsvOutput | undefined = r && {
    rows: [
      ["", "Invoices", "Taxable value", "IGST", "CGST", "SGST", "Total tax"],
      ["Outward supplies (sales)", String(r.outward.invoices), ...plain(r.outward), r.outward.tax],
      ["Input tax credit (purchases)", String(r.inputCredit.invoices), ...plain(r.inputCredit), r.inputCredit.tax],
      ["Net tax payable (output - input)", "", "", r.net.igst, r.net.cgst, r.net.sgst, r.net.tax],
    ],
  };
  return (
    <ReportShell {...shell} csv={csv}>
      {state ??
        (r && (
          <Card className="w-full overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" data-testid="gstr3b">
                <thead>
                  <tr className={headRow}>
                    <th scope="col" className={`${th} w-full`}>Section</th>
                    <th scope="col" className={thR}>Invoices</th>
                    <th scope="col" className={thR}>Taxable value</th>
                    <th scope="col" className={thR}>IGST</th>
                    <th scope="col" className={thR}>CGST</th>
                    <th scope="col" className={thR}>SGST</th>
                    <th scope="col" className={thR}>Total tax</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Outward taxable supplies (sales)", r.outward],
                      ["Input tax credit (purchases)", r.inputCredit],
                    ] as const
                  ).map(([label, s]) => (
                    <tr key={label} className={rowLine}>
                      <td className={td}>{label}</td>
                      <td className={tdNum}>{s.invoices}</td>
                      {amountCells(s)}
                      <td className={`${tdNum} font-medium`}>{money(s.tax)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={totalRow}>
                    <td className={totalCell} colSpan={3}>
                      Net tax payable (output − input)
                    </td>
                    <td className={`${totalCell} ${num}`}>{formatIndian(r.net.igst)}</td>
                    <td className={`${totalCell} ${num}`}>{formatIndian(r.net.cgst)}</td>
                    <td className={`${totalCell} ${num}`}>{formatIndian(r.net.sgst)}</td>
                    <td className={`${totalCell} ${num} ${isNegative(r.net.tax) ? "text-credit" : "text-debit"}`} data-testid="gstr3b-net">{formatIndian(r.net.tax)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        ))}
      {r && (!isZero(r.broughtForward.output) || !isZero(r.broughtForward.input)) && <Note testId="gst-note">{BROUGHT_FORWARD}</Note>}
      <Note>A negative figure is input credit in excess of output tax; it carries forward.</Note>
    </ReportShell>
  );
}

function HsnView({ shell, m }: ViewProps) {
  const query = useHsnSummary({ from: m.from, to: m.to });
  const r = query.data;
  const state = reportState(query);
  const csv: CsvOutput | undefined = r && {
    rows: [
      ["HSN", "Description", "Unit", "Quantity", "Rate %", "Taxable value", "IGST", "CGST", "SGST", "Total tax"],
      ...r.rows.map((x) => [x.hsn, x.description, x.unit, x.quantity, x.rate, ...plain(x), x.tax]),
      ["Total", "", "", "", "", ...plain(r.totals), r.totals.tax],
    ],
  };
  return (
    <ReportShell {...shell} csv={csv}>
      {state ??
        (r && (
          <Card className="w-full overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" data-testid="hsn">
                <thead>
                  <tr className={headRow}>
                    <th scope="col" className={th}>HSN</th>
                    <th scope="col" className={`${th} w-full`}>Description</th>
                    <th scope="col" className={th}>Unit</th>
                    <th scope="col" className={thR}>Quantity</th>
                    <th scope="col" className={thR}>Rate</th>
                    <th scope="col" className={thR}>Taxable value</th>
                    <th scope="col" className={thR}>IGST</th>
                    <th scope="col" className={thR}>CGST</th>
                    <th scope="col" className={thR}>SGST</th>
                    <th scope="col" className={thR}>Total tax</th>
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((x) => (
                    <tr key={`${x.hsn}|${x.unit}|${x.rate}`} className={rowLine}>
                      <td className={`${td} tabular`}>{x.hsn || "–"}</td>
                      <td className={td}>{x.description}</td>
                      <td className={td}>{x.unit}</td>
                      <td className={tdNum}>{x.unit ? formatIndian(x.quantity, 0) : ""}</td>
                      <td className={tdNum}>{x.rate}%</td>
                      {amountCells(x)}
                      <td className={`${tdNum} font-medium`}>{money(x.tax)}</td>
                    </tr>
                  ))}
                  {r.rows.length === 0 && (
                    <tr className={rowLine}>
                      <td colSpan={10} className="px-4 py-8 text-center text-[13px]/[normal] text-muted">No sales invoices in this month.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className={totalRow}>
                    <td className={totalCell} colSpan={5}>Total</td>
                    {amountTotals(r.totals)}
                    <td className={`${totalCell} ${num}`}>{formatIndian(r.totals.tax)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        ))}
      {r && !isZero(r.broughtForwardTax) && <Note testId="gst-note">{BROUGHT_FORWARD}</Note>}
    </ReportShell>
  );
}
