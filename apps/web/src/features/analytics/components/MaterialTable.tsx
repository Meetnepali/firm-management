import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Maximize2 } from "lucide-react";
import { useState } from "react";
import { formatIndian } from "@fm/money";
import type { StockFacts } from "@fm/domain";
import { cn, focusRing } from "@/shared/ui";
import { fmtPct, fmtRate, fullName } from "../calc";
import type { FamilyRow, MaterialEntry, MaterialRow } from "../calc";
import { productPath } from "../paths";

const TH = "border-b border-border bg-bg py-[9px] text-[12px]/[normal] font-semibold text-muted";
const TD = "border-b border-border py-[9px] text-[13px]/[normal]";
const DASH = "—";
const SELECTED =
  "bg-primary-soft [&>*]:shadow-[inset_0_1px_0_var(--color-primary),inset_0_-1px_0_var(--color-primary)] [&>*:first-child]:shadow-[inset_3px_0_0_var(--color-primary),inset_0_1px_0_var(--color-primary),inset_0_-1px_0_var(--color-primary)]";

function Tag({ tone, children }: { tone: "raw" | "info" | "alert"; children: string }) {
  const tones = { raw: "bg-[#FEF0C7] text-[#B54708]", info: "bg-primary-soft text-primary", alert: "bg-debit-soft text-debit" };
  return <span className={cn("-my-px rounded-md px-1.5 py-0.5 text-[11px]/[normal] font-medium whitespace-nowrap", tones[tone])}>{children}</span>;
}

function Margin({ row }: { row: MaterialRow }) {
  const { kind } = row.product;
  if (kind === "raw") return <span className="text-muted">Raw</span>;
  if (kind === "by-product") return <span className="text-muted">By-product</span>;
  return row.metrics.marginPct === null ? <span className="text-muted">{DASH}</span> : <span className="text-credit">{fmtPct(row.metrics.marginPct)}</span>;
}

/**
 * Material table of 10b. Click (or Enter on the name) loads the product's cost card;
 * clicking the selected row again, double-clicking, or the ⤢ link opens the full view (10c).
 */
