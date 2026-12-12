import { Link } from "@tanstack/react-router";
import { BookOpen, Maximize2, X } from "lucide-react";
import type { StockFacts } from "@fm/domain";
import { dec, isNegative } from "@fm/money";
import { formatDate } from "@/shared/lib/dates";
import { Button, buttonClass, cn, focusRing, Notice, notAvailable, useNotice } from "@/shared/ui";
import { costBuildUp, fmtPct, fmtQty, fullName, inwardLabel, monthShort, movementSummary, outwardLabel, productMetrics, rupee } from "../calc";
import type { Product } from "../calc";
import { productPath } from "../paths";

const HEADING = "text-[11px]/[normal] font-semibold tracking-[0.6px] text-muted uppercase";
const MINUS = "−";
const BAR_HEIGHT = 50;

function Economics({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-[3px] rounded-lg p-2.5 outline outline-1 -outline-offset-1 outline-border", positive ? "bg-credit-soft" : "bg-surface")}>
      <div className="text-[11px]/[normal] whitespace-nowrap text-muted">{label}</div>
      <div className={cn("text-[14px]/[normal] font-semibold whitespace-nowrap", positive ? "text-credit" : "text-text")}>{value}</div>
    </div>
  );
}

/** Cost card of 10b: unit economics, cost build-up, movement and a 6-month cost vs sale rate strip for one product. */
export function CostCard({ facts, product, onClose }: { facts: StockFacts; product: Product; onClose: () => void }) {
  const [notice, notify] = useNotice();
  const metrics = productMetrics(product);
  const build = costBuildUp(product);
  const movement = movementSummary(product);
  const months = product.rateHistory.slice(-6);
  const hasSale = months.some((m) => m.saleRate !== undefined);
  const peak = months.reduce((max, m) => Math.max(max, Number(m.saleRate ?? 0), Number(m.landedCost)), 0) || 1;
  const height = (v: string) => Math.max(2, Math.round((Number(v) / peak) * BAR_HEIGHT));
  const margin = metrics.marginPerUnit !== null && metrics.marginPct !== null ? `${rupee(metrics.marginPerUnit)} · ${fmtPct(metrics.marginPct)}` : "—";

  return (
    <aside data-print-keep aria-label={`Cost card: ${fullName(facts, product)}`} className="flex w-full shrink-0 flex-col gap-4 border-t border-border bg-[#FBFCFD] p-5 @4xl:w-[380px] @4xl:border-t-0 @4xl:border-l">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-[3px]">
          <h2 className="text-[16px]/[normal] font-semibold text-text">{fullName(facts, product)}</h2>
          <p className="text-[12px]/[normal] text-muted">{[product.gradeNo !== undefined ? `Grade ${product.gradeNo}` : null, `HSN ${product.hsn}`, `Unit ${product.unit}`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 text-muted">
          <Link to={productPath(product.id)} aria-label="Open full view" title="Open full view" className={cn("rounded-sm hover:text-text", focusRing)}>
            <Maximize2 size={16} aria-hidden />
          </Link>
          <button type="button" aria-label="Close cost card" title="Close" onClick={onClose} className={cn("cursor-pointer rounded-sm hover:text-text", focusRing)}>
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <Economics label={`Landed cost / ${product.unit}`} value={rupee(metrics.landedCost)} />
        <Economics label={`Sale rate / ${product.unit}`} value={metrics.saleRate === null ? "—" : rupee(metrics.saleRate)} />
        <Economics label={`Margin / ${product.unit}`} value={margin} positive={metrics.marginPerUnit !== null && dec(metrics.marginPerUnit).greaterThan(0)} />
      </div>

      <section className="flex flex-col gap-2">
        <h3 className={HEADING}>Cost build-up per {product.unit}</h3>
        <div aria-hidden className="flex h-2.5 overflow-hidden rounded-[5px]">
          {build.heads
            .filter((h) => h.share !== null)
            .map((h) => (
              <div key={h.head.id} style={{ width: `${h.share}%`, background: h.head.colour }} />
            ))}
        </div>
        <ul className="flex flex-col gap-2">
          {build.heads.map((h) => (
            <li key={h.head.id} className="flex items-center gap-2 text-[12px]/[normal]">
              <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: h.head.colour }} />
              <span className="text-text">{h.label}</span>
              <span className="text-muted tabular">{h.share === null ? "credit" : `${h.share}%`}</span>
              <span className={cn("w-[60px] text-right font-semibold tabular", isNegative(h.cost) ? "text-credit" : "text-text")}>{isNegative(h.cost) ? `${MINUS}${rupee(dec(h.cost).abs().toFixed(2))}` : rupee(h.cost)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className={HEADING}>
          Movement · {formatDate(facts.period.from).slice(0, 5)} – {formatDate(facts.period.to)}
        </h3>
        <dl className="flex gap-1.5">
          {[
            { label: "Opening", value: movement.opening, tone: "text-text" },
            { label: inwardLabel(product), value: movement.inward, tone: "text-credit" },
            { label: outwardLabel(product), value: movement.outward, tone: "text-debit" },
            { label: "Closing", value: movement.closing, tone: "text-text" },
          ].map((m) => (
            <div key={m.label} className="flex min-w-0 flex-1 flex-col gap-0.5">
              <dt className="text-[11px]/[normal] text-muted">{m.label}</dt>
              <dd className={cn("text-[13px]/[normal] font-semibold tabular", m.tone)}>{fmtQty(m.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className={HEADING}>{hasSale ? "Cost vs sale rate" : "Landed cost"} · last 6 months</h3>
        <ul className="flex h-[70px] items-end gap-2.5" aria-label={`${hasSale ? "Landed cost and sale rate" : "Landed cost"} per ${product.unit}, last 6 months`}>
          {months.map((m) => (
            <li key={m.month} className="flex flex-1 flex-col items-center gap-1" title={`${monthShort(m.month)}: cost ${rupee(m.landedCost)}${m.saleRate ? `, sale ${rupee(m.saleRate)}` : ""}`}>
              <span aria-hidden className="flex items-end gap-[3px]">
                <span className="w-3 rounded-t-[3px] bg-primary" style={{ height: height(m.landedCost) }} />
                {m.saleRate !== undefined && <span className="w-3 rounded-t-[3px] bg-[#C7D7FE]" style={{ height: height(m.saleRate) }} />}
              </span>
              <span className="text-[11px]/[normal] text-muted">{monthShort(m.month)}</span>
              <span className="sr-only">
                cost {rupee(m.landedCost)}
                {m.saleRate ? `, sale rate ${rupee(m.saleRate)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button size="xs" className="flex-1" icon={<BookOpen size={14} aria-hidden />} onClick={() => notify(notAvailable("The stock ledger"))}>
            Stock ledger
          </Button>
          <Link to={productPath(product.id)} className={buttonClass({ variant: "primary", size: "xs", className: "flex-1" })}>
            <Maximize2 size={14} aria-hidden />
            Open full view
          </Link>
        </div>
        <Notice variant="inline" notice={notice} />
      </div>
    </aside>
  );
}
