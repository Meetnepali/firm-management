import { Link } from "@tanstack/react-router";
import { ChartPie, Info } from "lucide-react";
import { useMemo } from "react";
import { useStockFacts } from "@/shared/api";
import { ANALYTICS, slugify } from "@/shared/nav/nav";
import { buttonClass, Card, EmptyState } from "@/shared/ui";
import { downloadCsv } from "./csv";
import { PrintStyles } from "./components/PrintStyles";
import { ReportFilters } from "./components/ReportFilters";
import { ReportTabs } from "./components/ReportTabs";
import { StockAnalyticsHeader } from "./components/StockAnalyticsHeader";
import { StockChart } from "./components/StockChart";
import { StockReportTable } from "./components/StockReportTable";
import { STOCK_ANALYTICS_PATH } from "./paths";
import { buildStockReport, reportCsvRows } from "./report";
import { useAnalytics } from "./store";

const STOCK_SLUG = "stock-analytics";

/** What each area without a design will show: one sentence on its not-yet page. */
const WILL_SHOW: Record<string, string> = {
  "account-analytics": "It will show balances, turnover and ageing of your accounts over time.",
  "sales-analytics": "It will show sales by customer, product and month, with trends and top performers.",
  "purchase-analytics": "It will show purchases by supplier, product and month, with price trends.",
  "production-analytics": "It will show batches, yield and consumption of materials per product.",
  "trading-analytics": "It will show trading margins by product, from purchase cost to sale rate.",
  "profit-and-loss-analytics": "It will chart income, expenses and profit over the year, month by month.",
  "balance-sheet-analytics": "It will chart assets, liabilities and capital as they move over the year.",
  "order-analytics": "It will show orders received and fulfilled, pending quantities and delivery delays.",
  "ratio-analytics": "It will show liquidity, turnover and profitability ratios drawn from your books.",
  "cash-flow-statement": "It will show cash received and paid by activity, with the opening and closing cash position.",
};

/** /analytics and /analytics/$slug. Only Stock Analytics (design 10) is designed; the other areas say so. */
export function AnalyticsPage({ slug }: { slug: string }) {
  if (slug === STOCK_SLUG) return <StockAnalytics />;
  return <NotInThisBuild slug={slug} />;
}

function StockAnalytics() {
  const facts = useStockFacts();
  const controls = useAnalytics((s) => s.controls);
  const tab = useAnalytics((s) => s.tab);
  const report = useMemo(() => buildStockReport(facts, controls), [facts, controls]);
  const exportCsv = () => downloadCsv(`stock-report-${controls.dataType}-${controls.toDate}.csv`, reportCsvRows(report, controls));

  return (
    <div data-analytics-print className="flex min-h-full flex-col gap-[18px] p-7">
      <PrintStyles />
      <StockAnalyticsHeader subtitle={report.subtitle} onExport={exportCsv} />
      <div className="contents print:hidden">
        <ReportFilters />
      </div>
      <Card data-print-flow className="flex min-h-[320px] flex-1 flex-col overflow-hidden">
        <div className="contents print:hidden">
          <ReportTabs active={tab} />
        </div>
        {report.note && (
          <p role="note" className="flex shrink-0 items-center gap-2 border-b border-border bg-primary-soft px-4 py-2 text-[12px]/[normal] text-text">
            <Info size={14} aria-hidden className="shrink-0 text-primary" />
            {report.note}
          </p>
        )}
        {tab === "chart" ? <StockChart report={report} controls={controls} /> : <StockReportTable report={report} controls={controls} />}
      </Card>
    </div>
  );
}

/** One page for every area that has no design yet: no made-up figures. */
function NotInThisBuild({ slug }: { slug: string }) {
  const name = ANALYTICS.find((label) => slugify(label) === slug);
  return (
    <div className="flex min-h-full flex-col gap-[18px] p-7">
      <header className="flex flex-col gap-1">
        <h1 className="text-[24px]/[normal] font-semibold text-text">{name ?? "Analytics"}</h1>
        <p className="text-[14px]/[normal] text-muted">{name ? "Analytics" : "There is no analytics view at this address"}</p>
      </header>
      <EmptyState
        icon={ChartPie}
        title={name ? `${name} is not part of this build yet` : "This analytics view does not exist"}
        action={
          <Link to={STOCK_ANALYTICS_PATH} className={buttonClass({ variant: "primary", size: "sm" })}>
            Back to Stock Analytics
          </Link>
        }
      >
        {name ? (WILL_SHOW[slug] ?? "It will show real figures from your books.") : "Pick an analytics area from the sidebar."}
      </EmptyState>
    </div>
  );
}
