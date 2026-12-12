import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { FileQuestion } from "lucide-react";
import { useBalanceSheet, useProfitAndLoss, useTrialBalance } from "@/shared/api";
import { formatDate } from "@/shared/lib/dates";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { buttonClass, EmptyState } from "@/shared/ui";
import { reportBySlug, tabsOf, type ReportDefinition } from "./catalog";
import { reportState } from "./components/ReportState";
import { ReportShell } from "./components/ReportShell";
import { useAsOnDate, useReportPeriod } from "./periodStore";
import { DailyReports } from "./views/DailyReports";
import { GstReports } from "./views/GstReports";
import { LedgerReport } from "./views/LedgerReport";
import { OutstandingReport } from "./views/OutstandingReport";
import { StatementReport, statementCsv } from "./views/StatementReport";
import { TdsReport } from "./views/TdsReport";
import { TrialBalanceTable, trialBalanceCsv } from "./views/TrialBalanceTable";

/** The sub-report chosen via `?view=`, defaulting to the report's first view. Other search params (period, account …) are kept. */
function useActiveView(report: ReportDefinition) {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { view?: string };
  const tabs = tabsOf(report);
  const active = tabs.find((v) => v.id === search.view)?.id ?? tabs[0]?.id ?? "";
  return { tabs, active, setView: (id: string) => void navigate({ search: ((prev: Record<string, unknown>) => ({ ...prev, view: id })) as never, replace: true }) };
}

function ProfitAndLossView({ report }: { report: ReportDefinition }) {
  const period = useReportPeriod();
  const { tabs, active, setView } = useActiveView(report);
  const query = useProfitAndLoss({ from: period.from, to: period.to });
  const detailed = active !== "summary";
  const state = reportState(query);
  return (
    <ReportShell title={report.title} views={tabs} activeView={active} onViewChange={setView} csv={query.data && { rows: statementCsv(query.data, detailed) }}>
      {state ?? (query.data && <StatementReport statement={query.data} detailed={detailed} />)}
    </ReportShell>
  );
}

/** Balance Sheet (Detailed / Summary) with Trial balance as its third view; all as on one date. */
function BalanceSheetView({ report }: { report: ReportDefinition }) {
  const asOn = useAsOnDate();
  const { tabs, active, setView } = useActiveView(report);
  const trial = active === "trial-balance";
  const sheet = useBalanceSheet({ asOn });
  const tb = useTrialBalance({ asOn });
  const detailed = active !== "summary";
  const query = trial ? tb : sheet;
  const state = reportState(query);
  const csv = trial ? tb.data && { rows: trialBalanceCsv(tb.data) } : sheet.data && { rows: statementCsv(sheet.data, detailed) };
  return (
    <ReportShell title={trial ? "Trial Balance" : report.title} note={`As on ${formatDate(asOn)}`} views={tabs} activeView={active} onViewChange={setView} csv={csv}>
      {state ?? (trial ? tb.data && <TrialBalanceTable report={tb.data} /> : sheet.data && <StatementReport statement={sheet.data} detailed={detailed} />)}
    </ReportShell>
  );
}

function NotInBuildView({ report }: { report: ReportDefinition }) {
  return (
    <ReportShell title={report.title} outputs={false}>
      <EmptyState icon={report.icon} title={`${report.title} is not part of this build yet`}>
        {report.slug === "service-tax"
          ? "Service tax belongs to the periods before GST; this build keeps only the current books, so there is nothing to summarise."
          : "Orders and challans are not recorded in this build: only invoices and vouchers are. Once they are, this report will list pending and completed orders and challans."}
      </EmptyState>
    </ReportShell>
  );
}

function Tabbed({ report, children }: { report: ReportDefinition; children: (t: ReturnType<typeof useActiveView>) => React.JSX.Element }) {
  return children(useActiveView(report));
}

/** One opened report (/reports/$slug). */
export function ReportView({ slug }: { slug: string }) {
  const navigate = useNavigate();
  useHotkeys({ Escape: () => void navigate({ to: "/reports" }) });

  const report = reportBySlug(slug);
  if (!report) {
    return (
      <div className="flex min-h-full flex-col gap-5 px-8 py-7">
        <EmptyState
          icon={FileQuestion}
          title="Report not found"
          action={
            <Link to="/reports" className={buttonClass({ variant: "primary" })}>
              Back to Reports
            </Link>
          }
        >
          There is no report at <span className="font-medium text-text">/reports/{slug}</span>.
        </EmptyState>
      </div>
    );
  }

  switch (report.slug) {
    case "ledger-account":
      return <LedgerReport />;
    case "outstanding":
      return <OutstandingReport />;
    case "profit-and-loss":
      return <ProfitAndLossView report={report} />;
    case "balance-sheet":
      return <BalanceSheetView report={report} />;
    case "daily-reports":
      return <Tabbed report={report}>{(t) => <DailyReports views={t.tabs} active={t.active} setView={t.setView} />}</Tabbed>;
    case "gst-reports":
      return <Tabbed report={report}>{(t) => <GstReports views={t.tabs} active={t.active} setView={t.setView} />}</Tabbed>;
    case "tds-report":
      return <Tabbed report={report}>{(t) => <TdsReport views={t.tabs} active={t.active} setView={t.setView} />}</Tabbed>;
    default:
      return <NotInBuildView report={report} />;
  }
}
