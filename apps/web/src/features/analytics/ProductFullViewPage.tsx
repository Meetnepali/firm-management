import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Calendar, Download, Printer, Scale, SlidersHorizontal } from "lucide-react";
import type { StockFacts } from "@fm/domain";
import { useStockFacts } from "@/shared/api";
import { dec, isNegative, sub } from "@fm/money";
import { formatDate } from "@/shared/lib/dates";
import { Button, buttonClass, Card, chipClass, cn, focusRing, Notice, notAvailable, useNotice } from "@/shared/ui";
import { daysOfCover, familyOf, fmtPct, fmtQty, fullName, gradesOf, inwardLabel, marginRank, monthlyMovement, monthLong, outwardLabel, productMetrics, resolveProduct, rupee } from "./calc";
import type { Product } from "./calc";
import { downloadCsv } from "./csv";
import { CostBuildUpPanel } from "./components/CostBuildUpPanel";
import { CostVsSalePanel } from "./components/CostVsSalePanel";
import { MonthlyMovementPanel } from "./components/MonthlyMovementPanel";
import { TopPartiesPanel } from "./components/TopPartiesPanel";
import { PrintStyles } from "./components/PrintStyles";
import { KpiTile } from "./components/ui";
import { MATERIALS_PATH, productPath, STOCK_ANALYTICS_PATH } from "./paths";
import { useAnalytics } from "./store";

const CRUMB = cn("rounded-sm text-[12px]/[normal] font-medium text-primary hover:underline", focusRing);
const ORDINALS = ["", "Best", "2nd", "3rd"];

/** 10c · everything about one product (or one grade of it). */
export function ProductFullViewPage({ productId }: { productId: string }) {
  const facts = useStockFacts();
  const product = resolveProduct(facts, productId);
  return product ? <FullView facts={facts} product={product} /> : <NotFound productId={productId} />;
}

function NotFound({ productId }: { productId: string }) {
  return (
    <div className="flex min-h-full flex-col gap-[18px] p-7">
      <header className="flex flex-col gap-1">
        <h1 className="text-[24px]/[normal] font-semibold text-text">Product not found</h1>
        <p className="text-[14px]/[normal] text-muted">There is no product “{productId}” in the stock analysis.</p>
      </header>
      <Card className="flex flex-col items-start gap-3 p-6">
        <p className="text-[13px]/[normal] text-muted">It may have been renamed or removed. Pick a product from the material analysis.</p>
        <Link to={MATERIALS_PATH} className={buttonClass({ variant: "primary", size: "sm" })}>
          <ArrowLeft size={15} aria-hidden />
          Back to Material analysis
        </Link>
      </Card>
    </div>
  );
}

function costHint(product: Product, landed: string): { text: string; tone: string } {
  const previous = product.rateHistory.at(-2);
  if (!previous) return { text: "Weighted average", tone: "text-muted" };
  const diff = sub(landed, previous.landedCost);
  const month = monthLong(previous.month);
  if (dec(diff).isZero()) return { text: `No change vs ${month}`, tone: "text-muted" };
  return isNegative(diff) ? { text: `▼ ${rupee(dec(diff).abs().toFixed(2))} vs ${month}`, tone: "text-credit" } : { text: `▲ ${rupee(diff)} vs ${month}`, tone: "text-debit" };
}

