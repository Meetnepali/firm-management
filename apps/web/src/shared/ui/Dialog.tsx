import { X } from "lucide-react";
import { createContext, use, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";
import { focusRing } from "./focus";

interface DialogContextValue {
  titleId: string;
  descriptionId: string;
  setDescribed: (described: boolean) => void;
  onClose: () => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const useDialog = (part: string): DialogContextValue => {
  const context = use(DialogContext);
  if (!context) throw new Error(`<${part}> must be inside a <Dialog>`);
  return context;
};

/** Things Tab can land on. */
const TABBABLE = "a[href], button, input, select, textarea, [tabindex]";

/** Radius, shadow and outline of a dialog when the caller does not bring its own. */
const DEFAULT_SURFACE = "rounded-[10px] shadow-[0px_8px_24px_#1018281F] outline outline-1 outline-border";

interface DialogProps {
  /** Asked to close: Escape, the close button, or a click on the backdrop. The owner unmounts the dialog. */
  onClose: () => void;
  children: ReactNode;
  /**
   * Gives the standard layout: title bar with a close button, padded body, and `footer` as a bar of buttons.
   * Leave it out to lay the content out yourself; the content must then contain a `<DialogTitle>`.
   */
  title?: string;
  footer?: ReactNode;
  /** Width in px; the dialog never gets wider than the window. */
  width?: number;
  /** Replaces the default surface look (radius, shadow, outline). */
  className?: string;
  /** A click outside the dialog closes it (default). Turn off for forms that are costly to lose. */
  dismissOnBackdrop?: boolean;
}

/**
 * Modal dialog. Built on the native `<dialog>` opened with `showModal()`, so the page behind is inert and
 * the dialog sits above everything. It is named by its title, Escape closes it (without reaching the page's
 * shortcuts), Tab cycles inside it, and focus goes back to whatever had it when the dialog opened.
 *
 * Focus on open goes to the element marked `data-autofocus`, otherwise to the first control.
 * (React's `autoFocus` cannot be used for this: it runs before the dialog is open.)
 */
export function Dialog({ onClose, children, title, footer, width = 440, className, dismissOnBackdrop = true }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [described, setDescribed] = useState(false);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.open) el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      el.close();
      // close() hands focus back to the opener; do it ourselves when the browser could not.
      if (opener?.isConnected && (document.activeElement === document.body || el.contains(document.activeElement))) opener.focus();
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(TABBABLE)).filter((el) => el.tabIndex >= 0 && !el.hasAttribute("disabled") && el.getClientRects().length > 0);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return e.preventDefault();
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === e.currentTarget)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={described ? descriptionId : undefined}
      style={{ width }}
      className={cn("m-auto max-w-[calc(100vw-32px)] bg-surface p-0 text-text backdrop:bg-[#10182866]", className ?? DEFAULT_SURFACE)}
      onCancel={(e) => {
        // Never let the browser close it on its own: the owner decides, through onClose.
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (dismissOnBackdrop && pressedBackdrop.current && e.target === e.currentTarget) onClose();
      }}
    >
      <DialogContext value={{ titleId, descriptionId, setDescribed, onClose }}>
        {title === undefined ? (
          children
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
              <DialogTitle className="text-[16px]/[normal] font-semibold">{title}</DialogTitle>
              <DialogClose />
            </div>
            <div className="px-5 py-4 text-[13px]/[1.5] text-text">{children}</div>
            {footer && <div className="flex justify-end gap-2.5 border-t border-border bg-bg px-5 py-3">{footer}</div>}
          </>
        )}
      </DialogContext>
    </dialog>
  );
}

/** The heading that names the dialog. Every dialog has exactly one. */
export function DialogTitle({ className, children }: { className?: string; children: ReactNode }) {
  const { titleId } = useDialog("DialogTitle");
  return (
    <h2 id={titleId} className={className}>
      {children}
    </h2>
  );
}

/** A line under the title that screen readers read out with it. */
export function DialogDescription({ className, children }: { className?: string; children: ReactNode }) {
  const { descriptionId, setDescribed } = useDialog("DialogDescription");
  useLayoutEffect(() => {
    setDescribed(true);
    return () => setDescribed(false);
  }, [setDescribed]);
  return (
    <p id={descriptionId} className={className}>
      {children}
    </p>
  );
}

/** The ✕ button in a dialog's corner. `strong` draws it in the text colour and a size larger, as in the e-way bill design. */
export function DialogClose({ strong }: { strong?: boolean }) {
  const { onClose } = useDialog("DialogClose");
  return (
    <button type="button" aria-label="Close dialog" className={cn("flex cursor-pointer rounded p-1 hover:bg-bg", focusRing, strong ? "text-text" : "text-muted hover:text-text")} onClick={onClose}>
      <X className={strong ? "size-[18px]" : "size-4"} aria-hidden />
    </button>
  );
}
