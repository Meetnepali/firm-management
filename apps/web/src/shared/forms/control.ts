import { createContext, use } from "react";
import { cn } from "../ui/cn";

/** What a `<Field>` tells the control inside it, so the label, the control and its message are tied together. */
export interface FieldControl {
  id?: string;
  /** Id of the error or hint under the control. */
  describedBy?: string;
  invalid: boolean;
}

export const FieldContext = createContext<FieldControl>({ invalid: false });

/** For a control of your own (a picker, say) that should take the id and message of the `<Field>` it sits in. */
export const useFieldControl = (): FieldControl => use(FieldContext);

/** Outline shared by every input box in the design; turns primary when something inside has the focus. */
export const boxOutline = "bg-surface outline outline-1 -outline-offset-1 outline-border focus-within:outline-2 focus-within:outline-primary";

/** A full input box (9×12 padding, radius 8) for controls made of several parts: text plus an icon, a picker plus a chevron … */
export const fieldBox = `flex w-full items-center gap-2 rounded-lg px-3 py-[9px] ${boxOutline}`;

/** `sm` 8×12 (filters, small dialogs) · `md` 9×12 (entry forms) · `lg` 10×12 with 14px text (sign in, firm details). */
export type InputSize = "sm" | "md" | "lg";

const INPUT_SIZES: Record<InputSize, string> = {
  sm: "px-3 py-2 text-[13px]/[normal]",
  md: "px-3 py-[9px] text-[13px]/[normal]",
  lg: "px-3 py-2.5 text-[14px]/[normal]",
};

/** Look of a control that is its own box (`<input>`, native `<select>`). Without a size it leaves padding and text size to the caller. */
export const inputClass = (size?: InputSize, invalid = false): string =>
  cn(
    "rounded-lg bg-surface text-text outline outline-1 -outline-offset-1 placeholder:text-muted focus:outline-2 focus:outline-primary",
    invalid ? "outline-debit" : "outline-border",
    size && INPUT_SIZES[size],
  );
