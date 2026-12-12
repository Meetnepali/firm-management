import { useId, type ReactNode } from "react";
import { cn } from "../ui/cn";
import { FieldContext } from "./control";

interface FieldProps {
  label: string;
  /** Validation message; also marks the control inside as invalid. */
  error?: string;
  /** Help text under the control, shown while there is no error. */
  hint?: ReactNode;
  /** `sm`: 12px muted label (entry screens, filters) · `md`: 13px label in the text colour (sign in, settings). */
  size?: "sm" | "md";
  /** Nest the control inside the `<label>` instead of pointing at it by id (for controls that take no id). */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Label above a control, with an optional message below it.
 * The shared controls pick up the field's id, so the label names exactly one control and the message describes it.
 */
export function Field({ label, error, hint, size = "sm", wrap, className, children }: FieldProps) {
  const id = useId();
  const labelClass = size === "sm" ? "text-[12px]/[normal] font-medium text-muted" : "text-[13px]/[normal] font-medium text-text";
  const messageId = error || hint !== undefined ? `${id}-message` : undefined;
  const message = error ? (
    <span id={messageId} role="alert" className="text-[12px]/[normal] text-debit">
      {error}
    </span>
  ) : (
    hint !== undefined && (
      <span id={messageId} className="text-[12px]/[normal] text-muted">
        {hint}
      </span>
    )
  );
  if (wrap) {
    return (
      <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
        <span className={labelClass}>{label}</span>
        <FieldContext value={{ describedBy: messageId, invalid: Boolean(error) }}>{children}</FieldContext>
        {message}
      </label>
    );
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <FieldContext value={{ id, describedBy: messageId, invalid: Boolean(error) }}>{children}</FieldContext>
      {message}
    </div>
  );
}
