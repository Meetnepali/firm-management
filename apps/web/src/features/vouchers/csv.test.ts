import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes fields with commas, quotes and line breaks", () => {
    expect(toCsv([["a", "b,c", 'say "hi"', "x\ny"]])).toBe('a,"b,c","say ""hi""","x\ny"\r\n');
  });
  it("joins rows with CRLF", () => {
    expect(toCsv([["1"], ["2"]])).toBe("1\r\n2\r\n");
  });
});
