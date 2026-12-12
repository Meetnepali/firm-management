import type { FormEvent, ReactNode } from "react";
import { Button, Dialog } from "@/shared/ui";

interface FormDialogProps {
  title: string;
  /** Message for a failure that belongs to no single field. */
  error?: string;
  saving: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Dialog around a master form: scrolling body, Cancel / Save footer. Escape and Cancel close it; a click outside does not (the form is costly to lose). */
export function FormDialog({ title, error, saving, submitLabel, onSubmit, onClose, children }: FormDialogProps) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!saving) onSubmit();
  };
  return (
    <Dialog
      title={title}
      width={640}
      onClose={onClose}
      dismissOnBackdrop={false}
      footer={
        <>
          <Button size="lg" onClick={onClose}>
            Cancel
          </Button>
          <Button size="lg" variant="primary" type="submit" form="master-form" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </Button>
        </>
      }
    >
      <form id="master-form" onSubmit={submit} noValidate className="-mx-1 flex max-h-[calc(100vh-260px)] flex-col gap-4 overflow-y-auto px-1 py-1">
        {error && (
          <p role="alert" className="rounded-lg bg-debit-soft px-3 py-2 text-[13px]/[normal] text-debit">
            {error}
          </p>
        )}
        {children}
      </form>
    </Dialog>
  );
}
