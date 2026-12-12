import { isNegative, isZero, type Money } from "@fm/money";
import { Search } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { cn, notAvailable } from "@/shared/ui";
import type { Account } from "@fm/domain";
import { useAccounts } from "@/shared/api";
import { formatBalance } from "@/shared/lib/format";

export interface AccountPickerProps {
  value: string | null;
  onChange: (accountId: string | null, account: Account | undefined) => void;
  placeholder?: string;
  /** Restrict the list, e.g. only parties. */
  filter?: (account: Account) => boolean;
  autoFocus?: boolean;
  className?: string;
  /** Called after the user picks an account (Enter, Tab or click), e.g. to move to the next cell. */
  onPicked?: (account: Account) => void;
  /** Keys the picker did not use itself (popup closed, or keys like ArrowLeft) are passed on. */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** Live closing balance for an account; defaults to `account.balance`. */
  balanceOf?: (account: Account) => Money;
  /** Class for the text input itself (defaults to a borderless 13px field). */
  inputClassName?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  disabled?: boolean;
}

const POPUP_WIDTH = 860;
const POPUP_MAX_HEIGHT = 380;
const MARGIN = 8;

const byName = (a: Account, b: Account): number => {
  const x = a.name.toLowerCase();
  const y = b.name.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
};

/**
 * Account search box with the popup table from the design (Name, GSTIN, City, State, PAN, Closing balance).
 * Keyboard: type to search, Up/Down to move, Enter (or Tab after typing) to pick, Escape to close.
 * The popup is rendered in a portal with fixed positioning, so a scrolling table or grid never clips it.
 */
export function AccountPicker({
  value,
  onChange,
  placeholder = "Search account…",
  filter,
  autoFocus,
  className,
  onPicked,
  onKeyDown,
  balanceOf,
  inputClassName,
  disabled,
  ...aria
}: AccountPickerProps) {
  const accounts = useAccounts();
  const selected = useMemo(() => accounts.find((a) => a.id === value), [accounts, value]);
  /** `null` = the user has not typed since the popup opened (show everything, keep the selected name). */
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const placed = style !== null;

  const results = useMemo(() => {
    const q = (query ?? "").trim().toLowerCase();
    return accounts
      .filter((a) => !filter || filter(a))
      .filter((a) => !q || [a.name, a.gstin, a.city, a.state, a.pan].some((f) => f?.toLowerCase().includes(q)))
      .sort(byName);
  }, [accounts, query, filter]);

  const openPopup = () => {
    if (open || disabled) return;
    setQuery(null);
    setNotice(false);
    setActive(Math.max(0, results.findIndex((a) => a.id === value)));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery(null);
    setStyle(null);
  };

  const pick = (a: Account) => {
    onChange(a.id, a);
    close();
    onPicked?.(a);
  };

  const place = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPUP_WIDTH, vw - 2 * MARGIN);
    const left = Math.max(MARGIN, Math.min(r.left - 14, vw - width - MARGIN));
    const below = vh - r.bottom - 2 * MARGIN;
    const above = r.top - 2 * MARGIN;
    const up = below < 220 && above > below;
    const maxHeight = Math.max(120, Math.min(POPUP_MAX_HEIGHT, up ? above : below));
    setStyle(up ? { left, width, maxHeight, bottom: vh - r.top + MARGIN } : { left, width, maxHeight, top: r.bottom + MARGIN });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active, results, placed]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "F3" && open) {
      // Inline account creation needs the masters API; say so instead of jumping to another screen.
      e.preventDefault();
      setNotice(true);
      return;
    }
    if (e.key === "ArrowDown" && !e.altKey && open) {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowDown" && e.altKey && !open) {
      e.preventDefault();
      openPopup();
    } else if (e.key === "ArrowUp" && open) {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open && results[active] && !(query === null && !selected)) {
      e.preventDefault();
      pick(results[active]);
    } else if (e.key === "Tab" && open && query && results[active]) {
      // Typed something and tabbed away: take the highlighted match, let Tab move on.
      onChange(results[active].id, results[active]);
      close();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else {
      onKeyDown?.(e);
    }
  };

  const activeId = open && results[active] ? `${listId}-${results[active].id}` : undefined;

  return (
    <div className={cn("relative min-w-0", className)}>
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-label={aria["aria-label"] ?? "Account"}
        aria-invalid={aria["aria-invalid"]}
        autoComplete="off"
        spellCheck={false}
        className={inputClassName ?? "block w-full bg-transparent text-[13px]/[normal] text-text outline-none placeholder:text-muted"}
        placeholder={placeholder}
        value={query ?? selected?.name ?? ""}
        onFocus={(e) => {
          openPopup();
          e.currentTarget.select();
        }}
        onMouseDown={openPopup}
        onBlur={() => {
          // Emptying the field clears the account.
          if (open && query !== null && query.trim() === "" && selected) onChange(null, undefined);
          close();
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setNotice(false);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />
      {open &&
        style &&
        createPortal(
          <div
            style={style}
            className="fixed z-50 flex flex-col overflow-hidden rounded-[10px] bg-surface shadow-[0px_8px_24px_#1018281F] outline outline-1 -outline-offset-1 outline-border"
            // Keep focus in the input while clicking inside the popup.
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-border px-3.5 py-2.5">
              <Search className="size-[15px] shrink-0 text-muted" aria-hidden />
              <div className={cn("min-w-0 flex-1 truncate text-[13px]/[normal]", query ? "text-text" : "text-muted")}>
                {notice ? notAvailable("Adding a new account") : query || "Search account by name, GSTIN, city or PAN"}
              </div>
              <span className="rounded bg-bg px-1.5 py-0.5 text-[11px]/[normal] text-muted">F3 · Add new</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 border-b border-border bg-bg px-3.5 py-2 text-[12px]/[normal] font-semibold text-muted" aria-hidden>
              <div className="min-w-0 flex-1">Account name</div>
              <div className="w-[150px] shrink-0">GSTIN</div>
              <div className="w-[90px] shrink-0">City</div>
              <div className="w-20 shrink-0">State</div>
              <div className="w-[100px] shrink-0">PAN</div>
              <div className="w-[110px] shrink-0 text-right">Closing balance</div>
            </div>
            <div ref={listRef} id={listId} role="listbox" aria-label="Accounts" className="min-h-0 flex-1 overflow-y-auto">
              {results.length === 0 && <div className="px-3.5 py-3 text-[12px]/[normal] text-muted">No accounts match “{query}”</div>}
              {results.map((a, i) => {
                const bal = balanceOf ? balanceOf(a) : a.balance;
                const dr = !isZero(bal) && !isNegative(bal);
                return (
                  <div
                    key={a.id}
                    id={`${listId}-${a.id}`}
                    role="option"
                    aria-selected={i === active}
                    className={cn("flex cursor-pointer items-center gap-2 px-3.5 py-2 text-[12px]/[normal] text-muted", i === active && "bg-primary-soft")}
                    onClick={() => pick(a)}
                    onMouseMove={() => i !== active && setActive(i)}
                  >
                    <div className="min-w-0 flex-1 truncate font-medium text-text">{a.name}</div>
                    <div className="w-[150px] shrink-0 truncate">{a.gstin ?? "—"}</div>
                    <div className="w-[90px] shrink-0 truncate">{a.city ?? "—"}</div>
                    <div className="w-20 shrink-0 truncate">{a.state ?? "—"}</div>
                    <div className="w-[100px] shrink-0 truncate">{a.pan ?? "—"}</div>
                    <div className={cn("w-[110px] shrink-0 text-right", dr && "text-debit")}>{formatBalance(bal)}</div>
                  </div>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
