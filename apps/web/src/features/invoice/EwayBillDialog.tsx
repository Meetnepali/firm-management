import { Check } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { DateField, Field, fieldBox, NumberInput, Select, TextInput, TimeField } from "@/shared/forms";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Dialog, DialogClose, DialogDescription, DialogTitle } from "@/shared/ui";
import type { EwayBill } from "@fm/domain";
import { useLookups } from "@/shared/api";
import { STATE_OPTIONS } from "./draft";

interface EwayBillDialogProps {
  /** e.g. "Invoice AD / 209 · Frigorifico Allana Pvt. Ltd." */
  subtitle: string;
  initial: EwayBill;
  onSave: (eway: EwayBill) => void;
  /** Close without keeping changes. */
  onClose: () => void;
}

function Section({ children }: { children: ReactNode }) {
  return <h3 className="text-[12px]/[normal] font-semibold tracking-[0.6px] text-muted uppercase">{children}</h3>;
}

/** Design 08: transport details for the e-way bill of an invoice (eway_bills). */
export function EwayBillDialog({ subtitle, initial, onSave, onClose }: EwayBillDialogProps) {
  const { eway, transporters } = useLookups();
  const [form, setForm] = useState<EwayBill>(initial);
  const latest = useRef(form);
  latest.current = form;
  const set = <K extends keyof EwayBill>(key: K, value: EwayBill[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = () => {
    // Commit a field that is still being typed (date / time boxes commit on blur).
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setTimeout(() => onSave(latest.current));
  };
  useHotkeys({ F2: save });

  return (
    <Dialog
      onClose={onClose}
      width={640}
      dismissOnBackdrop={false}
      className="overflow-hidden rounded-xl shadow-[0px_16px_40px_#10182833] open:flex open:max-h-[calc(100vh-32px)] open:flex-col"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-border px-6 py-[18px]">
        <div className="flex flex-col gap-0.5">
          <DialogTitle className="text-[18px]/[normal] font-semibold text-text">E-Way Bill</DialogTitle>
          <DialogDescription className="text-[13px]/[normal] text-muted">{subtitle}</DialogDescription>
        </div>
        <DialogClose strong />
      </header>

      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
          <Section>From address (other than company address)</Section>
          <Field label="Address">
            <Select data-autofocus value={form.fromAddress} onChange={(e) => set("fromAddress", e.target.value)}>
              {eway.fromAddresses.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </Select>
          </Field>

          <Section>Transport detail</Section>
          <div className="flex gap-3.5">
            <Field label="Transport name" className="flex-1">
              <Select
                value={form.transporterId}
                onChange={(e) => {
                  const t = transporters.find((x) => x.id === e.target.value);
                  setForm((f) => ({ ...f, transporterId: e.target.value, transportId: t?.transporterId ?? "" }));
                }}
              >
                <option value="">Select transporter…</option>
                {transporters.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Transport ID" className="flex-1">
              <TextInput value={form.transportId} maxLength={15} onChange={(e) => set("transportId", e.target.value.toUpperCase())} />
            </Field>
          </div>

          <div className="flex gap-3.5">
            <Field label="Trans. mode" className="flex-1">
              <Select value={form.mode} onChange={(e) => set("mode", e.target.value)}>
                {eway.transportModes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            </Field>
            <Field label="Distance (km)" className="flex-1">
              <span className={fieldBox}>
                <NumberInput
                  className="min-w-0 flex-1 bg-transparent text-left! text-[13px]/[normal] text-text outline-none"
                  minDecimals={2}
                  maxDecimals={2}
                  value={form.distanceKm}
                  onChange={(v) => set("distanceKm", v)}
                />
              </span>
            </Field>
            <Field label="Vehicle type" className="flex-1">
              <Select value={form.vehicleType} onChange={(e) => set("vehicleType", e.target.value)}>
                {eway.vehicleTypes.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="flex gap-3.5">
            <Field label="Vehicle no. (i)" className="flex-1">
              <TextInput value={form.vehicleNo1} onChange={(e) => set("vehicleNo1", e.target.value.toUpperCase())} />
            </Field>
            <Field label="Vehicle no. (ii)" className="flex-1">
              <TextInput value={form.vehicleNo2} onChange={(e) => set("vehicleNo2", e.target.value.toUpperCase())} />
            </Field>
          </div>

          <div className="flex gap-3.5">
            <Field label="Trans. doc no. (L.R. no.)" className="flex-1">
              <TextInput value={form.lrNo} onChange={(e) => set("lrNo", e.target.value)} />
            </Field>
            <Field label="Trans. date" className="flex-1">
              <DateField variant="invoice" revertInvalid value={form.transDate} onChange={(v) => set("transDate", v)} />
            </Field>
          </div>

          <div className="flex gap-3.5">
            <Field label="Preparation date" className="flex-1">
              <DateField variant="invoice" revertInvalid value={form.preparationDate} onChange={(v) => set("preparationDate", v)} />
            </Field>
            <Field label="Time" className="flex-1">
              <TimeField aria-label="Preparation time" value={form.preparationTime} onChange={(v) => set("preparationTime", v)} />
            </Field>
            <Field label="Removal date" className="flex-1">
              <DateField variant="invoice" revertInvalid value={form.removalDate} onChange={(v) => set("removalDate", v)} />
            </Field>
            <Field label="Time" className="flex-1">
              <TimeField aria-label="Removal time" value={form.removalTime} onChange={(v) => set("removalTime", v)} />
            </Field>
          </div>

          <div className="flex gap-3.5">
            <Field label="Dispatch state" className="flex-1">
              <Select value={form.dispatchState} onChange={(e) => set("dispatchState", e.target.value)}>
                {STATE_OPTIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ship to state" className="flex-1">
              <Select value={form.shipToState} onChange={(e) => set("shipToState", e.target.value)}>
                {STATE_OPTIONS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Transaction type" className="flex-1">
              <Select value={form.transactionType} onChange={(e) => set("transactionType", e.target.value)}>
                {eway.transactionTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>

        <footer className="flex shrink-0 justify-end gap-2.5 border-t border-border bg-bg px-6 py-4">
          <Button size="lg" onClick={onClose}>
            Close
          </Button>
          <Button size="lg" variant="primary" type="submit" aria-keyshortcuts="F2" icon={<Check aria-hidden className="size-[15px]" />}>
            <span>
              Save<span className="ml-1">F2</span>
            </span>
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
