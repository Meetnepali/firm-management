import { BadgeCheck, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { api, isApiError, useFirmId, useLicence, useResetDemoData } from "@/shared/api";
import { formatDate, formatDateTime } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { Button, Card, ConfirmDialog, Notice, useNotice } from "@/shared/ui";
import { DetailShell } from "../components/DetailShell";
import type { SetupItem } from "../data";

/** The working date of the sample books. */
const DEMO_WORKING_DATE = "2026-11-16";

/** Registration: the software licence, as on the dashboard's "Software registration" panel, and the demo reset. */
export function Registration({ item }: { item: SetupItem }) {
  const licence = useLicence();
  const navigate = useNavigate();
  const firmId = useFirmId();
  const workingDate = useSession((s) => s.workingDate);
  const setWorkingDate = useSession((s) => s.setWorkingDate);
  const clearFirm = useSession((s) => s.clearFirm);
  const reset = useResetDemoData();
  const [asking, setAsking] = useState(false);
  const [doneAt, setDoneAt] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [notice, showNotice] = useNotice(6000);

  const active = workingDate <= licence.validTill;
  const rows: Array<[string, string]> = [
    ["Licence no.", licence.licenceNo],
    ["Activated", formatDate(licence.activatedOn)],
    ["Subscription valid till", formatDate(licence.validTill)],
  ];

  const confirm = async () => {
    setAsking(false);
    setFailed(null);
    try {
      await reset.mutateAsync();
      setWorkingDate(DEMO_WORKING_DATE);
      setDoneAt(new Date().toISOString());
      showNotice("Demo data was reset to the sample books", { tone: "success" });
      // A firm created while demoing is gone now: go to firm selection.
      const firms = await api.firms.list();
      if (!firms.some((f) => f.id === firmId)) {
        clearFirm();
        void navigate({ to: "/firms", replace: true });
      }
    } catch (e) {
      setFailed(isApiError(e) ? e.message : "The demo data could not be reset. Try again.");
    }
  };

  return (
    <DetailShell title={item.title} description="Software licence and subscription">
      <Card className="flex w-full max-w-[560px] flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px]/[normal] font-semibold text-text">Software registration</h2>
          <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px]/[normal] font-medium ${active ? "bg-credit-soft text-credit" : "bg-debit-soft text-debit"}`}>
            <BadgeCheck size={13} aria-hidden />
            {active ? "Active" : "Expired"}
          </span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[13px]/[normal]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-medium text-text tabular">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-border pt-3 text-[12px]/[normal] text-muted">Renewing or changing the licence is not available in this preview.</p>
      </Card>

      <Card as="section" aria-labelledby="reset-demo" className="flex w-full max-w-[560px] flex-col gap-3 p-5">
        <h2 id="reset-demo" className="text-[15px]/[normal] font-semibold text-text">Demo data</h2>
        <p className="text-[13px]/[19px] text-muted">
          This build keeps everything you enter in this browser. Reset demo data throws it away (new accounts, products, vouchers, invoices and firms) and brings back the sample books, exactly as they were at the start of a demo.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="danger" icon={<RotateCcw size={14} aria-hidden />} disabled={reset.isPending} onClick={() => setAsking(true)}>
            {reset.isPending ? "Resetting…" : "Reset demo data"}
          </Button>
          {doneAt && !failed && (
            <p role="status" className="text-[12px]/[normal] font-medium text-credit">
              Done: the sample books were restored on {formatDateTime(doneAt)}.
            </p>
          )}
          {failed && (
            <p role="alert" className="text-[12px]/[normal] text-debit">
              {failed}
            </p>
          )}
        </div>
      </Card>
      <Notice notice={notice} />
      {asking && (
        <ConfirmDialog title="Reset demo data?" danger confirmLabel="Reset demo data" onConfirm={() => void confirm()} onClose={() => setAsking(false)}>
          Everything entered in this browser is deleted and the sample books come back. The working date returns to {formatDate(DEMO_WORKING_DATE)}. This cannot be undone.
        </ConfirmDialog>
      )}
    </DetailShell>
  );
}
