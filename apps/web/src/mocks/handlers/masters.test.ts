import { ApiError } from "@fm/domain";
import { gstinCheckChar } from "@fm/gst";
import { beforeEach, describe, expect, test } from "vitest";
import { mockApi } from "..";
import { resetDb } from "../db";

/** Validation the Account Master and Product screens rely on (field messages), and what survives a reset. */

const FIRM = "adton";
beforeEach(() => resetDb());

const fieldsOf = async (run: () => Promise<unknown>): Promise<Record<string, string> | undefined> => {
  try {
    await run();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    return (e as ApiError).fields;
  }
  throw new Error("expected the call to be rejected");
};

const goodGstin = (): string => {
  const first14 = "24AAACV4567K1Z";
  return `${first14}${gstinCheckChar(first14)}`;
};

describe("account validation", () => {
  test("PAN must be well formed and agree with the GSTIN", async () => {
    expect(await fieldsOf(() => mockApi.accounts.create(FIRM, { name: "P1", kind: "party", pan: "abc" }))).toEqual({ pan: "PAN has 10 characters, like AAACZ0580B." });
    expect(await fieldsOf(() => mockApi.accounts.create(FIRM, { name: "P2", kind: "party", gstin: goodGstin(), pan: "AAAAA0000A" }))).toEqual({ pan: "PAN does not match the GSTIN." });
    const ok = await mockApi.accounts.create(FIRM, { name: "P3", kind: "party", gstin: goodGstin(), pan: "AAACV4567K" });
    expect(ok).toMatchObject({ pan: "AAACV4567K", stateCode: "24" });
  });

  test("credit days are whole numbers and the credit limit an amount", async () => {
    expect(await fieldsOf(() => mockApi.accounts.create(FIRM, { name: "P4", kind: "party", creditDays: -1, creditLimit: "abc" }))).toEqual({ creditDays: "Enter whole days.", creditLimit: "Enter an amount." });
    const ok = await mockApi.accounts.create(FIRM, { name: "P5", kind: "party", creditDays: 45, creditLimit: "250000.00", paymentTerms: "Net 45" });
    expect(ok).toMatchObject({ creditDays: 45, creditLimit: "250000.00", paymentTerms: "Net 45" });
  });
});

describe("product validation", () => {
  const base = { name: "Test Item", hsn: "28061000", classification: "Goods", unit: "Kilogram", salesRate: "10.00", purchaseRate: "8.00", gstRate: "18" } as const;

  test("HSN / SAC is 4 to 8 digits and GST is a percentage", async () => {
    expect(await fieldsOf(() => mockApi.products.create(FIRM, { ...base, hsn: "12" }))).toEqual({ hsn: "HSN / SAC is 4 to 8 digits." });
    expect(await fieldsOf(() => mockApi.products.create(FIRM, { ...base, hsn: "" }))).toEqual({ hsn: "HSN / SAC is 4 to 8 digits." });
    expect(await fieldsOf(() => mockApi.products.create(FIRM, { ...base, gstRate: "180" }))).toEqual({ gstRate: "GST rate is between 0 and 100." });
    expect(await mockApi.products.create(FIRM, base)).toMatchObject({ id: "test-item", gstRate: "18" });
  });

  test("a modify patch is validated the same way", async () => {
    expect(await fieldsOf(() => mockApi.products.update(FIRM, "bentonite", { hsn: "x" }))).toEqual({ hsn: "HSN / SAC is 4 to 8 digits." });
  });
});

describe("reset demo data", () => {
  test("removes a party and a product entered since, and the licence stays", async () => {
    await mockApi.accounts.create(FIRM, { name: "Temp Party", kind: "party" });
    await mockApi.products.create(FIRM, { name: "Temp Item", hsn: "28061000", classification: "Goods", unit: "Kilogram", salesRate: "1", purchaseRate: "1", gstRate: "5" });
    await mockApi.settings.resetDemoData();
    expect((await mockApi.accounts.list(FIRM)).some((a) => a.id === "temp-party")).toBe(false);
    expect((await mockApi.products.list(FIRM)).some((p) => p.id === "temp-item")).toBe(false);
    expect((await mockApi.settings.licence()).licenceNo).toBe("PN230331026");
  });
});
