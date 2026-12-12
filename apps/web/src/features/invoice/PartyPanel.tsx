import { formatIndian } from "@fm/money";
import type { Account, InvoiceKind } from "@fm/domain";
import { formatBalance } from "@/shared/lib/format";
import { Card } from "@/shared/ui";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex w-full items-start justify-between gap-3">
      <dt className="text-[13px]/[normal] text-muted">{label}</dt>
      <dd className="text-right text-[13px]/[normal] font-medium text-text">{value}</dd>
    </div>
  );
}

/** GSTIN, balance and credit terms of the chosen party (party_profiles + balance). */
export function PartyPanel({ kind, party }: { kind: InvoiceKind; party: Account | undefined }) {
  if (!party) {
    return (
      <Card className="flex w-full flex-col gap-2.5 p-[18px]">
        <h2 className="text-[15px]/[normal] font-semibold text-text">No party selected</h2>
        <p className="text-[13px]/[normal] text-muted">Choose the {kind === "sales" ? "customer" : "supplier"} to see GSTIN, balance and credit terms.</p>
      </Card>
    );
  }
  return (
    <Card className="flex w-full flex-col gap-2.5 p-[18px]">
      <h2 className="text-[15px]/[normal] font-semibold text-text">{party.shortName ?? party.name}</h2>
      <dl className="flex flex-col gap-2.5">
        <Row label="GSTIN" value={party.gstin ?? "Unregistered"} />
        <Row label="Balance" value={formatBalance(party.balance)} />
        <Row label="Credit days" value={String(party.creditDays ?? 0)} />
        <Row label="Credit limit" value={formatIndian(party.creditLimit ?? "0.00")} />
        <Row label="Payment terms" value={party.paymentTerms ?? "—"} />
      </dl>
    </Card>
  );
}
