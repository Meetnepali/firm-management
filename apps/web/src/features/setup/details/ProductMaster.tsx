import { productDocumentName, type Product } from "@fm/domain";
import { formatIndian, isNegative } from "@fm/money";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useLookups, useProducts, useStockFacts } from "@/shared/api";
import { Button, cn, Notice, useNotice } from "@/shared/ui";
import { DetailShell } from "../components/DetailShell";
import { dash, MasterList, rowAction, stickyEnd, stickyStart, td, th } from "../components/MasterList";
import { ProductForm } from "../components/ProductForm";
import type { SetupItem } from "../data";

const haystack = (p: Product): string => [p.name, p.printName, p.hsn, p.alias].filter(Boolean).join(" ").toLowerCase();

/** Product master, a sibling of Account Master: list with live stock, add and modify in a dialog. */
export function ProductMaster({ item }: { item: SetupItem }) {
  const products = useProducts();
  const lookups = useLookups();
  const stockProducts = useStockFacts().products;
  /** Products that are part of stock analytics have an analysis page; the others have none. */
  const analysed = useMemo(() => new Set(stockProducts.map((p) => p.id)), [stockProducts]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [notice, showNotice] = useNotice();
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => products.filter((p) => !q || haystack(p).includes(q)), [products, q]);
  const groupLabel = (id: string | undefined) => lookups.productGroups.find((g) => g.id === id)?.label;
  const shortUnit = (name: string) => lookups.units.find((u) => u.name === name)?.short ?? name;

  return (
    <DetailShell
      title={item.title}
      description={item.description}
      actions={
        <Button variant="primary" icon={<Plus size={14} aria-hidden />} onClick={() => setEditing("new")}>
          New product
        </Button>
      }
    >
      <MasterList searchLabel="Search products" placeholder="Search name, print name or HSN…" query={query} onQuery={setQuery} count={`${rows.length} of ${products.length} products`}>
        <thead>
          <tr className="border-b border-border bg-bg text-left">
            <th scope="col" className={cn(th, "bg-bg", stickyStart)}>Product</th>
            <th scope="col" className={th}>Print name</th>
            <th scope="col" className={th}>Group</th>
            <th scope="col" className={th}>HSN</th>
            <th scope="col" className={`${th} text-right`}>Bag size</th>
            <th scope="col" className={`${th} text-right`}>GST %</th>
            <th scope="col" className={`${th} text-right`}>Sales rate</th>
            <th scope="col" className={`${th} text-right`}>Purchase rate</th>
            <th scope="col" className={`${th} text-right`}>Stock on hand</th>
            <th scope="col" className={`${th} text-right`}>Stock value (₹)</th>
            <th scope="col" className={cn(th, "bg-bg text-right", stickyEnd)}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="border-b border-border last:border-b-0">
              <th scope="row" className={cn(td, "bg-surface text-left font-medium", stickyStart)}>
                {analysed.has(p.id) ? (
                  <Link to="/analytics/stock-analytics/materials/$productId" params={{ productId: p.id }} title={`Open the analysis of ${productDocumentName(p)}`} className="rounded text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none">
                    {p.name}
                  </Link>
                ) : (
                  p.name
                )}
              </th>
              <td className={cn(td, "max-w-[150px] truncate")} title={p.printName}>
                {dash(p.printName && p.printName !== p.name ? p.printName : undefined)}
              </td>
              <td className={`${td} text-muted`}>{dash(groupLabel(p.groupId))}</td>
              <td className={`${td} tabular`}>{p.hsn}</td>
              <td className={`${td} text-right tabular`}>{dash(p.bagSize && Number(p.bagSize) > 0 ? formatIndian(p.bagSize, 0) : undefined)}</td>
              <td className={`${td} text-right tabular`}>{formatIndian(p.gstRate, 0)}</td>
              <td className={`${td} text-right tabular`}>{formatIndian(p.salesRate)}</td>
              <td className={`${td} text-right tabular`}>{formatIndian(p.purchaseRate)}</td>
              <td className={`${td} text-right tabular ${isNegative(p.stockQ1) ? "text-debit" : ""}`}>
                {p.classification === "Service" ? dash(undefined) : `${formatIndian(p.stockQ1)} ${shortUnit(p.unit)}`}
              </td>
              <td className={`${td} text-right tabular`}>{p.classification === "Service" ? dash(undefined) : formatIndian(p.stockValue)}</td>
              <td className={cn(td, "bg-surface text-right", stickyEnd)}>
                <span className="inline-flex items-center">
                  <button type="button" aria-label={`Modify ${p.name}`} className={rowAction} onClick={() => setEditing(p)}>
                    Modify
                  </button>
                </span>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={11} className="px-4 py-10 text-center text-[13px]/[normal] text-muted">
                No product matches “{query.trim()}”.
              </td>
            </tr>
          )}
        </tbody>
      </MasterList>
      <Notice notice={notice} />
      {editing && (
        <ProductForm
          key={editing === "new" ? "new" : editing.id}
          product={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            showNotice(`${saved.name} ${editing === "new" ? "added" : "saved"}`, { tone: "success" });
            setEditing(null);
          }}
        />
      )}
    </DetailShell>
  );
}