export function MaterialTable({ facts, entries, selectedId, onSelect, forceExpanded }: { facts: StockFacts; entries: MaterialEntry[]; selectedId: string | null; onSelect: (id: string) => void; forceExpanded: boolean }) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const open = (id: string) => void navigate({ to: productPath(id) });
  const toggle = (id: string) => setCollapsed((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const productRow = (row: MaterialRow, nested: boolean) => {
    const { product, metrics } = row;
    const selected = product.id === selectedId;
    const activate = () => (selected ? open(product.id) : onSelect(product.id));
    return (
      <tr key={product.id} aria-selected={selected} onClick={activate} onDoubleClick={() => open(product.id)} className={cn("cursor-pointer", selected ? SELECTED : "hover:bg-bg/60")}>
        <th scope="row" className={cn(TD, "pl-4 text-left font-normal")}>
          <span className={cn("flex items-center gap-1.5", nested && "pl-[22px]")}>
            {product.gradeNo !== undefined && (
              <span aria-hidden className={cn("-my-px flex size-[18px] shrink-0 items-center justify-center rounded-full text-[10px]/[normal] font-semibold", selected ? "bg-primary text-white" : "bg-border text-muted")}>
                {product.gradeNo}
              </span>
            )}
            <button
              type="button"
              aria-pressed={selected}
              title={selected ? "Open full view" : "Show cost card"}
              onClick={(e) => {
                e.stopPropagation();
                activate();
              }}
              className={cn("cursor-pointer rounded-sm text-left", focusRing, selected ? "font-semibold text-primary" : "text-text")}
            >
              {product.gradeNo !== undefined && <span className="sr-only">Grade {product.gradeNo}: </span>}
              {product.name}
            </button>
            {product.kind === "raw" && <Tag tone="raw">Raw</Tag>}
            {product.alias && <Tag tone="alert">{product.alias}</Tag>}
            {selected && (
              <Link to={productPath(product.id)} aria-label={`Open full view of ${fullName(facts, product)}`} title="Open full view" onClick={(e) => e.stopPropagation()} className={cn("rounded-sm text-primary", focusRing)}>
                <Maximize2 size={13} aria-hidden />
              </Link>
            )}
          </span>
        </th>
        <td className={cn(TD, "text-muted")}>{product.unit}</td>
        <td className={cn(TD, "text-right text-text")}>{formatIndian(metrics.closingQty)}</td>
        <td className={cn(TD, "text-right text-text")}>{fmtRate(metrics.landedCost)}</td>
        <td className={cn(TD, "text-right text-text")}>{formatIndian(metrics.stockValue)}</td>
        <td className={cn(TD, "text-right text-text")}>{metrics.saleRate === null ? DASH : fmtRate(metrics.saleRate)}</td>
        <td className={cn(TD, "pr-4 text-right")}>
          <Margin row={row} />
        </td>
      </tr>
    );
  };

  const familyRows = (row: FamilyRow) => {
    const expanded = forceExpanded || !collapsed.has(row.family.id);
    const Chevron = expanded ? ChevronDown : ChevronRight;
    return [
      <tr key={row.family.id} onClick={() => toggle(row.family.id)} className="cursor-pointer bg-[#F9FAFB]">
        <th scope="row" className={cn(TD, "pl-4 text-left")}>
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              aria-expanded={expanded}
              disabled={forceExpanded}
              onClick={(e) => {
                e.stopPropagation();
                toggle(row.family.id);
              }}
              className={cn("flex cursor-pointer items-center gap-1.5 rounded-sm font-semibold text-text", focusRing)}
            >
              <Chevron size={14} aria-hidden className="text-muted" />
              {row.family.name}
            </button>
            <Tag tone="info">{`${row.grades.length} ${row.grades.length === 1 ? "grade" : "grades"}`}</Tag>
          </span>
        </th>
        <td className={cn(TD, "text-muted")}>{row.family.unit}</td>
        <td className={cn(TD, "text-right text-text")}>{formatIndian(row.closingQty)}</td>
        <td className={cn(TD, "text-right text-text")}>{DASH}</td>
        <td className={cn(TD, "text-right text-text")}>{formatIndian(row.stockValue)}</td>
        <td className={cn(TD, "text-right text-text")}>{DASH}</td>
        <td className={cn(TD, "pr-4 text-right text-credit")}>{row.marginPct === null ? DASH : fmtPct(row.marginPct)}</td>
      </tr>,
      ...(expanded ? row.grades.map((g) => productRow(g, true)) : []),
    ];
  };

  return (
    <table className="w-full min-w-[640px] border-separate border-spacing-0 tabular">
      <caption className="sr-only">Cost, stock value and margin by product. Select a product to see its cost card.</caption>
      <thead className="sticky top-0">
        <tr>
          <th scope="col" className={cn(TH, "pl-4 text-left")}>
            Product
          </th>
          <th scope="col" className={cn(TH, "w-[44px] text-left")}>
            Unit
          </th>
          <th scope="col" className={cn(TH, "w-[96px] text-right")}>
            Closing qty
          </th>
          <th scope="col" className={cn(TH, "w-[76px] text-right")}>
            Avg cost
          </th>
          <th scope="col" className={cn(TH, "w-[112px] text-right")}>
            Stock value
          </th>
          <th scope="col" className={cn(TH, "w-[72px] text-right")}>
            Sale rate
          </th>
          <th scope="col" className={cn(TH, "w-[96px] pr-4 text-right")}>
            Margin
          </th>
        </tr>
      </thead>
      <tbody>{entries.flatMap((entry) => (entry.kind === "family" ? familyRows(entry) : [productRow(entry, false)]))}</tbody>
    </table>
  );
}
