import { GST_STATES, isValidGstin } from "@fm/gst";
import { ACCOUNT_GROUPS, defaultGroupOf, isApiError, type Account, type AccountInput, type AccountKind, type FieldErrors, type ShippingAddress } from "@fm/domain";
import { formatIndian, isNegative, sub, dec } from "@fm/money";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCreateAccount, useUpdateAccount } from "@/shared/api";
import { Field, inputClass, Select, TextInput } from "@/shared/forms";
import { parseAmount } from "@/shared/lib/format";
import { Button, cn } from "@/shared/ui";
import { FormDialog } from "./FormDialog";

const KINDS: Array<{ value: AccountKind; label: string }> = [
  { value: "party", label: "Party (customer / supplier)" },
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank" },
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "tax", label: "Tax" },
  { value: "other", label: "Other" },
];
const GROUPS = ACCOUNT_GROUPS.map((g) => ({ value: g.id, label: g.label }));
const STATES = Object.values(GST_STATES)
  .sort()
  .map((name) => ({ value: name, label: name }));
const STATE_CODES = Object.entries(GST_STATES).map(([code, name]) => ({ value: code, label: `${code} · ${name}` }));

interface Model {
  name: string;
  kind: AccountKind;
  group: string;
  gstin: string;
  pan: string;
  city: string;
  state: string;
  opening: string;
  side: "Dr" | "Cr";
  creditDays: string;
  creditLimit: string;
  paymentTerms: string;
  addresses: ShippingAddress[];
}

const modelOf = (a?: Account): Model => ({
  name: a?.name ?? "",
  kind: a?.kind ?? "party",
  group: a?.group ?? defaultGroupOf("party"),
  gstin: a?.gstin ?? "",
  pan: a?.pan ?? "",
  city: a?.city ?? "",
  state: a?.state ?? "",
  opening: a && !dec(a.openingBalance).isZero() ? formatIndian(dec(a.openingBalance).abs(), 2).replace(/,/g, "") : "",
  side: a && isNegative(a.openingBalance) ? "Cr" : "Dr",
  creditDays: a?.creditDays !== undefined ? String(a.creditDays) : "",
  creditLimit: a?.creditLimit && !dec(a.creditLimit).isZero() ? a.creditLimit : "",
  paymentTerms: a?.paymentTerms && a.paymentTerms !== "—" ? a.paymentTerms : "",
  addresses: a?.addresses ?? [],
});

/** Checks done in the form before anything is sent (the server checks again and adds name clashes and the like). */
function check(m: Model): FieldErrors {
  const errors: FieldErrors = {};
  if (!m.name.trim()) errors.name = "Enter the account name.";
  if (m.gstin && !isValidGstin(m.gstin)) errors.gstin = "This is not a valid GSTIN (15 characters with the right check letter, e.g. 24ACAFA9729Q1ZV).";
  if (m.opening && parseAmount(m.opening) === null) errors.openingBalance = "Enter an amount.";
  if (m.kind === "party") {
    if (m.creditDays && !/^\d+$/.test(m.creditDays)) errors.creditDays = "Enter whole days.";
    if (m.creditLimit && parseAmount(m.creditLimit) === null) errors.creditLimit = "Enter an amount.";
  }
  return errors;
}

function inputOf(m: Model, editing: boolean): AccountInput {
  const party = m.kind === "party";
  const opening = parseAmount(m.opening) ?? "0.00";
  const input: AccountInput = {
    name: m.name.trim(),
    kind: m.kind,
    group: m.group as AccountInput["group"],
    gstin: m.gstin,
    pan: m.pan,
    city: m.city.trim(),
    state: m.state,
    openingBalance: m.side === "Cr" ? sub("0", opening) : opening,
  };
  if (party) {
    input.creditDays = m.creditDays ? Number(m.creditDays) : 0;
    input.creditLimit = parseAmount(m.creditLimit) ?? "0.00";
    input.paymentTerms = m.paymentTerms.trim();
    input.addresses = m.addresses.filter((a) => a.label.trim()).map((a) => ({ label: a.label.trim(), stateCode: a.stateCode }));
  }
  if (!editing) {
    // New accounts carry only what was filled in.
    for (const key of ["gstin", "pan", "city", "state"] as const) if (!input[key]) delete input[key];
    if (party && !input.paymentTerms) delete input.paymentTerms;
    if (party && !input.addresses?.length) delete input.addresses;
  }
  return input;
}

