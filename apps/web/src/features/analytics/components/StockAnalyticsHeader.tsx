import { Bookmark, Download, Printer, Trash2 } from "lucide-react";
import { useState } from "react";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { isApiError, useDeleteView, useSavedViews } from "@/shared/api";
import { Button, Notice, useNotice } from "@/shared/ui";
import { useAnalytics, type ViewDefinition } from "../store";
import { SaveViewDialog } from "./SaveViewDialog";

/** Title + Delete / Print / Save view (F2), shared by the stock report (10) and material analysis (10b). */
/** `onExport` downloads the table that is showing as CSV; Print prints the page (see PrintStyles). */
export function StockAnalyticsHeader({ subtitle, onExport }: { subtitle: string; onExport: () => void }) {
  const savedViews = useSavedViews<ViewDefinition>();
  const activeViewId = useAnalytics((s) => s.activeViewId);
  const forgetView = useAnalytics((s) => s.forgetView);
  const deleteView = useDeleteView();
  const [notice, notify] = useNotice();
  const [saving, setSaving] = useState(false);
  const active = savedViews.find((v) => v.id === activeViewId);

  useHotkeys({ F2: () => setSaving(true) });

  return (
    <header className="flex w-full shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-[240px] flex-1 flex-col gap-1">
        <h1 className="text-[24px]/[normal] font-semibold text-text">Stock Analytics</h1>
        <p className="text-[14px]/[normal] text-muted">{subtitle}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 print:hidden">
        <Notice variant="inline" notice={notice} />
        <Button
          size="sm"
          variant="danger"
          icon={<Trash2 size={15} />}
          title={active ? `Delete the saved view "${active.name}"` : "Choose a saved view to delete"}
          onClick={() => {
            if (!active) return notify("Choose a saved view first: Delete removes the selected saved view.");
            deleteView.mutate(active.id, {
              onSuccess: () => {
                forgetView(active.id);
                notify(`Deleted saved view "${active.name}".`);
              },
              onError: (e) => notify(isApiError(e) ? e.message : "The view could not be deleted."),
            });
          }}
        >
          Delete
        </Button>
        <Button size="sm" icon={<Download size={15} />} onClick={onExport}>
          Export
        </Button>
        <Button size="sm" icon={<Printer size={15} />} onClick={() => window.print()}>
          Print
        </Button>
        <Button size="sm" variant="primary" icon={<Bookmark size={15} />} aria-keyshortcuts="F2" onClick={() => setSaving(true)}>
          Save view F2
        </Button>
      </div>
      {saving && <SaveViewDialog onClose={() => setSaving(false)} onSaved={(name, replaced) => notify(`${replaced ? "Updated" : "Saved"} view "${name}".`)} />}
    </header>
  );
}
