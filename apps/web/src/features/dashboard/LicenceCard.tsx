import { formatDate } from "@/shared/lib/dates";
import { Card } from "@/shared/ui";
import type { Licence } from "@fm/domain";

export function LicenceCard({ licence }: { licence: Licence }) {
  const rows: Array<[string, string]> = [
    ["Licence no.", licence.licenceNo],
    ["Activated", formatDate(licence.activatedOn)],
    ["Subscription valid till", formatDate(licence.validTill)],
  ];
  return (
    <Card className="flex w-full shrink-0 flex-col gap-2 p-[18px]">
      <h2 className="text-[15px]/[normal] font-semibold text-text">Software registration</h2>
      <dl className="flex flex-col gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-[13px]/[normal] text-muted">{label}</dt>
            <dd className="text-[13px]/[normal] font-medium text-text">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