/** New / Modify account. Field errors from the form and from the server show under their fields. */
export function AccountForm({ account, onClose, onSaved }: { account?: Account; onClose: () => void; onSaved: (saved: Account) => void }) {
  const [m, setM] = useState<Model>(() => modelOf(account));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState<string>();
  const create = useCreateAccount();
  const update = useUpdateAccount();
  const saving = create.isPending || update.isPending;
  const editing = account !== undefined;

  const set = <K extends keyof Model>(key: K, value: Model[K]) => setM((prev) => ({ ...prev, [key]: value }));
  const text = (key: keyof Model & ("name" | "pan" | "city" | "creditDays" | "creditLimit" | "paymentTerms" | "opening")) => ({
    value: m[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  const submit = async () => {
    const found = check(m);
    setErrors(found);
    setGeneral(undefined);
    if (Object.keys(found).length) return;
    const withState = { ...m, state: m.state || (m.gstin ? (GST_STATES[m.gstin.slice(0, 2)] ?? "") : "") };
    const input = inputOf(withState, editing);
    try {
      const saved = editing ? await update.mutateAsync({ id: account.id, patch: input }) : await create.mutateAsync(input);
      onSaved(saved);
    } catch (e) {
      if (isApiError(e)) {
        setErrors(e.fields ?? {});
        if (!e.fields || Object.keys(e.fields).length === 0) setGeneral(e.message);
      } else {
        setGeneral("The account could not be saved. Try again.");
      }
    }
  };

  const party = m.kind === "party";
  return (
    <FormDialog title={editing ? `Modify account · ${account.name}` : "New account"} error={general} saving={saving} submitLabel={editing ? "Save changes" : "Add account"} onSubmit={() => void submit()} onClose={onClose}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
        <Field label="Account name" size="md" error={errors.name} className="col-span-2">
          <TextInput data-autofocus autoComplete="off" {...text("name")} />
        </Field>
        <Field label="Kind" size="md" hint={editing ? "The kind of an existing account cannot change." : undefined}>
          <Select
            options={KINDS}
            value={m.kind}
            disabled={editing}
            onChange={(e) => setM((prev) => ({ ...prev, kind: e.target.value as AccountKind, group: defaultGroupOf(e.target.value as AccountKind) }))}
          />
        </Field>
        <Field label="Group" size="md" error={errors.group}>
          <Select options={GROUPS} value={m.group} onChange={(e) => set("group", e.target.value)} />
        </Field>
        <Field label="GSTIN" size="md" error={errors.gstin}>
          <TextInput autoComplete="off" maxLength={15} value={m.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase().trim())} placeholder="e.g. 24ACAFA9729Q1ZV" />
        </Field>
        <Field label="PAN" size="md" error={errors.pan}>
          <TextInput autoComplete="off" maxLength={10} value={m.pan} onChange={(e) => set("pan", e.target.value.toUpperCase().trim())} placeholder="From the GSTIN if empty" />
        </Field>
        <Field label="City" size="md" error={errors.city}>
          <TextInput autoComplete="off" {...text("city")} />
        </Field>
        <Field label="State" size="md" error={errors.state} hint={m.state === "" && m.gstin.length >= 2 ? "Taken from the GSTIN when left empty." : undefined}>
          <Select options={STATES} placeholder="Choose a state" value={m.state} onChange={(e) => set("state", e.target.value)} />
        </Field>
        <Field label="Opening balance (₹)" size="md" error={errors.openingBalance} hint="Balance brought forward. The other side goes to the capital account.">
          <div className="flex gap-2">
            <TextInput inputMode="decimal" autoComplete="off" className="text-right" placeholder="0.00" {...text("opening")} />
            <Select aria-label="Debit or credit" boxClassName="w-[88px] shrink-0" options={[{ value: "Dr", label: "Dr" }, { value: "Cr", label: "Cr" }]} value={m.side} onChange={(e) => set("side", e.target.value as "Dr" | "Cr")} />
          </div>
        </Field>
      </div>

      {party && (
        <fieldset className="flex flex-col gap-3.5 border-t border-border pt-4">
          <legend className="sr-only">Party details</legend>
          <h3 className="text-[13px]/[normal] font-semibold text-text">Party details</h3>
          <div className="grid grid-cols-3 gap-x-4 gap-y-3.5">
            <Field label="Credit days" size="md" error={errors.creditDays}>
              <TextInput inputMode="numeric" autoComplete="off" className="text-right" placeholder="0" {...text("creditDays")} />
            </Field>
            <Field label="Credit limit (₹)" size="md" error={errors.creditLimit}>
              <TextInput inputMode="decimal" autoComplete="off" className="text-right" placeholder="0.00" {...text("creditLimit")} />
            </Field>
            <Field label="Payment terms" size="md" error={errors.paymentTerms}>
              <TextInput autoComplete="off" placeholder="e.g. 30 days from invoice" {...text("paymentTerms")} />
            </Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px]/[normal] font-medium text-text">Shipping addresses</span>
            {m.addresses.length === 0 && <p className="text-[12px]/[normal] text-muted">None added: the billing city and state are used.</p>}
            {m.addresses.map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  aria-label={`Address ${i + 1}`}
                  className={cn(inputClass("md"), "min-w-0 flex-1")}
                  value={a.label}
                  placeholder="Address or place"
                  onChange={(e) => set("addresses", m.addresses.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
                <Select
                  aria-label={`State of address ${i + 1}`}
                  boxClassName="w-[220px] shrink-0"
                  options={STATE_CODES}
                  value={a.stateCode}
                  onChange={(e) => set("addresses", m.addresses.map((x, j) => (j === i ? { ...x, stateCode: e.target.value } : x)))}
                />
                <Button aria-label={`Remove address ${i + 1}`} variant="ghost" onClick={() => set("addresses", m.addresses.filter((_, j) => j !== i))}>
                  <Trash2 size={14} aria-hidden />
                </Button>
              </div>
            ))}
            <Button className="w-fit" icon={<Plus size={14} aria-hidden />} onClick={() => set("addresses", [...m.addresses, { label: "", stateCode: m.gstin.length >= 2 && GST_STATES[m.gstin.slice(0, 2)] ? m.gstin.slice(0, 2) : "24" }])}>
              Add address
            </Button>
          </div>
        </fieldset>
      )}
    </FormDialog>
  );
}