function FullView({ facts, product }: { facts: StockFacts; product: Product }) {
  const navigate = useNavigate();
  const setTab = useAnalytics((s) => s.setTab);
  const [notice, notify] = useNotice();
  const family = familyOf(facts, product);
  const grades = family ? gradesOf(facts, family.id) : [];
  const metrics = productMetrics(product);
  const cost = costHint(product, metrics.landedCost);
  const rank = marginRank(facts, product);
  const cover = daysOfCover(product, facts.period.to);
  const hasMargin = metrics.marginPerUnit !== null && metrics.marginPct !== null;
  const positiveMargin = hasMargin && dec(metrics.marginPerUnit ?? 0).greaterThan(0);
  const negative = dec(metrics.closingQty).isNegative();
  const exportCsv = () =>
    downloadCsv(`${product.id}-monthly-movement.csv`, [
      ["Month", "Opening", inwardLabel(product), outwardLabel(product), "Closing", "Avg cost", "Sale rate"],
      ...monthlyMovement(product, facts.period.to).map((m) => [m.month, m.opening, m.inward, m.outward, m.closing, m.landedCost ?? "", m.saleRate ?? ""]),
    ]);
  const usage = product.outwardType === "sales" ? "sales" : "consumption";

  return (
    <div data-analytics-print className="@container flex min-h-full flex-col gap-[18px] p-7">
      <PrintStyles />
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5">
            <Link to={MATERIALS_PATH} aria-label="Back to Material analysis" title="Back to Material analysis" className={cn("rounded-sm text-primary", focusRing)}>
              <ArrowLeft size={14} aria-hidden />
            </Link>
            <Link to={STOCK_ANALYTICS_PATH} onClick={() => setTab("report")} className={CRUMB}>
              Stock Analytics
            </Link>
            <span aria-hidden className="text-[12px]/[normal] text-muted">
              /
            </span>
            <Link to={MATERIALS_PATH} className={CRUMB}>
              Material analysis
            </Link>
            <span aria-hidden className="text-[12px]/[normal] text-muted">
              /
            </span>
            <span aria-current="page" className="text-[12px]/[normal] text-muted">
              {family?.name ?? product.name}
            </span>
          </nav>
          <h1 className="text-[24px]/[normal] font-semibold text-text">{fullName(facts, product)}</h1>
          <p className="text-[14px]/[normal] text-muted">{[product.gradeNo !== undefined ? `Grade ${product.gradeNo}` : null, `HSN ${product.hsn}`, `Unit ${product.unit}`, product.description].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Notice variant="inline" notice={notice} />
          <Button size="sm" icon={<BookOpen size={15} />} onClick={() => notify(notAvailable("The stock ledger"))}>
            Stock ledger
          </Button>
          <Button size="sm" icon={<Download size={15} />} onClick={exportCsv}>
            Export
          </Button>
          {/* Icon only: a labelled button would wrap the header row and move everything below it. */}
          <Button size="sm" className="px-2.5" icon={<Printer size={15} />} aria-label="Print" title="Print" onClick={() => window.print()} />
          <Button size="sm" variant="primary" icon={<SlidersHorizontal size={15} />} onClick={() => notify(notAvailable("Editing cost heads"))}>
            Edit cost heads
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        {grades.length > 0 && (
          <>
            <span id="grade-label" className="text-[12px]/[normal] font-medium text-muted">
              Grade
            </span>
            <div role="group" aria-labelledby="grade-label" className="flex flex-wrap gap-1 rounded-[10px] bg-[#EEF0F3] p-1">
              {grades.map((g) => {
                const current = g.id === product.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={current}
                    onClick={() => !current && void navigate({ to: productPath(g.id), replace: true })}
                    className={cn("flex cursor-pointer items-center gap-2 rounded-[7px] px-3.5 py-1.5 text-[13px]/[normal]", focusRing, current ? "bg-surface font-semibold text-text shadow-[0_1px_2px_#1018281A]" : "font-medium text-muted hover:text-text")}
                  >
                    <span aria-hidden className={cn("flex size-[18px] items-center justify-center rounded-full text-[10px]/[normal] font-semibold text-white", current ? "bg-primary" : "bg-[#D0D5DD]")}>
                      {g.gradeNo}
                    </span>
                    {g.name}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="flex-1" />
        <span className={chipClass()}>
          <Calendar size={14} aria-hidden className="text-muted" />
          {formatDate(facts.period.from)} – {formatDate(facts.period.to)}
        </span>
        <span className={chipClass()}>
          <Scale size={14} aria-hidden className="text-muted" />
          Valuation: Weighted avg.
        </span>
      </div>

      <div className="flex shrink-0 flex-wrap gap-3">
        <KpiTile label={`Landed cost / ${product.unit}`} value={rupee(metrics.landedCost)} hint={cost.text} hintClass={cost.tone} />
        <KpiTile
          label={`Sale rate / ${product.unit}`}
          value={metrics.saleRate === null ? "—" : rupee(metrics.saleRate)}
          hint={product.lastSale ? `Last sale ${product.lastSale.voucherNo} · ${formatDate(product.lastSale.date)}` : "Not sold · consumed in production"}
        />
        <KpiTile
          label={`Margin / ${product.unit}`}
          value={hasMargin ? `${rupee(metrics.marginPerUnit ?? "0")} · ${fmtPct(metrics.marginPct ?? "0")}` : "—"}
          hint={!hasMargin ? "Raw material, not sold" : rank ? `${ORDINALS[rank.rank] ?? `${rank.rank}th`} of the ${rank.of} grades` : product.kind === "by-product" ? "Sold at its realisable value" : "On the sale rate"}
          className={positiveMargin ? "bg-credit-soft" : undefined}
          valueClass={positiveMargin ? "text-credit" : "text-text"}
          hintClass={positiveMargin ? "text-credit" : "text-muted"}
        />
        <KpiTile
          label="Closing stock"
          value={`${fmtQty(metrics.closingQty)} ${product.unit}`}
          valueClass={negative ? "text-debit" : "text-text"}
          hint={negative ? `${product.outwardType === "sales" ? "Sold" : "Consumed"} more than on hand` : cover === null ? `No ${usage} this month` : `≈ ${cover} ${cover === 1 ? "day" : "days"} of ${usage}`}
          hintClass={negative ? "text-debit" : cover !== null && cover < 7 ? "text-[#B54708]" : "text-muted"}
        />
        <KpiTile label="Stock value" value={rupee(metrics.stockValue)} hint="At landed cost" />
      </div>

      <div className="flex flex-col gap-4 @4xl:flex-row">
        <CostBuildUpPanel product={product} />
        <CostVsSalePanel facts={facts} product={product} />
      </div>

      <div className="flex flex-1 flex-col gap-4 @4xl:flex-row">
        <MonthlyMovementPanel key={product.id} facts={facts} product={product} />
        <TopPartiesPanel product={product} />
      </div>
    </div>
  );
}
