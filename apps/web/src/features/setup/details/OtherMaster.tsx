import { ACCOUNT_GROUPS } from "@fm/domain";
import { GST_STATES } from "@fm/gst";
import type { ReactNode } from "react";
import { useAccounts, useLookups, useProducts } from "@/shared/api";
import { Card } from "@/shared/ui";
import { DetailShell } from "../components/DetailShell";
import { td, th } from "../components/MasterList";
import type { SetupItem } from "../data";

function ListCard({ title, note, columns, children }: { title: string; note: string; columns: Array<{ label: string; right?: boolean }>; children: ReactNode }) {
  return (
    <Card as="section" aria-label={title} className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex flex-col gap-0.5 border-b border-border px-4 py-3">
        <h2 className="text-[14px]/[normal] font-semibold text-text">{title}</h2>
        <p className="text-[12px]/[normal] text-muted">{note}</p>
      </div>
      <div className="max-h-[360px] overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0">
            <tr className="border-b border-border bg-bg text-left">
              {columns.map((c) => (
                <th key={c.label} scope="col" className={`${th} ${c.right ? "text-right" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </Card>
  );
}

const row = "border-b border-border last:border-b-0";

/** Other Master: the reference lists the books use. They are read only: they are fixed by the accounting rules, not entered by the user. */
export function OtherMaster({ item }: { item: SetupItem }) {
  const accounts = useAccounts();
  const products = useProducts();
  const lookups = useLookups();
  const count = (group: string) => accounts.filter((a) => a.group === group).length;

  return (
    <DetailShell title={item.title} description="Reference lists used by the books. Read only: these lists are fixed by the accounting rules.">
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <ListCard title="Account groups" note="Where an account sits in the final accounts" columns={[{ label: "Group" }, { label: "Nature" }, { label: "Accounts", right: true }]}>
          {ACCOUNT_GROUPS.map((g) => (
            <tr key={g.id} className={row}>
              <th scope="row" className={`${td} text-left font-medium`}>{g.label}</th>
              <td className={`${td} text-muted capitalize`}>{g.nature}</td>
              <td className={`${td} text-right tabular`}>{count(g.id)}</td>
            </tr>
          ))}
        </ListCard>
        <div className="flex min-w-0 flex-col gap-4">
          <ListCard title="Units" note="Units a product can be measured in" columns={[{ label: "Unit" }, { label: "Short form" }]}>
            {lookups.units.map((u) => (
              <tr key={u.name} className={row}>
                <th scope="row" className={`${td} text-left font-medium`}>{u.name}</th>
                <td className={td}>{u.short}</td>
              </tr>
            ))}
          </ListCard>
          <ListCard title="Product groups" note="Groups of the product master" columns={[{ label: "Group" }, { label: "Products", right: true }]}>
            {lookups.productGroups.map((g) => (
              <tr key={g.id} className={row}>
                <th scope="row" className={`${td} text-left font-medium`}>{g.label}</th>
                <td className={`${td} text-right tabular`}>{products.filter((p) => p.groupId === g.id).length}</td>
              </tr>
            ))}
          </ListCard>
        </div>
        <ListCard title="GST states" note="State codes used on GSTINs and for the place of supply" columns={[{ label: "Code" }, { label: "State" }]}>
          {Object.entries(GST_STATES).map(([code, name]) => (
            <tr key={code} className={row}>
              <td className={`${td} tabular`}>{code}</td>
              <th scope="row" className={`${td} text-left font-medium`}>{name}</th>
            </tr>
          ))}
        </ListCard>
      </div>
    </DetailShell>
  );
}
