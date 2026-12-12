import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { focusRing } from "./focus";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

/**
 * Paddings as drawn in the designs:
 * `xs` 8×10, 12px label (cost card) · `sm` 8×12 (toolbars, analytics and invoice headers) ·
 * `md` 9×14 with a tight line (reports, setup, firm dialogs) · `lg` 9×14 (voucher page headers, dialog footers) ·
 * `xl` 10×16, 14px semibold (sign in).
 */
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary/90",
  secondary: "bg-surface text-text outline outline-1 -outline-offset-1 outline-border hover:bg-bg",
  ghost: "text-text hover:bg-bg",
  danger: "bg-surface text-debit outline outline-1 -outline-offset-1 outline-border hover:bg-debit-soft",
};

const SIZES: Record<ButtonSize, string> = {
  xs: "gap-1.5 px-2.5 py-2 text-[12px]/[normal] font-medium",
  sm: "gap-1.5 px-3 py-2 text-[13px]/[normal] font-medium",
  md: "gap-1.5 px-3.5 py-[9px] text-[13px] leading-none font-medium",
  lg: "gap-1.5 px-3.5 py-[9px] text-[13px]/[normal] font-medium",
  xl: "gap-2 px-4 py-2.5 text-[14px]/[normal] font-semibold",
};

/** The button look as a class string, for a `<Link>` (or anything else) that should look like a button. */
export const buttonClass = ({ variant = "secondary", size = "md", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string =>
  cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    focusRing,
    SIZES[size],
    VARIANTS[variant],
    className,
  );

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Shortcut hint rendered after the label, e.g. "F2". */
  kbd?: string;
}

export function Button({ variant = "secondary", size = "md", icon, kbd, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass({ variant, size, className })} {...rest}>
      {icon}
      {children}
      {kbd && <span className={cn("text-[11px] font-normal", variant === "primary" ? "text-white/70" : "text-muted")}>{kbd}</span>}
    </button>
  );
}
