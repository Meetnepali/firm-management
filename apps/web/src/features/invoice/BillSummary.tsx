import { formatINR, formatIndian, isZero } from "@fm/money";
import { Check, IndianRupee, Paperclip, Printer } from "lucide-react";
import type { RefObject } from "react";
import { Button, Card } from "@/shared/ui";
import type { ComputedInvoice } from "@fm/domain";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex w-full items-start justify-between gap-3">
      <dt className="text-[13px]/[normal] text-muted">{label}</dt>
      <dd className="text-[13px]/[normal] text-text">{value}</dd>
    </div>
  );
}

interface BillSummaryProps {
  computed: ComputedInvoice;
  saveRef: RefObject<HTMLButtonElement | null>;
  onSave: () => void;
  onPrint: () => void;
  /** Cancelled invoices cannot be saved again. */
  readOnly?: boolean;
  onStub: (what: string) => void;
}

/** Live totals of the invoice plus the save / print actions. */
export function BillSummary({ computed, saveRef, onSave, onPrint, readOnly, onStub }: BillSummaryProps) {
  return (
    <Card className="flex w-full flex-1 flex-col gap-2.5 p-[18px]">
      <h2 className="text-[15px]/[normal] font-semibold text-text">Bill summary</h2>
      <dl data-bill-summary className="flex flex-col gap-2.5">
        <Row label="Sub total" value={formatIndian(computed.subTotal)} />
        {computed.charges.map((c) => (
          <Row key={c.row.id} label={c.account.summaryLabel} value={`${c.row.sign === "-" && !isZero(c.amount) ? "−" : ""}${formatIndian(c.amount)}`} />
        ))}
        {computed.taxes.map((t) => (
          <Row key={t.id} label={t.label} value={formatIndian(t.amount)} />
        ))}
        <Row label="Round off" value={formatIndian(computed.roundOff)} />
      </dl>
      <div className="h-px w-full shrink-0 bg-border" />
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-[14px]/[normal] font-semibold text-text">Bill amount</span>
        <output data-bill-amount aria-live="polite" className="text-[20px]/[normal] font-bold text-primary">
          {formatINR(computed.billAmount)}
        </output>
      </div>
      <p data-amount-words className="w-full text-[12px]/[normal] text-muted">
        {computed.words}
      </p>
      <div className="min-h-4 flex-1" />
      <div className="flex w-full gap-2">
        <Button size="sm" className="flex-1 px-1.5!" icon={<IndianRupee aria-hidden className="size-[15px]" />} onClick={() => onStub("Payment detail")}>
          Payment detail
        </Button>
        <Button size="sm" className="flex-1" icon={<Paperclip aria-hidden className="size-[15px]" />} onClick={() => onStub("Attaching files")}>
          Attach
        </Button>
      </div>
      <div className="flex w-full gap-2">
        <Button size="sm" className="flex-1" icon={<Printer aria-hidden className="size-[15px]" />} aria-keyshortcuts="F11" onClick={onPrint}>
          <span>
            Print<span className="ml-1">F11</span>
          </span>
        </Button>
        <Button ref={saveRef} size="sm" variant="primary" className="flex-1" icon={<Check aria-hidden className="size-[15px]" />} aria-keyshortcuts="F2" disabled={readOnly} onClick={onSave}>
          <span>
            Save<span className="ml-1">F2</span>
          </span>
        </Button>
      </div>
    </Card>
  );
}
