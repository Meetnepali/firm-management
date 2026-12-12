import { CircleCheck, Info, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "./cn";

export type NoticeTone = "info" | "success";

export interface NoticeMessage {
  /** Changes with every message, so the same text shown twice is still a new notice. */
  id: number;
  text: string;
  tone: NoticeTone;
}

/**
 * A short status message that clears itself ("Export is not available in this preview", "C / 63 cancelled").
 * Returns the current notice, a function to show one, and a function to dismiss it early.
 */
export function useNotice(ms = 4000): [NoticeMessage | null, (text: string, options?: { tone?: NoticeTone; ms?: number }) => void, () => void] {
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const count = useRef(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setNotice(null);
  }, []);
  const show = useCallback(
    (text: string, options?: { tone?: NoticeTone; ms?: number }) => {
      window.clearTimeout(timer.current);
      setNotice({ id: ++count.current, text, tone: options?.tone ?? "info" });
      timer.current = window.setTimeout(() => setNotice(null), options?.ms ?? ms);
    },
    [ms],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [notice, show, dismiss];
}

/** The one wording for things that need a real server (print, export, e-mail, import …). */
export const notAvailable = (what: string): string => `${what} is not available in this preview`;

interface NoticeProps {
  notice: NoticeMessage | null;
  /**
   * `toast`: dark pill at the bottom of the window · `banner`: pill at the top of the nearest positioned ancestor,
   * green for a success · `inline`: muted text where it is placed (next to the buttons that raised it).
   */
  variant?: "toast" | "banner" | "inline";
  /** Banner only: shows a dismiss button. */
  onDismiss?: () => void;
}

/** Presents the notice from `useNotice` as a polite live region, so screen readers announce it. */
export function Notice({ notice, variant = "toast", onDismiss }: NoticeProps) {
  if (variant === "inline") {
    return (
      <span role="status" aria-live="polite" className={cn("text-[12px]/[normal] text-muted", !notice && "sr-only")}>
        {notice?.text}
      </span>
    );
  }
  if (variant === "banner") {
    if (!notice) return null;
    const success = notice.tone === "success";
    return (
      <div
        key={notice.id}
        role="status"
        className={cn(
          "absolute top-3 left-1/2 z-20 flex max-w-[calc(100%-64px)] -translate-x-1/2 items-center gap-2 rounded-lg px-3.5 py-2.5 text-[13px]/[normal] font-medium shadow-lg outline outline-1 -outline-offset-1",
          success ? "bg-credit-soft text-credit outline-credit/30" : "bg-surface text-text outline-border",
        )}
      >
        {success ? <CircleCheck aria-hidden className="size-4 shrink-0" /> : <Info aria-hidden className="size-4 shrink-0 text-primary" />}
        <span>{notice.text}</span>
        {onDismiss && (
          <button type="button" aria-label="Dismiss" className="ml-1 cursor-pointer rounded p-0.5 opacity-70 hover:opacity-100" onClick={onDismiss}>
            <X aria-hidden className="size-[14px]" />
          </button>
        )}
      </div>
    );
  }
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center">
      {notice && (
        <div className="flex items-center gap-2 rounded-lg bg-text px-3.5 py-2.5 text-[13px]/[normal] font-medium text-white shadow-[0px_8px_24px_#1018281F]">
          <Info className="size-[15px]" aria-hidden />
          {notice.text}
        </div>
      )}
    </div>
  );
}
