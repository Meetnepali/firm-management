import { useDashboard, useFirm } from "@/shared/api";
import { formatLongDate } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { BooksCard } from "./BooksCard";
import { GlobalSearch } from "./GlobalSearch";
import { KpiTiles } from "./KpiTiles";
import { LicenceCard } from "./LicenceCard";
import { NewEntryMenu } from "./NewEntryMenu";
import { QuickActions } from "./QuickActions";

export function DashboardPage() {
  const firm = useFirm();
  const data = useDashboard();
  const workingDate = useSession((s) => s.workingDate);

  // AppLayout sends a vanished firm back to /firms; this only covers the moment before that happens.
  if (!firm) return null;

  return (
    <div className="flex min-h-full flex-col gap-6 px-8 py-7">
      <header className="flex w-full shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">Dashboard</h1>
          <p className="truncate text-[14px]/[normal] text-muted">
            {firm.legalName} · GSTIN {firm.gstin} · <time dateTime={workingDate}>{formatLongDate(workingDate)}</time>
          </p>
        </div>
        <div className="flex min-w-0 items-center gap-2.5">
          <GlobalSearch />
          <NewEntryMenu />
        </div>
      </header>

      <KpiTiles kpis={data.kpis} />

      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 xl:flex-row">
        <BooksCard books={data.books} className="min-h-[260px] min-w-0 xl:flex-1" />
        <div className="flex shrink-0 flex-col gap-4 xl:w-[420px]">
          <QuickActions className="flex-1" />
          <LicenceCard licence={data.licence} />
        </div>
      </div>
    </div>
  );
}
