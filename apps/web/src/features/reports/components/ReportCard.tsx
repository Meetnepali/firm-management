import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Fragment } from "react";
import { Card, Kbd } from "@/shared/ui";
import type { ReportDefinition } from "../catalog";

/**
 * Hub card. The title link is stretched over the whole card; sub-report links in the footer sit above it
 * and open the same report with `?view=<id>`.
 */
export function ReportCard({ report }: { report: ReportDefinition }) {
  const Icon = report.icon;
  const to = `/reports/${report.slug}`;
  return (
    <Card className="relative flex flex-col gap-3.5 p-5 transition-shadow focus-within:outline-primary hover:shadow-[0_1px_6px_rgba(16,24,40,0.08)]">
      <div className="flex w-full items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Icon size={20} aria-hidden />
        </span>
        {report.shortcut && <Kbd>{report.shortcut}</Kbd>}
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <h2 className="text-[16px]/[normal] font-semibold text-text">
          <Link to={to} className="outline-none after:absolute after:inset-0 after:rounded-[10px]">
            {report.title}
          </Link>
        </h2>
        <p className="min-h-[38px] text-[13px]/[19px] text-muted">{report.description}</p>
      </div>
      <div className="flex w-full items-center justify-between border-t border-border pt-3 text-[12px]/[normal] text-muted">
        <span>
          {report.footnote}
          {report.views.map((view, i) => (
            <Fragment key={view.id}>
              {i > 0 && " · "}
              <Link to={to} search={{ view: view.id }} className="relative z-10 rounded-sm hover:text-primary hover:underline focus-visible:text-primary focus-visible:underline focus-visible:outline-none">
                {view.label}
              </Link>
            </Fragment>
          ))}
        </span>
        <ArrowRight size={16} className="shrink-0 text-primary" aria-hidden />
      </div>
    </Card>
  );
}
