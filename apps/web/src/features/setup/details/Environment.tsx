import { GST_STATES } from "@fm/gst";
import type { ReactNode } from "react";
import { useFirm, useLookups, useSeries } from "@/shared/api";
import { Card } from "@/shared/ui";
import { DetailShell } from "../components/DetailShell";
import { td, th } from "../components/MasterList";
import type { SetupItem } from "../data";

function Facts({ title, rows }: { title: string; rows: Array<[string, ReactNode]> }) {
  return (
    <Card as="section" aria-label={title} className="flex flex-col gap-3 p-5">
      <h2 className="text-[15px]/[normal] font-semibold text-text">{title}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[13px]/[normal]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium text-text tabular">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Environment Setting: the firm-level facts the app works from (read only; nothing here is a switch). */
export function Environment({ item }: { item: SetupItem }) {
  const firm = useFirm();
  const lookups = useLookups();
  const series = useSeries();
  const stateName = firm ? (GST_STATES[firm.stateCode] ?? firm.stateCode) : "";

  const numbers: Array<{ id: string; name: string; prefix: string; next: number }> = [
    { id: "cash", name: "Cash vouchers", prefix: lookups.books.cash.series, next: series.vouchers[lookups.books.cash.series] },
    { id: "bank", name: "Bank vouchers", prefix: lookups.books.bank.series, next: series.vouchers[lookups.books.bank.series] },
    ...series.invoices.sales.map((s) => ({ id: `sales-${s.prefix}`, name: "Sales invoices", prefix: s.prefix, next: s.next })),
    ...series.invoices.purchase.map((s) => ({ id: `purchase-${s.prefix}`, name: "Purchase invoices", prefix: s.prefix, next: s.next })),
  ];

  return (
    <DetailShell
      title={item.title}
      description="The firm facts the app works from"
      actions={<span className="rounded-full bg-bg px-2.5 py-1 text-[12px]/[normal] font-medium text-muted outline outline-1 -outline-offset-1 outline-border">Read only</span>}
    >
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <Facts
          title="Firm"
          rows={[
            ["Firm", firm?.name ?? "—"],
            ["Legal name", firm?.legalName ?? "—"],
            ["GSTIN", firm?.gstin ?? "—"],
            ["State", firm ? `${stateName} (${firm.stateCode})` : "—"],
            ["Financial year", firm?.fyLabel ?? "—"],
          ]}
        />
        <Card as="section" aria-label="Number series" className="flex flex-col overflow-hidden">
          <div className="flex flex-col gap-0.5 border-b border-border px-4 py-3">
            <h2 className="text-[15px]/[normal] font-semibold text-text">Number series</h2>
            <p className="text-[12px]/[normal] text-muted">The number the next document gets. Numbers are assigned when a document is saved.</p>
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-bg text-left">
                <th scope="col" className={`${th} w-full`}>Documents</th>
                <th scope="col" className={th}>Series</th>
                <th scope="col" className={`${th} text-right`}>Next number</th>
              </tr>
            </thead>
            <tbody>
              {numbers.map((n) => (
                <tr key={n.id} className="border-b border-border last:border-b-0">
                  <th scope="row" className={`${td} text-left font-medium`}>{n.name}</th>
                  <td className={`${td} tabular`}>{n.prefix}</td>
                  <td className={`${td} text-right tabular`}>{n.next}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <p className="text-[12px]/[normal] text-muted">Place of supply decides IGST or CGST + SGST from the firm&apos;s state. The working date is changed under Change Current Date.</p>
    </DetailShell>
  );
}
