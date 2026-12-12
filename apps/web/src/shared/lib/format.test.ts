import { describe, expect, it } from "vitest";
import { formatBalance, formatBookBalance, formatNumber, isPositive, parseAmount } from "./format";

describe("parseAmount", () => {
  it("reads plain and grouped numbers as money", () => {
    expect(parseAmount("12500")).toBe("12500.00");
    expect(parseAmount("12,500")).toBe("12500.00");
    expect(parseAmount("1,25,000.5")).toBe("125000.50");
    expect(parseAmount("₹ 1,250.5")).toBe("1250.50");
    expect(parseAmount(" 40 ")).toBe("40.00");
  });

  it("reads half-typed decimals", () => {
    expect(parseAmount("12.")).toBe("12.00");
    expect(parseAmount(".5")).toBe("0.50");
  });

  it("reads an empty cell as zero", () => {
    expect(parseAmount("")).toBe("0.00");
    expect(parseAmount("  ")).toBe("0.00");
    expect(parseAmount(",")).toBe("0.00");
  });

  it("rejects anything that is not a non-negative number", () => {
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("12x")).toBeNull();
    expect(parseAmount("1.2.3")).toBeNull();
    expect(parseAmount(".")).toBeNull();
    expect(parseAmount("1e3")).toBeNull();
  });
});

describe("balances", () => {
  it("writes Dr for positive and Cr for negative or nil", () => {
    expect(formatBalance("476750.00")).toBe("4,76,750.00 Dr");
    expect(formatBalance("-5557043.69")).toBe("55,57,043.69 Cr");
    expect(formatBalance("0.00")).toBe("0.00 Cr");
  });

  it("writes a book balance with the rupee sign, marking only an overdrawn one", () => {
    expect(formatBookBalance("476750.00")).toBe("₹ 4,76,750.00");
    expect(formatBookBalance("-5557043.69")).toBe("₹ 55,57,043.69 Cr");
    expect(formatBookBalance("0.00")).toBe("₹ 0.00");
  });

  it("treats zero as not positive", () => {
    expect(isPositive("0.01")).toBe(true);
    expect(isPositive("0.00")).toBe(false);
    expect(isPositive("-1.00")).toBe(false);
  });
});

describe("formatNumber", () => {
  it("groups typed digits the Indian way and keeps the decimals within bounds", () => {
    expect(formatNumber("36000")).toBe("36,000");
    expect(formatNumber("1234.5", 2, 2)).toBe("1,234.50");
    expect(formatNumber("34.2198", 2, 4)).toBe("34.2198");
    expect(formatNumber("9", 2, 3)).toBe("9.00");
    expect(formatNumber("1.23456", 0, 3)).toBe("1.235");
  });

  it("leaves an empty or half-typed field empty", () => {
    expect(formatNumber("")).toBe("");
    expect(formatNumber(".")).toBe("");
  });
});
