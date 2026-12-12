import { Card, cn } from "@/shared/ui";

export interface TotalItem {
  label: string;
  value: string;
  tone?: "credit" | "debit";
}

/** White bar of labelled totals under the entry grid (designs 05 and 06). */
export function TotalsBar({ items }: { items: TotalItem[] }) {
  return (
    <Card as="dl" className="flex w-full shrink-0 items-center gap-3 px-5 py-4">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-1 flex-col gap-1">
          <dt className="text-[12px]/[normal] text-muted">{item.label}</dt>
          <dd className={cn("truncate text-[16px]/[normal] font-semibold", item.tone === "credit" ? "text-credit" : item.tone === "debit" ? "text-debit" : "text-text")}>
            {item.value}
          </dd>
        </div>
      ))}
    </Card>
  );
}
