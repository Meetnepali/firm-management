import { add, formatINR } from "@fm/money";
import { voucherNo, voucherTotal, type Book, type Voucher } from "@fm/domain";
import { useNavigate } from "@tanstack/react-router";
import { Plus, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccount, useAccountBalance, useAccounts, useCancelVoucher, useDeleteVoucher, useFirm, useNextVoucherNumber, useVouchers } from "@/shared/api";
import { DateField, Field, Select } from "@/shared/forms";
import { formatDate } from "@/shared/lib/dates";
import { formatBookBalance } from "@/shared/lib/format";
import { useSession } from "@/shared/session/store";
import { Button, Card, ConfirmDialog, notAvailable, Notice, useNotice } from "@/shared/ui";
import { useBook } from "./books";
import { AuditDialog } from "./components/AuditDialog";
import { PrintRegister } from "./components/PrintRegister";
import { downloadCsv } from "./csv";
import { messageOf } from "./errors";
import { ListToolbar, type ListAction } from "./list/ListToolbar";
import { VoucherTable } from "./list/VoucherTable";
import { REGISTER_HEAD, registerRows } from "./register";
import { useVoucherList, type ListFilter } from "./store";

type DialogState = { kind: "delete" | "cancel" | "audit"; id: string } | null;

const STUB_LABEL: Partial<Record<ListAction, string>> = {
  import: "Import",
  email: "Email",
  sms: "SMS",
  app: "Sending to the app",
};

