import { describe, expect, it } from "vitest";
import { COUNTRIES, countryFlag, countryName } from "@/lib/countries";

describe("countries", () => {
  it("names every code and has no duplicates", () => {
    expect(COUNTRIES.length).toBeGreaterThan(240);
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) expect(c.name, c.code).not.toBe(c.code);
  });

  it("looks a country up by code", () => {
    expect(countryName("tw")).toBe("Taiwan");
    expect(countryName("ID")).toBe("Indonesia");
    expect(countryFlag("ID")).toBe("🇮🇩");
  });

  it("falls back to the code it does not know", () => {
    expect(countryName("ZZ")).toBe("ZZ");
  });
});
