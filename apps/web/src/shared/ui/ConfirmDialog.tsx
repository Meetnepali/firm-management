import type { ReactNode } from "react";
import { Button } from "./Button";
import { Dialog, DialogDescription, DialogTitle } from "./Dialog";

interface ConfirmDialogProps {
  title: string;
  /** What will happen, in a sentence or two. */
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** The confirm button does something that cannot be undone (delete, cancel, discard). */
  danger?: boolean;
  onConfirm: () => void;
  /** Cancel button, Escape, ✕ or the backdrop. */
  onClose: () => void;
  /** `panel`: title bar, body and button bar (voucher screens) · `plain`: one padded block (invoice screens). */
  variant?: "panel" | "plain";
  dismissOnBackdrop?: boolean;
}

/** A question before something is lost. Focus starts on the cancel button, so Enter never confirms by accident. */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = "Cancel", danger, onConfirm, onClose, variant = "panel", dismissOnBackdrop }: ConfirmDialogProps) {
  const buttons = (
    <>
      <Button size="lg" data-autofocus onClick={onClose}>
        {cancelLabel}
      </Button>
      <Button size="lg" variant={danger ? "danger" : "primary"} onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </>
  );
  if (variant === "plain") {
    return (
      <Dialog onClose={onClose} width={400} className="rounded-xl shadow-[0px_16px_40px_#10182833]" dismissOnBackdrop={dismissOnBackdrop}>
        <div className="p-6">
          <DialogTitle className="text-[18px]/[normal] font-semibold">{title}</DialogTitle>
          <DialogDescription className="mt-1.5 text-[13px]/[normal] text-muted">{children}</DialogDescription>
          <div className="mt-5 flex justify-end gap-2.5">{buttons}</div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={title} onClose={onClose} footer={buttons} dismissOnBackdrop={dismissOnBackdrop}>
      {children}
    </Dialog>
  );
}
