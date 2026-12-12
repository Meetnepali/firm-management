import { formatIndian, type Money } from "@fm/money";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { parseAmount } from "../lib/format";
import { cn } from "../ui/cn";

interface AmountInputProps {
  value: Money;
  onChange: (value: Money) => void;
  className?: string;
  "aria-label": string;
  "aria-invalid"?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Right-aligned money cell. Shows Indian grouping (12,500.00) at rest and the plain number while editing;
 * the value updates on every valid keystroke so totals move live, and is normalised to 2 decimals on blur.
 * Commas and a rupee sign may be typed or pasted; anything that is not a number is flagged.
 */
export function AmountInput({ value, onChange, className, onKeyDown, ...aria }: AmountInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && parseAmount(draft) === null;
  const input = useRef<HTMLInputElement>(null);
  const justFocused = useRef(false);

  // Select the editing text as soon as React has swapped it in, so typing replaces the old amount.
  useLayoutEffect(() => {
    if (justFocused.current && draft !== null) {
      justFocused.current = false;
      input.current?.select();
    }
  }, [draft]);
  return (
    <input
      ref={input}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label={aria["aria-label"]}
      aria-invalid={aria["aria-invalid"] || bad || undefined}
      title={bad ? "Enter a number" : undefined}
      className={cn("w-full min-w-0 bg-transparent text-right text-[13px]/[normal] outline-none", bad ? "text-debit" : "text-text", className)}
      value={draft ?? formatIndian(value)}
      onFocus={() => {
        justFocused.current = true;
        setDraft(value === "0.00" ? "" : value.replace(/\.00$/, ""));
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseAmount(e.target.value);
        if (parsed !== null && parsed !== value) onChange(parsed);
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={onKeyDown}
    />
  );
}
