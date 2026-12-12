import { ApiError } from "@fm/domain";
import { describe, expect, it } from "vitest";
import { placeFieldError, readSaveError } from "./errors";

describe("placeFieldError", () => {
  it("reads a batch path", () => {
    expect(placeFieldError("items[2].lines[0].amount", "Enter an amount.")).toEqual({ item: 2, line: 0, field: "amount", message: "Enter an amount." });
  });
  it("puts a path without items[n] on item 0", () => {
    expect(placeFieldError("lines[1].accountId", "Choose an account.")).toEqual({ item: 0, line: 1, field: "accountId", message: "Choose an account." });
  });
  it("keeps voucher-level fields", () => {
    expect(placeFieldError("items[1].type", "x")).toEqual({ item: 1, line: null, field: "type", message: "x" });
    expect(placeFieldError("date", "x")).toEqual({ item: 0, line: null, field: "date", message: "x" });
  });
});

describe("readSaveError", () => {
  it("places the fields of an ApiError", () => {
    const read = readSaveError(new ApiError("VALIDATION", "Row 2: Choose an account.", { "items[1].lines[0].accountId": "Choose an account." }));
    expect(read.message).toBe("Row 2: Choose an account.");
    expect(read.placed).toEqual([{ item: 1, line: 0, field: "accountId", message: "Choose an account." }]);
  });
  it("falls back to the message of any other error", () => {
    expect(readSaveError(new Error("offline"))).toEqual({ message: "offline", placed: [] });
  });
});