/** 04 · Cash Entry (list): the same register serves the bank book. */
export function VoucherListPage({ book }: { book: Book }) {
  const cfg = useBook(book);
  const navigate = useNavigate();
  const workingDate = useSession((s) => s.workingDate);
  const vouchers = useVouchers(book);
  const accounts = useAccounts();
  const firm = useFirm();
  const storedFilter = useVoucherList((s) => s.filters[book]);
  const selectedId = useVoucherList((s) => s.selectedId[book]) ?? null;
  const { setFilter, select } = useVoucherList.getState();
  const cancelVoucher = useCancelVoucher();
  const deleteVoucher = useDeleteVoucher();
  const balance = useAccountBalance(cfg.bookAccountId);
  const nextNumber = useNextVoucherNumber(book);
  const bookAccount = useAccount(cfg.bookAccountId);
  const accountOf = (id: string | undefined) => accounts.find((a) => a.id === id);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, showNotice] = useNotice();

  const filter: ListFilter = useMemo(() => storedFilter ?? { from: workingDate, to: workingDate, type: "all" }, [storedFilter, workingDate]);
  const rangeError = filter.from > filter.to ? "From date is after To date" : null;

  const rows = useMemo(
    () =>
      vouchers
        .filter((v) => v.date >= filter.from && v.date <= filter.to && (filter.type === "all" || v.type === filter.type))
        .sort((a, b) => a.number - b.number),
    [vouchers, filter],
  );
  const selected = rows.find((v) => v.id === selectedId);
  const posted = rows.filter((v) => v.status === "posted");
  const cancelledCount = rows.length - posted.length;
  const totalOf = (type: Voucher["type"]) => add(...posted.filter((v) => v.type === type).map(voucherTotal));

  const dialogVoucher = dialog ? vouchers.find((v) => v.id === dialog.id) : undefined;
  const noOf = (v: Voucher) => voucherNo(v.series, v.number);

  const openForm = (search?: { id: string } | { copy: string }) => void navigate({ to: cfg.formPath, search });

  const modify = (v: Voucher) => {
    if (v.status === "cancelled") showNotice(`${noOf(v)} is cancelled and can no longer be modified`);
    else openForm({ id: v.id });
  };

  const exportCsv = () => {
    downloadCsv(`${cfg.registerName.toLowerCase().replace(/ /g, "-")}_${filter.from}_${filter.to}.csv`, [REGISTER_HEAD, ...registerRows(rows, cfg, accountOf, true)]);
    showNotice(`${rows.length} ${rows.length === 1 ? "voucher" : "vouchers"} exported`);
  };

  const onAction = (action: ListAction) => {
    if (action === "export") return exportCsv();
    if (action === "print") return window.print();
    const stub = STUB_LABEL[action];
    if (stub) return showNotice(notAvailable(stub));
    if (!selected) return showNotice("Select a voucher first");
    if (action === "modify") modify(selected);
    else if (action === "copy") openForm({ copy: selected.id });
    else if (action === "delete") setDialog({ kind: "delete", id: selected.id });
    else if (action === "cancel") {
      if (selected.status === "cancelled") showNotice(`${noOf(selected)} is already cancelled`);
      else setDialog({ kind: "cancel", id: selected.id });
    }
  };

  const hint = selected
    ? `${noOf(selected)} selected · ${accountOf(selected.lines[0]?.accountId)?.name ?? ""} · ${formatINR(voucherTotal(selected))}${selected.status === "cancelled" ? " · cancelled" : ""}`
    : "Select a voucher to modify, copy, delete or cancel";

  return (
    <div className="flex h-full min-h-[520px] flex-col gap-5 px-8 py-7">
      <header className="flex w-full shrink-0 items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">{cfg.title}</h1>
          <p className="truncate text-[14px]/[normal] text-muted">
            {book === "cash" ? "Cash" : "Bank"} payments and receipts · Book: {bookAccount?.name} · Current balance {formatBookBalance(balance)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <Button size="sm" icon={<Zap className="size-[15px]" aria-hidden />} onClick={() => void navigate({ to: cfg.quickPath })}>
            Quick entry
          </Button>
          <Button size="sm" variant="primary" icon={<Plus className="size-[15px]" aria-hidden />} onClick={() => openForm()}>
            Add {cfg.noun} entry
          </Button>
        </div>
      </header>

      <div className="flex w-full shrink-0 flex-wrap items-end gap-3">
        <Field wrap label="From date" className="w-40">
          <DateField aria-label="From date" value={filter.from} onChange={(from) => setFilter(book, { ...filter, from })} />
        </Field>
        <Field wrap label="To date" className="w-40">
          <DateField aria-label="To date" value={filter.to} onChange={(to) => setFilter(book, { ...filter, to })} />
        </Field>
        <Field wrap label="Voucher type" className="w-[150px]">
          <Select snapChevron value={filter.type} onChange={(e) => setFilter(book, { ...filter, type: e.target.value as ListFilter["type"] })}>
            <option value="all">All</option>
            <option value="payment">Payment</option>
            <option value="receipt">Receipt</option>
          </Select>
        </Field>
        {rangeError && (
          <p role="alert" className="pb-[9px] text-[13px]/[normal] text-debit">
            {rangeError}
          </p>
        )}
      </div>

      <Card as="section" aria-label={`${cfg.title} register`} className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        <ListToolbar hint={hint} onAction={onAction} />
        <VoucherTable
          cfg={cfg}
          accountOf={accountOf}
          rows={rows}
          selectedId={selected?.id ?? null}
          onSelect={(id) => select(book, id)}
          onOpen={(id) => {
            const v = rows.find((r) => r.id === id);
            if (v) modify(v);
          }}
          onAudit={(id) => {
            select(book, id);
            setDialog({ kind: "audit", id });
          }}
          onDeleteKey={(id) => setDialog({ kind: "delete", id })}
          emptyText={rangeError ?? `No ${filter.type === "all" ? "" : `${filter.type} `}vouchers between ${formatDate(filter.from)} and ${formatDate(filter.to)}`}
        />
        <footer className="flex w-full shrink-0 items-center justify-between gap-4 border-t border-border bg-bg px-4 py-3 text-[13px]/[normal]">
          <p className="text-muted">
            {rows.length} {rows.length === 1 ? "voucher" : "vouchers"}
            {cancelledCount > 0 && ` (${cancelledCount} cancelled)`} · Next voucher no. {voucherNo(cfg.series, nextNumber)}
          </p>
          <div className="flex items-center gap-6 font-semibold">
            <span className="text-credit">Receipts&nbsp; {formatINR(totalOf("receipt"))} Cr</span>
            <span className="text-debit">Payments&nbsp; {formatINR(totalOf("payment"))} Dr</span>
          </div>
        </footer>
      </Card>

      {dialog?.kind === "audit" && <AuditDialog book={book} voucherId={dialog.id} onClose={() => setDialog(null)} />}
      {dialog?.kind === "cancel" && dialogVoucher && (
        <ConfirmDialog
          title={`Cancel voucher ${noOf(dialogVoucher)}?`}
          confirmLabel="Cancel voucher"
          cancelLabel="Keep voucher"
          danger
          onClose={() => setDialog(null)}
          onConfirm={() => {
            cancelVoucher.mutate(dialogVoucher.id, {
              onSuccess: () => showNotice(`${noOf(dialogVoucher)} cancelled`),
              onError: (e) => showNotice(messageOf(e, "The voucher could not be cancelled")),
            });
            setDialog(null);
          }}
        >
          The voucher stays in the register marked as cancelled, keeps its number, and is left out of the totals and balances. This cannot be undone.
        </ConfirmDialog>
      )}
      {dialog?.kind === "delete" && dialogVoucher && (
        <ConfirmDialog
          title={`Delete voucher ${noOf(dialogVoucher)}?`}
          confirmLabel="Delete"
          cancelLabel="Keep voucher"
          danger
          onClose={() => setDialog(null)}
          onConfirm={() => {
            deleteVoucher.mutate(dialogVoucher.id, {
              onSuccess: () => {
                select(book, null);
                showNotice(`${noOf(dialogVoucher)} deleted`);
              },
              onError: (e) => showNotice(messageOf(e, "The voucher could not be deleted")),
            });
            setDialog(null);
          }}
        >
          This removes the voucher and its postings from the books; its number is not reused. Use Cancel instead to void it and keep the audit trail.
        </ConfirmDialog>
      )}
      <PrintRegister rows={rows} book={cfg} filter={filter} firm={firm} accountOf={accountOf} receipts={formatINR(totalOf("receipt"))} payments={formatINR(totalOf("payment"))} />
      <Notice notice={notice} />
    </div>
  );
}
