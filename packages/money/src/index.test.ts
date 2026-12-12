import { expect, test } from "vitest";
import { add, amountInWords, formatDrCr, formatINR, formatIndian, percentOf, roundOff } from "./index";

test("indian grouping", () => {
  expect(formatIndian("209476096")).toBe("20,94,76,096.00");
  expect(formatIndian("476750")).toBe("4,76,750.00");
  expect(formatIndian("999.5")).toBe("999.50");
  expect(formatINR("-40385174.14")).toBe("₹ -4,03,85,174.14");
  expect(formatDrCr("-5557043.69")).toBe("55,57,043.69 Cr");
});

test("exact decimal maths", () => {
  expect(add("0.10", "0.20")).toBe("0.30");
  expect(percentOf("1015000.00", "18")).toBe("182700.00");
  expect(roundOff("1197699.60")).toBe("0.40");
  expect(roundOff("100.25", "0.5")).toBe("0.25");
});

test("amount in words", () => {
  expect(amountInWords("1197700")).toBe("Rupees Eleven Lakh Ninety Seven Thousand Seven Hundred Only");
  expect(amountInWords("120000000.50")).toBe("Rupees Twelve Crore and Fifty Paise Only");
  expect(amountInWords("0")).toBe("Rupees Zero Only");
});
