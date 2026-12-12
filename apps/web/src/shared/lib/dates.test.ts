import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatLongDate, fyOf, isIsoDate, monthOf, parseDate, parseTime, weekdayOf } from "./dates";

describe("parseDate", () => {
  it("reads the separators accountants type", () => {
    expect(parseDate("16/11/2026")).toBe("2026-11-16");
    expect(parseDate("16-11-2026")).toBe("2026-11-16");
    expect(parseDate("16.11.2026")).toBe("2026-11-16");
    expect(parseDate("16 11 2026")).toBe("2026-11-16");
    expect(parseDate("  1/4/2026 ")).toBe("2026-04-01");
  });

  it("reads digits typed without separators", () => {
    expect(parseDate("16112026")).toBe("2026-11-16");
    expect(parseDate("161126")).toBe("2026-11-16");
    expect(parseDate("1611")).toBeNull();
    expect(parseDate("1611202")).toBeNull();
  });

  it("expands a two-digit year to 20xx", () => {
    expect(parseDate("16/11/26")).toBe("2026-11-16");
    expect(parseDate("01-04-05")).toBe("2005-04-01");
  });

  it("takes the year of a day/month from the fallback date only", () => {
    expect(parseDate("16/11", "2026-04-01")).toBe("2026-11-16");
    expect(parseDate("5.1", "2027-03-31")).toBe("2027-01-05");
    expect(parseDate("16/11")).toBeNull();
    expect(parseDate("16/11", "")).toBeNull();
  });

  it("rejects dates that do not exist", () => {
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("32/11/2026")).toBeNull();
    expect(parseDate("00/11/2026")).toBeNull();
    expect(parseDate("16/13/2026")).toBeNull();
    expect(parseDate("29/02/2027")).toBeNull();
    expect(parseDate("29/02/2028")).toBe("2028-02-29");
  });

  it("rejects years outside 1900–2999 and text that is not a date", () => {
    expect(parseDate("16/11/1899")).toBeNull();
    expect(parseDate("16/11/3000")).toBeNull();
    expect(parseDate("16/11/202")).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate("nonsense")).toBeNull();
    expect(parseDate("16/11/2026/1")).toBeNull();
    expect(parseDate("16/xx/2026")).toBeNull();
  });
});

describe("formatDate", () => {
  it("turns ISO into dd/mm/yyyy and back again", () => {
    expect(formatDate("2026-11-16")).toBe("16/11/2026");
    expect(parseDate(formatDate("2026-04-01"))).toBe("2026-04-01");
  });

  it("gives an empty string for an empty or partial date", () => {
    expect(formatDate("")).toBe("");
    expect(formatDate("2026-11")).toBe("");
  });
});

describe("weekdayOf / formatLongDate", () => {
  it("names the day without depending on the device time zone", () => {
    expect(weekdayOf("2026-11-16")).toBe("Monday");
    expect(weekdayOf("2026-11-14", "short")).toBe("Sat");
    expect(weekdayOf("")).toBe("");
    expect(weekdayOf("16/11/2026")).toBe("");
  });

  it("writes the dashboard header date", () => {
    expect(formatLongDate("2026-11-16")).toBe("Monday, 16 Nov 2026");
    expect(formatLongDate("2026-09-05")).toBe("Saturday, 5 Sep 2026");
    expect(formatLongDate("soon")).toBe("soon");
  });
});

describe("formatDateTime", () => {
  it("writes local date and time", () => {
    expect(formatDateTime(new Date(2026, 10, 16, 9, 5).toISOString())).toBe("16/11/2026 09:05");
    expect(formatDateTime("not a time")).toBe("not a time");
  });
});

describe("isIsoDate", () => {
  it("accepts only yyyy-mm-dd", () => {
    expect(isIsoDate("2026-11-16")).toBe(true);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("16/11/2026")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});

describe("fyOf / monthOf", () => {
  it("puts April to March in one financial year", () => {
    expect(fyOf("2026-11-16")).toEqual({ from: "2026-04-01", to: "2027-03-31", label: "FY 2026–27" });
    expect(fyOf("2026-03-31")).toEqual({ from: "2025-04-01", to: "2026-03-31", label: "FY 2025–26" });
    expect(fyOf("2026-04-01").label).toBe("FY 2026–27");
    expect(fyOf("2099-12-01").label).toBe("FY 2099–00");
  });

  it("finds the first and last day of the month", () => {
    expect(monthOf("2026-11-16")).toEqual({ from: "2026-11-01", to: "2026-11-30", label: "November 2026" });
    expect(monthOf("2028-02-10").to).toBe("2028-02-29");
  });
});

describe("parseTime", () => {
  it("reads 24-hour times with or without a separator", () => {
    expect(parseTime("9:30")).toBe("09:30");
    expect(parseTime("0930")).toBe("09:30");
    expect(parseTime("930")).toBe("09:30");
    expect(parseTime("23.59")).toBe("23:59");
  });

  it("rejects impossible times", () => {
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("noon")).toBeNull();
    expect(parseTime("")).toBeNull();
  });
});
