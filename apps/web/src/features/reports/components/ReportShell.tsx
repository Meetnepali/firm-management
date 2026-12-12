import { Download, Printer } from "lucide-react";
import type { ReactNode } from "react";
import { useFirm } from "@/shared/api";
import { BackLink, Button, cn, focusRing } from "@/shared/ui";
import type { ReportView } from "../catalog";
import { downloadCsv, fileSlug } from "../csv";
import { useReportPeriod } from "../periodStore";
import { PeriodControl } from "./PeriodControl";
import "../print.css";

export interface CsvOutput {
  /** Rows of cells: the table as shown (header row first, totals last). */
  rows: string[][];
}

interface ReportShellProps {
  title: string;
  /** Extra subtitle text placed before the period, e.g. "As on 16/11/2026". */
  note?: string;
  views?: ReportView[];
  activeView?: string;
  onViewChange?: (id: string) => void;
  /** Hide Print / Export when there is nothing to output. */
  outputs?: boolean;
  /** What Export writes; undefined while the figures are not there yet (Export is disabled). */
  csv?: CsvOutput;
  /** Replaces the period chips (GST reports use a month picker). */
  control?: ReactNode;
  /** Replaces the period text of the subtitle. */
  periodLabel?: string;
  children: ReactNode;
}

/** The one layout every opened report uses: back link, title + period, period control, then the report card. */
export function ReportShell({ title, note, views = [], activeView, onViewChange, outputs = true, csv, control, periodLabel, children }: ReportShellProps) {
  const period = useReportPeriod();
  const firm = useFirm();
  const label = periodLabel ?? period.label;
  const viewLabel = views.find((v) => v.id === activeView)?.label;

  const exportCsv = () => {
    if (!csv) return;
    const head = [[title + (viewLabel && views.length > 1 ? ` - ${viewLabel}` : "")], [firm?.name ?? ""], [(note ? `${note} · ` : "") + label], []];
    downloadCsv(`${fileSlug(title)}${viewLabel ? `-${fileSlug(viewLabel)}` : ""}.csv`, [...head, ...csv.rows]);
  };

  return (
    <div className="flex min-h-full flex-col gap-5 px-8 py-7" data-report>
      <div data-no-print>
        <BackLink to="/reports">Reports</BackLink>
      </div>

      <header className="flex w-full flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">{title}</h1>
          <p className="hidden text-[14px]/[normal] text-text print:block" data-testid="report-firm">
            {firm?.name}
          </p>
          <p className="text-[14px]/[normal] text-muted" data-testid="report-period">
            {note ? `${note} · ` : ""}
            {label}
          </p>
        </div>
        <div data-no-print>{control ?? <PeriodControl />}</div>
      </header>

      {(views.length > 0 || outputs) && (
        <div className="flex w-full flex-wrap items-center justify-between gap-3" data-no-print>
          {views.length > 0 && (
            <div role="tablist" aria-label={`${title} views`} className="flex gap-1 rounded-lg bg-surface p-1 outline outline-1 -outline-offset-1 outline-border">
              {views.map((view) => {
                const selected = view.id === activeView;
                return (
                  <button
                    key={view.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onViewChange?.(view.id)}
                    className={cn(
                      "cursor-pointer rounded-md px-3 py-[5px] text-[13px]/[normal] font-medium",
                      focusRing,
                      selected ? "bg-primary-soft text-primary" : "text-muted hover:text-text",
                    )}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>
          )}
          {outputs && (
            <div className="ml-auto flex items-center gap-2.5">
              <Button icon={<Printer size={14} aria-hidden />} onClick={() => window.print()}>
                Print
              </Button>
              <Button icon={<Download size={14} aria-hidden />} onClick={exportCsv} disabled={!csv}>
                Export
              </Button>
            </div>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
