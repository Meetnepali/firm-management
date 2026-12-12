import { dec, formatIndian } from "@fm/money";
import { Trash2 } from "lucide-react";
import { NumberInput } from "@/shared/forms";
import { cn } from "@/shared/ui";
import { naturalSide, type Classification, type ComputedLine, type InvoiceKind, type ItemRow, type Product, type Side } from "@fm/domain";
import { useLookups, useProducts } from "@/shared/api";
import { ProductPicker } from "@/shared/pickers";
import { CELL, gridEnterNav } from "./grid";

interface ItemGridProps {
  kind: InvoiceKind;
  items: ItemRow[];
  lines: Record<string, ComputedLine>;
  focusedRowId: string | null;
  onFocusRow: (rowId: string) => void;
  onChange: (rowId: string, patch: Partial<ItemRow>) => void;
  onPickProduct: (rowId: string, product: Product) => void;
  onRemove: (rowId: string) => void;
  onNewProduct: () => void;
  /** Enter on the last (empty) row: item entry is finished. */
  onExit: () => void;
  error?: string;
}

const TH = "px-1 py-[10px] text-[12px]/[normal] font-semibold text-muted whitespace-nowrap";
const TD = "px-1 pt-[10px] pb-[9px] text-[13px]/[normal] text-text";

/** Product lines of the invoice (voucher_items). */
export function ItemGrid({ kind, items, lines, focusedRowId, onFocusRow, onChange, onPickProduct, onRemove, onNewProduct, onExit, error }: ItemGridProps) {
  const products = useProducts();
  const { units } = useLookups();
  const productById = (id: string | null): Product | undefined => products.find((p) => p.id === id);
  const focused = items.find((i) => i.id === focusedRowId) ?? items[items.length - 1];
  const stockProduct = productById(focused?.productId ?? null);

  return (
    <div data-item-grid className="overflow-x-auto">
      <table className="w-full min-w-[760px] table-fixed border-collapse" onKeyDown={(e) => gridEnterNav(e, onExit)}>
        <colgroup>
          <col className="w-[36px]" />
          <col />
          <col className="w-[92px]" />
          <col className="w-[72px]" />
          <col className="w-[52px]" />
          <col className="w-[74px]" />
          <col className="w-[74px]" />
          <col className="w-[62px]" />
          <col className="w-[100px]" />
          <col className="w-[98px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border bg-bg text-left">
            <th scope="col" className={cn(TH, "pl-[14px]")}>#</th>
            <th scope="col" className={TH}>Product</th>
            <th scope="col" className={TH}>Classification</th>
            <th scope="col" className={cn(TH, "text-right")}>No. of bag</th>
            <th scope="col" className={TH}>Cr / Dr</th>
            <th scope="col" className={cn(TH, "text-right")}>Quantity</th>
            <th scope="col" className={TH}>Unit</th>
            <th scope="col" className={cn(TH, "text-right")}>Rate</th>
            <th scope="col" className={cn(TH, "text-right")}>Amount</th>
            <th scope="col" className={cn(TH, "pr-[14px] text-right")}>Tax / O.C.</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const product = productById(item.productId);
            const line = lines[item.id];
            const n = index + 1;
            return (
              <tr key={item.id} data-row-id={item.id} className="group border-b border-border" onFocus={() => onFocusRow(item.id)}>
                <td className={cn(TD, "relative pl-[14px]")}>
                  <span className={cn(product && "group-hover:invisible")}>{n}</span>
                  {product && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Remove row ${n}`}
                      title="Remove row (Ctrl+Delete)"
                      className="absolute top-1/2 left-[10px] hidden -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted group-hover:block hover:text-debit"
                      onClick={() => onRemove(item.id)}
                    >
                      <Trash2 aria-hidden className="size-[14px]" />
                    </button>
                  )}
                </td>
                <td className={TD}>
                  <ProductPicker value={item.productId} rowNumber={n} inputClassName={CELL} onPick={(p) => onPickProduct(item.id, p)} onNew={onNewProduct} />
                  {product && <div className="mt-0.5 text-[11px]/[normal] text-muted">HSN {product.hsn}</div>}
                </td>
                {product ? (
                  <>
                    <td className={TD}>
                      <select
                        data-cell
                        aria-label={`Classification, row ${n}`}
                        className={cn(CELL, "cursor-pointer appearance-none")}
                        value={item.classification}
                        onChange={(e) => onChange(item.id, { classification: e.target.value as Classification })}
                      >
                        <option>Goods</option>
                        <option>Service</option>
                      </select>
                    </td>
                    <td className={TD}>
                      <NumberInput data-cell aria-label={`No. of bag, row ${n}`} className={CELL} maxDecimals={0} value={item.bags} onChange={(bags) => onChange(item.id, { bags })} />
                    </td>
                    <td className={TD}>
                      <select
                        data-cell
                        aria-label={`Cr / Dr, row ${n}`}
                        title={item.side === naturalSide(kind) ? undefined : "Opposite side: this line reduces the bill"}
                        className={cn(CELL, "cursor-pointer appearance-none")}
                        value={item.side}
                        onChange={(e) => onChange(item.id, { side: e.target.value as Side })}
                      >
                        <option>Cr</option>
                        <option>Dr</option>
                      </select>
                    </td>
                    <td className={TD}>
                      <NumberInput data-cell aria-label={`Quantity, row ${n}`} className={CELL} value={item.quantity} onChange={(quantity) => onChange(item.id, { quantity })} />
                    </td>
                    <td className={TD}>
                      <select
                        data-cell
                        aria-label={`Unit, row ${n}`}
                        className={cn(CELL, "cursor-pointer appearance-none")}
                        value={item.unit}
                        onChange={(e) => onChange(item.id, { unit: e.target.value })}
                      >
                        {units.map((u) => (
                          <option key={u.name}>{u.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className={TD}>
                      <NumberInput data-cell aria-label={`Rate, row ${n}`} className={CELL} minDecimals={2} maxDecimals={4} value={item.rate} onChange={(rate) => onChange(item.id, { rate })} />
                    </td>
                    <td className={cn(TD, "text-right font-medium")}>{line?.amount != null && formatIndian(line.amount)}</td>
                    <td className={cn(TD, "pr-[14px] text-right")}>{line?.tax != null && formatIndian(line.tax)}</td>
                  </>
                ) : (
                  <td colSpan={8} className={TD} />
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex min-w-[760px] items-start justify-between gap-4 px-[14px] py-[10px] text-[12px]/[normal]">
        <p className="text-muted" title={stockProduct ? `${stockProduct.name}: Q1 in ${stockProduct.unit}, Q2 in bags` : undefined}>
          Stock before this:&nbsp; Q1 {formatIndian(dec(stockProduct?.stockQ1 ?? "0"))} &nbsp;·&nbsp; Q2 {formatIndian(dec(stockProduct?.stockQ2 ?? "0"))}
        </p>
        {error && (
          <p role="alert" className="text-debit">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
