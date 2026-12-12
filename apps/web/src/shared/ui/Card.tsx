import type { HTMLAttributes } from "react";
import { cn } from "./cn";

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** The element to render, when the panel is a landmark or a list rather than a plain box. */
  as?: "div" | "section" | "dl";
}

/** White surface with the 1px border and 10px radius used by every panel in the design. */
export function Card({ as: Tag = "div", className, ...rest }: CardProps) {
  return <Tag className={cn("rounded-[10px] bg-surface outline outline-1 -outline-offset-1 outline-border", className)} {...rest} />;
}
