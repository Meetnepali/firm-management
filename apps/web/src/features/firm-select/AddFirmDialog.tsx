import { validateNewFirm, type Firm } from "@fm/domain";
import { isValidGstin, stateNameOf } from "@fm/gst";
import { useRef, useState, type FormEvent } from "react";
import { isApiError, useCreateFirm, useFirms } from "@/shared/api";
import { Field, inputClass, TextInput } from "@/shared/forms";
import { Button, cn, Dialog, DialogTitle } from "@/shared/ui";

const FY_OPTIONS = ["FY 2026–27", "FY 2025–26", "FY 2027–28"];

interface Errors {
  name?: string;
  gstin?: string;
}

export function AddFirmDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (firm: Firm) => void }) {
  const firms = useFirms();
  const createFirm = useCreateFirm();
  const nameRef = useRef<HTMLInputElement>(null);
  const gstinRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [fyLabel, setFyLabel] = useState(FY_OPTIONS[0] ?? "");
  const [errors, setErrors] = useState<Errors>({});
  /** A failure that belongs to neither field. */
  const [failure, setFailure] = useState<string | null>(null);

  const show = (found: Errors): boolean => {
    setErrors(found);
    if (found.name) nameRef.current?.focus();
    else if (found.gstin) gstinRef.current?.focus();
    return !!(found.name || found.gstin);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (createFirm.isPending) return;
    setFailure(null);
    const cleanName = name.trim().replace(/\s+/g, " ");
    // The server applies the same rule; checking against the loaded list first answers without a round trip.
    const found = validateNewFirm({ name: cleanName, gstin }, firms);
    if (show({ name: found.name, gstin: found.gstin })) return;
    try {
      onAdded(await createFirm.mutateAsync({ name: cleanName, gstin, fyLabel }));
      onClose();
    } catch (error) {
      const fields = isApiError(error) ? error.fields : undefined;
      if (!show({ name: fields?.name, gstin: fields?.gstin })) setFailure(error instanceof Error ? error.message : "The firm could not be added. Try again.");
    }
  };

  const gstinValid = isValidGstin(gstin);

  return (
    <Dialog onClose={onClose} width={420} className="rounded-xl outline outline-1 -outline-offset-1 outline-border">
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-1">
          <DialogTitle className="text-[18px]/[normal] font-semibold text-text">Add new firm</DialogTitle>
          <p className="text-[13px]/[normal] text-muted">The firm starts with empty books. It is kept in this browser only.</p>
        </div>

        <Field size="md" label="Firm name" error={errors.name}>
          <TextInput
            ref={nameRef}
            size="lg"
            data-autofocus
            autoComplete="off"
            maxLength={60}
            placeholder="e.g. Shree Traders"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ gstin: prev.gstin }));
            }}
          />
        </Field>

        <Field
          size="md"
          label="GSTIN"
          error={errors.gstin}
          hint={<span className={cn(gstinValid && "text-credit")}>{gstinValid ? `Valid GSTIN · ${stateNameOf(gstin) ?? "India"}` : `${gstin.length}/15 characters`}</span>}
        >
          <TextInput
            ref={gstinRef}
            size="lg"
            autoComplete="off"
            spellCheck={false}
            maxLength={15}
            placeholder="24ACAFA9729Q1ZV"
            value={gstin}
            onChange={(e) => {
              setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""));
              if (errors.gstin) setErrors((prev) => ({ name: prev.name }));
            }}
            className="tabular tracking-wide"
          />
        </Field>

        <Field size="md" wrap label="Financial year">
          <select value={fyLabel} onChange={(e) => setFyLabel(e.target.value)} className={cn("w-full", inputClass("lg"))}>
            {FY_OPTIONS.map((fy) => (
              <option key={fy} value={fy}>
                {fy}
              </option>
            ))}
          </select>
        </Field>

        {failure && (
          <p role="alert" className="rounded-lg bg-debit-soft px-3 py-2 text-[12px]/[normal] text-debit">
            {failure}
          </p>
        )}

        <div className="flex justify-end gap-2.5">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" aria-busy={createFirm.isPending}>
            Add firm
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
