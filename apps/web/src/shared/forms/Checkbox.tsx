import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../ui/cn";

interface CheckboxProps extends Omit<ComponentProps<"input">, "type" | "size"> {
  /** `md`: the 16px box of the entry screens · `sm`: the 15px box of the analytics filters. */
  size?: "sm" | "md";
}

const INPUT = "peer cursor-pointer appearance-none bg-surface outline outline-[1.5px] outline-border checked:bg-primary checked:outline-primary focus-visible:ring-2 focus-visible:ring-primary/40";
const TICK = "pointer-events-none absolute hidden text-white peer-checked:block";

/** The design's checkbox (1.5px border, 4px radius) on a real `<input type="checkbox">`. Put it inside a `<label>` with its text. */
export function Checkbox({ size = "md", className, ...rest }: CheckboxProps) {
  if (size === "sm") {
    return (
      <span className={cn("relative flex size-[15px]", className)}>
        <input type="checkbox" className={cn(INPUT, "size-[15px] rounded-[4px] -outline-offset-[0.75px]")} {...rest} />
        <Check size={11} strokeWidth={3} aria-hidden className={cn(TICK, "top-0.5 left-0.5")} />
      </span>
    );
  }
  return (
    <span className={cn("relative inline-flex size-4 shrink-0", className)}>
      <input type="checkbox" className={cn(INPUT, "size-4 rounded -outline-offset-[1.5px]")} {...rest} />
      <Check strokeWidth={3} aria-hidden className={cn(TICK, "inset-0 m-auto size-3")} />
    </span>
  );
}
