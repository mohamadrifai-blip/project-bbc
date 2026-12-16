import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { csvRecords, parseCsv, toCsvLine } from "../../scripts/csv.mjs";
import { checkHeader, IMPORT_FILES } from "../../scripts/import.mjs";

describe("CSV parsing", () => {
  it("handles quotes, commas, line breaks, CRLF and a BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","he said ""hi"""\r\n"two\nlines",\r\n')).toEqual([["a", "b"], ["x, y", 'he said "hi"'], ["two\nlines", ""]]);
  });
  it("keys rows by header, numbers lines and skips blank lines", () => {
    expect(csvRecords("code,name\n\nWH,Main\n").records).toEqual([{ _line: 3, code: "WH", name: "Main" }]);
  });
  it("refuses an unclosed quote", () => {
    expect(() => parseCsv('a\n"open')).toThrow();
  });
  it("writes values back safely", () => {
    expect(toCsvLine(["a,b", 'q"', null, 3])).toBe('"a,b","q""",,3');
  });
});

describe("import templates", () => {
  it.each(IMPORT_FILES)("$file matches the columns the script expects", (spec) => {
    const { columns } = csvRecords(readFileSync(`import/templates/${spec.file}`, "utf8"));
    expect(columns).toEqual(spec.columns.map((c) => c.replace("*", "")));
    expect(checkHeader(spec, columns)).toEqual([]);
  });
  it("reports missing required and unknown columns", () => {
    expect(checkHeader(IMPORT_FILES[0], ["name", "colour"])).toEqual(['missing required column "code"', 'unknown column "colour"']);
  });
});
