import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../ui/cn";
import { boxOutline } from "./control";

/** `lg` 9×12 (page header) · `md` 8×12 (card toolbar) · `sm` 6×10 with 12px text (compact toolbar). */
type SearchSize = "sm" | "md" | "lg";

const SIZES: Record<SearchSize, { box: string; icon: number; text: string }> = {
  sm: { box: "gap-1.5 px-2.5 py-1.5", icon: 14, text: "text-[12px]/[normal]" },
  md: { box: "gap-2 px-3 py-2", icon: 16, text: "text-[13px]/[normal]" },
  lg: { box: "gap-2 px-3 py-[9px]", icon: 16, text: "text-[13px]/[normal]" },
};

interface SearchFieldProps extends Omit<ComponentProps<"input">, "size" | "type"> {
  /** Accessible name; not shown. */
  label: string;
  size?: SearchSize;
  /** Keep the browser's own clear (✕) button inside the field. */
  nativeClear?: boolean;
}

/** Search box with the magnifier icon. `className` sizes the box (e.g. its width). */
export function SearchField({ label, size = "md", nativeClear, className, ...rest }: SearchFieldProps) {
  const look = SIZES[size];
  return (
    <label className={cn("flex items-center rounded-lg", boxOutline, look.box, className)}>
      <Search size={look.icon} className="shrink-0 text-muted" aria-hidden />
      <span className="sr-only">{label}</span>
      <input type="search" className={cn("min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-muted", look.text, !nativeClear && "[&::-webkit-search-cancel-button]:hidden")} {...rest} />
    </label>
  );
}
