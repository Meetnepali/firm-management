import { Calendar } from "lucide-react";
import { use, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { formatDate, parseDate } from "../lib/dates";
import { cn } from "../ui/cn";
import { FieldContext } from "./control";

interface DateInputProps {
  /** ISO yyyy-mm-dd ("" for no date). */
  value: string;
  onChange: (iso: string) => void;
  className?: string;
  id?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** Told when the typed text stops / starts being a real date. */
  onValidity?: (valid: boolean) => void;
  /** Put the last good date back when the typed text is not a date, instead of leaving it flagged (for forms that do not track validity). */
  revertInvalid?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

/**
 * Typed dd/mm/yyyy date, without a box (for grid cells; `DateField` is the boxed one).
 * Commits as soon as the text is a full date, on Enter and on blur; short forms (16/11, 161126, 16112026)
 * are completed then. Escape puts the current date back. Text that is not a date is flagged, not silently dropped.
 */
export function DateInput({ value, onChange, className, id, autoFocus, onKeyDown, onValidity, revertInvalid, ...aria }: DateInputProps) {
  const field = use(FieldContext);
  const [text, setText] = useState(formatDate(value));
  const [invalid, setInvalid] = useState(false);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) {
      setText(formatDate(value));
      setInvalid(false);
    }
  }, [value]);

  const flag = (bad: boolean) => {
    setInvalid(bad);
    onValidity?.(!bad);
  };

  const commit = () => {
    const iso = parseDate(text, value);
    if (iso) {
      flag(false);
      setText(formatDate(iso));
      if (iso !== value) onChange(iso);
    } else if (revertInvalid) {
      flag(false);
      setText(formatDate(value));
    } else {
      flag(true);
    }
  };

  return (
    <input
      id={id ?? field.id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="dd/mm/yyyy"
      autoFocus={autoFocus}
      aria-label={aria["aria-label"]}
      aria-describedby={aria["aria-describedby"] ?? field.describedBy}
      aria-invalid={invalid || undefined}
      title={invalid ? "Enter a date as dd/mm/yyyy" : undefined}
      className={cn("min-w-0 bg-transparent text-[13px]/[normal] outline-none placeholder:text-muted", invalid ? "text-debit" : "text-text", className)}
      value={text}
      onFocus={(e) => {
        focused.current = true;
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(t.trim())) {
          const iso = parseDate(t);
          flag(!iso);
          if (iso && iso !== value) onChange(iso);
        }
      }}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        else if (e.key === "Escape") {
          setText(formatDate(value));
          flag(false);
        }
        onKeyDown?.(e);
      }}
    />
  );
}

interface DateFieldProps extends DateInputProps {
  /** `md` 9×12 (entry forms) · `sm` 8×12 (filters). */
  size?: "sm" | "md";
  /** `invoice`: the darker calendar icon and wider date of designs 07–08. */
  variant?: "default" | "invoice";
  boxClassName?: string;
  /** Extra text after the date, e.g. "· Monday". */
  suffix?: ReactNode;
  /** Shown under the box (and the box outlined red) while the typed text is not a date. */
  errorText?: string;
}

const VARIANTS = {
  default: {
    dateWithSuffix: "w-[78px] shrink-0",
    suffix: "min-w-0 flex-1 truncate text-[13px]/[normal] text-text",
    button: "-m-1 flex shrink-0 cursor-pointer rounded p-1 text-muted hover:bg-bg hover:text-text",
  },
  invoice: {
    dateWithSuffix: "w-[80px] flex-none",
    suffix: "flex-1 text-[13px]/[normal] whitespace-nowrap text-text",
    button: "shrink-0 cursor-pointer rounded text-text hover:text-primary",
  },
} as const;

/** In the 32px filter box the calendar is centred exactly (on a half pixel), as the analytics design was drawn. */
const SMALL_BUTTON = "absolute top-1/2 right-3 flex -translate-y-1/2 cursor-pointer rounded text-muted hover:text-text";

/** Boxed date field: typed dd/mm/yyyy text plus a calendar button that opens the browser's date picker. */
export function DateField({ size = "md", variant = "default", boxClassName, suffix, errorText, className, onValidity, ...rest }: DateFieldProps) {
  const native = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [invalid, setInvalid] = useState(false);
  const showError = invalid && errorText !== undefined;
  const look = VARIANTS[variant];
  return (
    <>
      <span
        className={cn(
          "relative flex w-full items-center gap-2 rounded-lg bg-surface outline outline-1 -outline-offset-1 focus-within:outline-2",
          size === "sm" ? "py-2 pr-8 pl-3" : "px-3 py-[9px]",
          showError ? "outline-debit focus-within:outline-debit" : "outline-border focus-within:outline-primary",
          boxClassName,
        )}
      >
        <DateInput
          {...rest}
          aria-describedby={showError ? errorId : rest["aria-describedby"]}
          className={cn(suffix ? look.dateWithSuffix : "flex-1", className)}
          onValidity={(valid) => {
            setInvalid(!valid);
            onValidity?.(valid);
          }}
        />
        {suffix && <span className={look.suffix}>{suffix}</span>}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Open calendar"
          className={size === "sm" ? SMALL_BUTTON : look.button}
          onClick={() => {
            const el = native.current;
            if (!el) return;
            try {
              el.showPicker();
            } catch {
              el.focus();
            }
          }}
        >
          <Calendar className="size-[15px]" aria-hidden />
        </button>
        {/* Hidden native date input: only used for its calendar popup. */}
        <input
          ref={native}
          type="date"
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute right-2 bottom-0 size-px opacity-0"
          value={rest.value}
          onChange={(e) => e.target.value && rest.onChange(e.target.value)}
        />
      </span>
      {showError && (
        <p id={errorId} className="text-[11px]/[normal] text-debit">
          {errorText}
        </p>
      )}
    </>
  );
}
