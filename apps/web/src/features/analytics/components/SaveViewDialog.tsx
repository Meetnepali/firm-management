import { useEffect, useRef, useState } from "react";
import { isApiError, useSavedViews, useSaveView } from "@/shared/api";
import { Field, TextInput } from "@/shared/forms";
import { Button, Dialog, DialogTitle } from "@/shared/ui";
import { DATA_TYPES, GROUP_BYS, REPORT_TYPES, labelOf } from "../report";
import { useAnalytics } from "../store";
import type { ViewDefinition } from "../store";

/** Name the current control values and keep them as a saved view. Enter saves, Escape cancels. */
export function SaveViewDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (name: string, replaced: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const { controls, materialFilter, lastViewId, applyView } = useAnalytics();
  const savedViews = useSavedViews<ViewDefinition>();
  const save = useSaveView();
  const [error, setError] = useState<string | null>(null);
  const suggested =
    savedViews.find((v) => v.id === lastViewId)?.name ?? [labelOf(REPORT_TYPES, controls.reportType), labelOf(DATA_TYPES, controls.dataType), `by ${labelOf(GROUP_BYS, controls.groupBy).toLowerCase()}`].join(" · ");
  const [name, setName] = useState(suggested);
  const trimmed = name.trim();
  const existing = savedViews.find((v) => v.name.toLowerCase() === trimmed.toLowerCase());

  // The suggested name is selected, so typing replaces it.
  useEffect(() => input.current?.select(), []);

  return (
    <Dialog onClose={onClose} width={420} className="rounded-[10px] shadow-xl outline outline-1 outline-border">
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!trimmed || save.isPending) return;
          const definition: ViewDefinition = { controls: { ...controls }, materialFilter };
          save.mutate(
            { name: trimmed, definition },
            {
              onSuccess: (view) => {
                applyView(view.id);
                onSaved(trimmed, Boolean(existing));
                onClose();
              },
              onError: (err) => setError(isApiError(err) ? (err.fields?.name ?? err.message) : "The view could not be saved."),
            },
          );
        }}
      >
        <div className="flex flex-col gap-1">
          <DialogTitle className="text-[16px]/[normal] font-semibold">Save view</DialogTitle>
          <p className="text-[12px]/[normal] text-muted">Keeps the data type, dates, entry type, report type, grouping, stock unit and percentage options.</p>
        </div>
        <Field label="View name" hint={<span aria-live="polite" className="block min-h-[16px]">{error ?? (!trimmed ? "Enter a name for the view." : existing ? `Replaces the saved view "${existing.name}".` : "")}</span>}>
          <TextInput ref={input} data-autofocus size="sm" value={name} onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }} maxLength={80} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" variant="primary" disabled={!trimmed || save.isPending}>
            Save view
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
