import { cn } from "./cn";

/**
 * Outlined chip: a filter or period choice (primary when it is the active one), or a plain label chip.
 * `sm` is the 12px chip of the analytics screens, `md` the 13px one of the report period.
 */
export const chipClass = (active = false, size: "sm" | "md" = "sm"): string =>
  cn(
    "inline-flex shrink-0 items-center gap-1.5 rounded-lg font-medium whitespace-nowrap outline outline-1 -outline-offset-1",
    size === "sm" ? "px-2.5 py-1.5 text-[12px]/[normal]" : "px-3 py-[7px] text-[13px]/[normal]",
    active ? "bg-primary-soft text-primary outline-primary" : "bg-surface text-text outline-border",
  );

/** Small borderless toggle in a row of options (data type, payment mode): tinted when on. */
export const pillClass = (on: boolean, size: "xs" | "sm" = "sm"): string =>
  cn(
    "cursor-pointer rounded font-medium",
    size === "xs" ? "px-1.5 py-0.5 text-[11px]/[normal]" : "px-2 py-[3px] text-[12px]/[normal]",
    on ? "bg-primary-soft text-primary" : "bg-bg text-muted hover:text-text",
  );
