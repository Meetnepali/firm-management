import { voucherNo, type Book, type VoucherRevision } from "@fm/domain";
import { useAccount, useSetVoucherAudited, useVoucher } from "@/shared/api";
import { formatDateTime } from "@/shared/lib/dates";
import { Button, Dialog } from "@/shared/ui";
import { useState } from "react";
import { messageOf } from "../errors";

const ACTION_LABEL: Record<VoucherRevision["action"], string> = {
  created: "Created",
  modified: "Modified",
  cancelled: "Cancelled",
  audited: "Marked as audited",
  "audit removed": "Audit mark removed",
};

/** Revision history of one voucher (voucher_revisions / audit_log), plus the audited tick. */
export function AuditDialog({ book, voucherId, onClose }: { book: Book; voucherId: string; onClose: () => void }) {
  const voucher = useVoucher(book, voucherId);
  const setAudited = useSetVoucherAudited();
  const party = useAccount(voucher?.lines[0]?.accountId)?.name;
  const [error, setError] = useState<string | null>(null);
  if (!voucher) return null;
  const toggle = () => {
    setError(null);
    setAudited.mutate({ id: voucher.id, audited: !voucher.audited }, { onError: (e) => setError(messageOf(e, "The audit mark could not be changed.")) });
  };

  return (
    <Dialog
      title={`Audit trail · ${voucherNo(voucher.series, voucher.number)}`}
      onClose={onClose}
      width={520}
      footer={
        <>
          {voucher.status === "posted" && (
            <Button size="lg" disabled={setAudited.isPending} onClick={toggle}>
              {voucher.audited ? "Remove audit mark" : "Mark as audited"}
            </Button>
          )}
          <Button size="lg" variant="primary" data-autofocus onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <p className="text-muted">
        {party ?? "Voucher"} · {voucher.status === "cancelled" ? "Cancelled" : voucher.audited ? "Audited" : "Not audited yet"} · version {voucher.version}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-debit">
          {error}
        </p>
      )}
      <table className="mt-3 w-full text-left">
        <thead>
          <tr className="text-[12px]/[normal] text-muted">
            <th scope="col" className="py-1.5 pr-3 font-semibold">
              When
            </th>
            <th scope="col" className="py-1.5 pr-3 font-semibold">
              What
            </th>
            <th scope="col" className="py-1.5 font-semibold">
              By
            </th>
          </tr>
        </thead>
        <tbody>
          {voucher.revisions.map((r, i) => (
            <tr key={i} className="border-t border-border">
              <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(r.at)}</td>
              <td className="py-2 pr-3">
                {ACTION_LABEL[r.action]}
                {r.note && <span className="text-muted"> · {r.note}</span>}
              </td>
              <td className="py-2 text-muted">{r.by}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
