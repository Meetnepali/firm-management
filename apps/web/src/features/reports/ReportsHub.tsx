import { HUB_REPORTS } from "./catalog";
import { PeriodControl } from "./components/PeriodControl";
import { ReportCard } from "./components/ReportCard";
import { useReportPeriod } from "./periodStore";

/** 09 · Reports: period chips and one card per report. */
export function ReportsHub() {
  const period = useReportPeriod();
  return (
    <div className="flex min-h-full flex-col gap-6 px-8 py-7">
      <header className="flex w-full flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">Reports</h1>
          <p className="text-[14px]/[normal] text-muted">
            {HUB_REPORTS.length} reports · {period.label}
          </p>
        </div>
        <PeriodControl />
      </header>
      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-4 gap-y-6">
        {HUB_REPORTS.map((report) => (
          <ReportCard key={report.slug} report={report} />
        ))}
      </div>
    </div>
  );
}
