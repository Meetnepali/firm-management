import { ChevronDown } from "lucide-react";
import { use, type ComponentProps } from "react";
import { cn } from "../ui/cn";
import { FieldContext } from "./control";

/** `sm` 8×12 (filters) · `md` 9×12 (entry forms) · `cell` 7×10 with radius 6 (a line of an entry grid). */
type SelectSize = "sm" | "md" | "cell";

const SIZES: Record<SelectSize, { select: string; chevron: string }> = {
  sm: { select: "rounded-lg py-2 pr-8 pl-3", chevron: "right-3 size-[15px]" },
  md: { select: "rounded-lg py-[9px] pr-8 pl-3", chevron: "right-3 size-[15px]" },
  cell: { select: "rounded-md py-[7px] pr-7 pl-2.5", chevron: "right-2.5 size-3.5" },
};

interface SelectProps extends Omit<ComponentProps<"select">, "size"> {
  size?: SelectSize;
  /** Class for the wrapper (width, flex behaviour); `className` goes to the `<select>` itself. */
  boxClassName?: string;
  /** Adds an empty first option with this text, drawn muted while nothing is chosen. */
  placeholder?: string;
  /** Options as data, instead of `<option>` children. */
  options?: ReadonlyArray<{ value: string; label: string }>;
  /**
   * Put the chevron on the pixel grid instead of exactly in the middle. A 15px chevron in a 34px box is centred
   * on a half pixel; the voucher screens were drawn with it snapped (crisp), the invoice and analytics screens with
   * it centred (slightly soft). Kept so neither moves; pick one and drop this when a half-pixel change is acceptable.
   */
  snapChevron?: boolean;
}

/** Native `<select>` drawn as the design's box with a chevron. Inside a `<Field>` it takes the field's label. */
export function Select({ size = "md", boxClassName, placeholder, options, snapChevron, className, children, ...rest }: SelectProps) {
  const field = use(FieldContext);
  const look = SIZES[size];
  const empty = placeholder !== undefined && rest.value === "";
  return (
    <span className={cn("relative", snapChevron ? "flex items-center" : "block", boxClassName)}>
      <select
        id={field.id}
        className={cn(
          "w-full cursor-pointer appearance-none truncate bg-surface text-[13px]/[normal] outline outline-1 -outline-offset-1 outline-border focus:outline-2 focus:outline-primary",
          look.select,
          empty ? "text-muted" : "text-text",
          className,
        )}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((o) => (
          <option key={o.value} value={o.value} className="text-text">
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown aria-hidden className={cn("pointer-events-none absolute text-muted", !snapChevron && "top-1/2 -translate-y-1/2", look.chevron)} />
    </span>
  );
}
