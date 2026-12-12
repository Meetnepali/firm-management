import { ReportsHub } from "./ReportsHub";
import { ReportView } from "./ReportView";

/** /reports (hub, design 09) and /reports/$slug (one opened report). */
export function ReportsPage({ slug }: { slug?: string }) {
  return slug ? <ReportView key={slug} slug={slug} /> : <ReportsHub />;
}
