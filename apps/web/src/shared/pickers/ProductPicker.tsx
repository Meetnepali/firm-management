import { productDocumentName, type Product } from "@fm/domain";
import { formatIndian } from "@fm/money";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useProducts } from "@/shared/api";
import { cn } from "@/shared/ui";

export interface ProductPickerProps {
  value: string | null;
  onPick: (product: Product) => void;
  /** F3 pressed inside the picker ("new product"). */
  onNew?: () => void;
  rowNumber: number;
  /** Class of the borderless input (the entry grids pass their cell class). */
  inputClassName?: string;
}

/** Searchable product combobox over the product master (name, print name or HSN). Arrow keys + Enter to pick. */
export function ProductPicker({ value, onPick, onNew, rowNumber, inputClassName }: ProductPickerProps) {
  const products = useProducts();
  const selected = products.find((p) => p.id === value);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => !q || p.name.toLowerCase().includes(q) || (p.printName ?? "").toLowerCase().includes(q) || p.hsn.includes(q));
  }, [products, query]);

  // The grid card clips overflow, so the list is positioned against the viewport.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = inputRef.current?.getBoundingClientRect();
      if (r) setPos({ top: r.bottom + 4, left: r.left, width: r.width });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  const openList = () => {
    setQuery("");
    setActive(Math.max(0, products.findIndex((p) => p.id === value)));
    setOpen(true);
  };
  const pick = (p: Product) => {
    if (p.id !== value) onPick(p);
    setQuery("");
    setOpen(false);
  };

  return (
    <>
      <input
        ref={inputRef}
        data-cell
        role="combobox"
        aria-label={`Product, row ${rowNumber}`}
        aria-expanded={open}
        aria-autocomplete="list"
        autoComplete="off"
        className={cn(inputClassName, "font-medium")}
        placeholder={open && selected ? productDocumentName(selected) : "Search product… (F3 new)"}
        value={open ? query : selected ? productDocumentName(selected) : ""}
        onFocus={openList}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) openList();
            else setActive((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && open) {
            // Enter on an untouched cell keeps the current product; the grid then moves on.
            const hit = results[active];
            if (hit && (query.trim() !== "" || selected)) pick(hit);
            else setOpen(false);
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "F3" && !e.shiftKey && onNew) {
            e.preventDefault();
            onNew();
          }
        }}
      />
      {open && pos && (
        <ul
          role="listbox"
          style={{ top: pos.top, left: pos.left, minWidth: Math.max(pos.width, 360) }}
          className="fixed z-40 max-h-64 overflow-auto rounded-lg bg-surface py-1 shadow-lg outline outline-1 outline-border"
        >
          {results.length === 0 && <li className="px-3 py-2 text-[13px]/[normal] text-muted">No products found</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              role="option"
              aria-selected={i === active}
              className={cn("flex cursor-pointer items-center justify-between gap-6 px-3 py-1.5 text-[13px]/[normal]", i === active && "bg-primary-soft")}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="flex flex-col">
                <span className="font-medium text-text">{productDocumentName(p)}</span>
                <span className="text-[11px]/[normal] text-muted">HSN {p.hsn}</span>
              </span>
              <span className="text-[12px]/[normal] text-muted">{p.classification === "Goods" ? `${formatIndian(p.stockQ1)} ${p.unit}` : "Service"}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
