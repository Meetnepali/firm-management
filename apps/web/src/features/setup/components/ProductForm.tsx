import { isApiError, type Classification, type FieldErrors, type Product, type ProductInput } from "@fm/domain";
import { useState } from "react";
import { useCreateProduct, useLookups, useUpdateProduct } from "@/shared/api";
import { Field, inputClass, NumberInput, Select, TextInput } from "@/shared/forms";
import { cn } from "@/shared/ui";
import { FormDialog } from "./FormDialog";

interface Model {
  name: string;
  printName: string;
  classification: Classification;
  groupId: string;
  unit: string;
  hsn: string;
  bagSize: string;
  gstRate: string;
  salesRate: string;
  purchaseRate: string;
  openingStock: string;
}

const modelOf = (p: Product | undefined, unit: string): Model => ({
  name: p?.name ?? "",
  printName: p?.printName ?? "",
  classification: p?.classification ?? "Goods",
  groupId: p?.groupId ?? "",
  unit: p?.unit ?? unit,
  hsn: p?.hsn ?? "",
  bagSize: p?.bagSize ?? "",
  gstRate: p?.gstRate ?? "18",
  salesRate: p?.salesRate ?? "",
  purchaseRate: p?.purchaseRate ?? "",
  openingStock: p?.openingStock ?? "",
});

const number = "text-right";

/** New / Modify product. Same dialog look as the account form. */
export function ProductForm({ product, onClose, onSaved }: { product?: Product; onClose: () => void; onSaved: (saved: Product) => void }) {
  const lookups = useLookups();
  const [m, setM] = useState<Model>(() => modelOf(product, lookups.units[0]?.name ?? "Kilogram"));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState<string>();
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const editing = product !== undefined;
  const goods = m.classification === "Goods";
  const set = <K extends keyof Model>(key: K, value: Model[K]) => setM((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    setGeneral(undefined);
    const found: FieldErrors = {};
    if (!m.name.trim()) found.name = "Enter the product name.";
    if (!/^\d{4,8}$/.test(m.hsn)) found.hsn = "HSN / SAC is 4 to 8 digits.";
    if (m.salesRate === "") found.salesRate = "Enter the sales rate.";
    if (m.purchaseRate === "") found.purchaseRate = "Enter the purchase rate.";
    if (m.gstRate === "") found.gstRate = "Enter the GST rate.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const input: ProductInput = {
      name: m.name.trim(),
      printName: m.printName.trim(),
      hsn: m.hsn,
      classification: m.classification,
      unit: m.unit,
      salesRate: m.salesRate,
      purchaseRate: m.purchaseRate,
      gstRate: m.gstRate,
      bagSize: goods ? m.bagSize : "",
      ...(goods ? { openingStock: m.openingStock || "0" } : {}),
      ...(m.groupId || editing ? { groupId: m.groupId } : {}),
    };
    if (!editing && !input.printName) delete input.printName;
    try {
      const saved = editing ? await update.mutateAsync({ id: product.id, patch: input }) : await create.mutateAsync(input);
      onSaved(saved);
    } catch (e) {
      if (isApiError(e)) {
        setErrors(e.fields ?? {});
        if (!e.fields || Object.keys(e.fields).length === 0) setGeneral(e.message);
      } else {
        setGeneral("The product could not be saved. Try again.");
      }
    }
  };

  const box = cn(inputClass("md"), "w-full", number);
  return (
    <FormDialog
      title={editing ? `Modify product · ${product.name}` : "New product"}
      error={general}
      saving={create.isPending || update.isPending}
      submitLabel={editing ? "Save changes" : "Add product"}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
        <Field label="Product name" size="md" error={errors.name}>
          <TextInput data-autofocus autoComplete="off" value={m.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Print name" size="md" error={errors.printName} hint="Shown on invoices when it differs from the name.">
          <TextInput autoComplete="off" value={m.printName} onChange={(e) => set("printName", e.target.value)} />
        </Field>
        <Field label="Type" size="md" hint={editing ? "The type of an existing product cannot change." : undefined}>
          <Select options={[{ value: "Goods", label: "Goods" }, { value: "Service", label: "Service" }]} disabled={editing} value={m.classification} onChange={(e) => set("classification", e.target.value as Classification)} />
        </Field>
        <Field label="Group" size="md" error={errors.groupId}>
          <Select placeholder="No group" options={lookups.productGroups.map((g) => ({ value: g.id, label: g.label }))} value={m.groupId} onChange={(e) => set("groupId", e.target.value)} />
        </Field>
        <Field label={goods ? "HSN code" : "SAC code"} size="md" error={errors.hsn}>
          <TextInput inputMode="numeric" autoComplete="off" maxLength={8} value={m.hsn} onChange={(e) => set("hsn", e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Unit" size="md" error={errors.unit}>
          <Select options={lookups.units.map((u) => ({ value: u.name, label: `${u.name} (${u.short})` }))} value={m.unit} onChange={(e) => set("unit", e.target.value)} />
        </Field>
        <Field label="GST rate (%)" size="md" error={errors.gstRate}>
          <NumberInput className={box} maxDecimals={2} value={m.gstRate} onChange={(v) => set("gstRate", v)} />
        </Field>
        {goods ? (
          <Field label="Bag size" size="md" error={errors.bagSize} hint="Quantity per bag, when sold in bags.">
            <NumberInput className={box} maxDecimals={3} value={m.bagSize} onChange={(v) => set("bagSize", v)} />
          </Field>
        ) : (
          <span />
        )}
        <Field label="Sales rate (₹)" size="md" error={errors.salesRate}>
          <NumberInput className={box} minDecimals={2} maxDecimals={2} value={m.salesRate} onChange={(v) => set("salesRate", v)} />
        </Field>
        <Field label="Purchase rate (₹)" size="md" error={errors.purchaseRate}>
          <NumberInput className={box} minDecimals={2} maxDecimals={2} value={m.purchaseRate} onChange={(v) => set("purchaseRate", v)} />
        </Field>
        {goods && (
          <Field label="Opening stock" size="md" error={errors.openingStock} hint="Quantity in hand before any invoice in the books.">
            <NumberInput className={box} maxDecimals={3} value={m.openingStock} onChange={(v) => set("openingStock", v)} />
          </Field>
        )}
      </div>
    </FormDialog>
  );
}
