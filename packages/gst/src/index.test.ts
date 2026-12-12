import { expect, test } from "vitest";
import { gstTreatment, isValidGstin, splitRate, stateNameOf } from "./index";

test("gstin validation", () => {
  expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true);
  expect(isValidGstin("27AAPFU0939F1ZX")).toBe(false);
  expect(isValidGstin("nope")).toBe(false);
  expect(stateNameOf("24ACAFA9729Q1ZV")).toBe("Gujarat");
});

test("place of supply decides the tax type", () => {
  expect(gstTreatment("24", "27")).toBe("inter_state");
  expect(gstTreatment("24", "24")).toBe("intra_state");
  expect(splitRate(18, "inter_state")).toEqual({ igst: "18", cgst: "0", sgst: "0" });
  expect(splitRate(18, "intra_state")).toEqual({ igst: "0", cgst: "9", sgst: "9" });
});
