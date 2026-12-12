import { inputClass } from "@/shared/forms";
import { formatLongDate, fyOf, isIsoDate, todayIso } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { Button, Card, cn } from "@/shared/ui";
import { DetailShell } from "../components/DetailShell";
import type { SetupItem } from "../data";

/** Change Current Date: the working date used for new entries and shown in the dashboard header. */
export function ChangeCurrentDate({ item }: { item: SetupItem }) {
  const workingDate = useSession((s) => s.workingDate);
  const setWorkingDate = useSession((s) => s.setWorkingDate);
  const today = todayIso();

  return (
    <DetailShell title={item.title} description={item.description}>
      <Card className="flex w-full max-w-[560px] flex-col gap-5 p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="working-date" className="text-[13px]/[normal] font-medium text-text">
            Working date
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              id="working-date"
              type="date"
              value={workingDate}
              onChange={(e) => isIsoDate(e.target.value) && setWorkingDate(e.target.value)}
              className={cn(inputClass(), "px-3 py-2 text-[14px]/[normal]")}
            />
            <Button onClick={() => setWorkingDate(today)} disabled={workingDate === today}>
              Use today's date
            </Button>
          </div>
          <p className="text-[12px]/[normal] text-muted">Changes apply immediately. New entries and reports use this date.</p>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-border pt-4 text-[13px]/[normal]">
          <dt className="text-muted">Current working date</dt>
          <dd className="text-right font-medium text-text" data-testid="working-date-long">{formatLongDate(workingDate)}</dd>
          <dt className="text-muted">Financial year</dt>
          <dd className="text-right font-medium text-text">{fyOf(workingDate).label}</dd>
        </dl>
      </Card>
    </DetailShell>
  );
}
