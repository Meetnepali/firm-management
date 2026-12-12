import { expect, test } from "vitest";
import { defaultGroupOf, isNominalGroup } from "./account";
import { ApiError, isApiError } from "./errors";
import { nameFromEmail, slugify, validateLogin, validateNewFirm } from "./firm";
import { landedCostOf } from "./stock";

test("login rule: a well-formed e-mail and a password of four characters or more", () => {
  expect(validateLogin("demo@adton.in", "demo")).toEqual({});
  expect(validateLogin("", "")).toEqual({ email: "Enter your email address.", password: "Enter your password." });
  expect(validateLogin("demo", "abc")).toEqual({ email: "Enter a valid email address, like you@company.com.", password: "Password must be at least 4 characters." });
  expect(nameFromEmail("meet.nepali@adton.in")).toBe("Meet Nepali");
  expect(nameFromEmail("@x")).toBe("User");
});

test("a new firm needs a unique name and a valid, unique GSTIN", () => {
  const existing = [{ name: "Adton Bleach Chem", gstin: "24ACAFA9729Q1ZV" }];
  expect(validateNewFirm({ name: "Shree Traders", gstin: "24AAAFS1234A1Z5" }, existing)).toEqual({ gstin: "This is not a valid GSTIN (15 characters, e.g. 24ACAFA9729Q1ZV)." });
  expect(validateNewFirm({ name: "adton bleach chem", gstin: "24ACAFA9729Q1ZV" }, existing)).toEqual({
    name: "A firm with this name already exists.",
    gstin: "A firm with this GSTIN already exists.",
  });
  expect(validateNewFirm({ name: "", gstin: "" }, existing)).toEqual({ name: "Enter the firm name.", gstin: "Enter the firm's GSTIN." });
  expect(slugify("Shree Traders & Co.")).toBe("shree-traders-co");
});

test("landed cost: quantity × rate lines, plain amounts, less credits", () => {
  // Bleaching Earth · Pure Choice (design 10c): 19.33 per Kg
  const lines = [
    { id: "bentonite", label: "", colour: "", headId: "", qtyPer: "1.200", rate: "9.50" },
    { id: "sulphuric", label: "", colour: "", headId: "", qtyPer: "0.180", rate: "11.85" },
    { id: "hydrochloric", label: "", colour: "", headId: "", qtyPer: "0.120", rate: "14.00" },
    { id: "power", label: "", colour: "", headId: "", amount: "2.35" },
    { id: "packing", label: "", colour: "", headId: "", qtyPer: "0.020", rate: "42.50" },
    { id: "freight", label: "", colour: "", headId: "", amount: "1.10" },
    { id: "spent-acid", label: "", colour: "", headId: "", qtyPer: "0.200", rate: "0.90", credit: true },
  ];
  expect(landedCostOf(lines)).toBe("19.33");
  expect(landedCostOf([])).toBe("0.00");
});

test("account groups", () => {
  expect(isNominalGroup("sales")).toBe(true);
  expect(isNominalGroup("sundry-debtors")).toBe(false);
  expect(defaultGroupOf("party")).toBe("sundry-debtors");
});

test("ApiError carries a code and field messages", () => {
  const e = new ApiError("VALIDATION", "Check the invoice", { party: "Choose a party" });
  expect(e).toBeInstanceOf(Error);
  expect(isApiError(e)).toBe(true);
  expect(isApiError(new Error("x"))).toBe(false);
  expect(e.fields?.party).toBe("Choose a party");
});
