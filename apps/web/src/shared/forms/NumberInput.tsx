import { use, useEffect, useRef, useState, type ComponentProps } from "react";
import { formatNumber, NUMERIC } from "../lib/format";
import { cn } from "../ui/cn";
import { FieldContext } from "./control";

interface NumberInputProps extends Omit<ComponentProps<"input">, "value" | "onChange"> {
  /** The digits as typed ("", "36000", "34.5"): a decimal string, never a float. */
  value: string;
  onChange: (value: string) => void;
  minDecimals?: number;
  maxDecimals?: number;
}

/**
 * Quantity / rate / percentage input: raw digits while editing, Indian grouping when not focused.
 * Keystrokes that would not leave a number (letters, a second point, too many decimals) are ignored.
 * It brings no look of its own beyond right alignment: pass the cell or box class.
 */
export function NumberInput({ value, onChange, minDecimals = 0, maxDecimals = 3, className, onFocus, onBlur, ...rest }: NumberInputProps) {
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const field = use(FieldContext);
  useEffect(() => {
    if (focused) ref.current?.select();
  }, [focused]);
  return (
    <input
      ref={ref}
      id={field.id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={cn("text-right", className)}
      value={focused ? value : formatNumber(value, minDecimals, maxDecimals)}
      onChange={(e) => {
        const v = e.target.value.replace(/,/g, "");
        if (NUMERIC.test(v) && (v.split(".")[1]?.length ?? 0) <= maxDecimals) onChange(v);
      }}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      {...rest}
    />
  );
}
