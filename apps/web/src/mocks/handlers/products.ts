import { ApiError, slugify, type FieldErrors, type Product, type ProductInput } from "@fm/domain";
import { dec } from "@fm/money";
import { booksOf, commit } from "../db";
import { stockOnHand, toProduct } from "../stock";
import type { FirmBooks, ProductRecord } from "../types";

export function list(firmId: string): Product[] {
  const books = booksOf(firmId);
  const onHand = stockOnHand(books);
  return books.products.map((p) => toProduct(books, p, onHand));
}

export function get(firmId: string, productId: string): Product {
  const books = booksOf(firmId);
  const record = books.products.find((p) => p.id === productId);
  if (!record) throw new ApiError("NOT_FOUND", `Product "${productId}" does not exist`);
  return toProduct(books, record);
}

const NUMBER = /^\d+(\.\d+)?$/;

function validate(books: FirmBooks, input: Partial<ProductInput>, selfId?: string): FieldErrors {
  const errors: FieldErrors = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) errors.name = "Enter the product name.";
    else if (books.products.some((p) => p.id !== selfId && p.name.toLowerCase() === name.toLowerCase())) errors.name = "A product with this name already exists.";
  }
  if (input.hsn !== undefined && !/^\d{4,8}$/.test(input.hsn.trim())) errors.hsn = "HSN / SAC is 4 to 8 digits.";
  if (input.unit !== undefined && !input.unit.trim()) errors.unit = "Choose a unit.";
  for (const field of ["salesRate", "purchaseRate", "gstRate"] as const) if (input[field] !== undefined && !NUMBER.test(input[field])) errors[field] = "Enter a number.";
  if (input.gstRate !== undefined && !errors.gstRate && dec(input.gstRate).gt(100)) errors.gstRate = "GST rate is between 0 and 100.";
  if (input.bagSize !== undefined && input.bagSize !== "" && (!NUMBER.test(input.bagSize) || dec(input.bagSize).isZero())) errors.bagSize = "Enter a quantity per bag.";
  if (input.openingStock !== undefined && !/^-?\d+(\.\d+)?$/.test(input.openingStock)) errors.openingStock = "Enter a quantity.";
  return errors;
}

const clean = (input: Partial<ProductInput>): Partial<ProductRecord> => {
  const out: Partial<ProductRecord> = { ...input };
  if (input.name !== undefined) out.name = input.name.trim().replace(/\s+/g, " ");
  if (input.bagSize === "") delete out.bagSize;
  if (input.printName !== undefined && !input.printName.trim()) delete out.printName;
  return out;
};

export function create(firmId: string, input: ProductInput): Product {
  const books = booksOf(firmId);
  const errors = validate(books, { ...input, name: input.name ?? "", unit: input.unit ?? "", hsn: input.hsn ?? "" });
  if (Object.keys(errors).length) throw new ApiError("VALIDATION", Object.values(errors)[0] ?? "Check the product details.", errors);
  const base = slugify(input.name, "product");
  let id = base;
  for (let n = 2; books.products.some((p) => p.id === id); n++) id = `${base}-${n}`;
  const service = input.classification === "Service";
  const record = { ...clean(input), id, kind: input.kind ?? (service ? "service" : "finished"), openingStock: service ? "0" : (input.openingStock ?? "0") } as ProductRecord;
  books.products.push(record);
  commit();
  return toProduct(books, record);
}

export function update(firmId: string, productId: string, patch: Partial<ProductInput>): Product {
  const books = booksOf(firmId);
  const record = books.products.find((p) => p.id === productId);
  if (!record) throw new ApiError("NOT_FOUND", `Product "${productId}" does not exist`);
  const errors = validate(books, patch, productId);
  if (Object.keys(errors).length) throw new ApiError("VALIDATION", Object.values(errors)[0] ?? "Check the product details.", errors);
  // Stock analytics starts from its own period opening: keep it in step with a corrected opening stock.
  const facts = books.stock.facts[productId];
  if (facts && patch.openingStock !== undefined) facts.periodOpening = dec(facts.periodOpening).plus(patch.openingStock).minus(record.openingStock).toString();
  Object.assign(record, clean(patch));
  if (patch.bagSize === "") delete record.bagSize;
  if (patch.printName !== undefined && !patch.printName.trim()) delete record.printName;
  commit();
  return toProduct(books, record);
}
