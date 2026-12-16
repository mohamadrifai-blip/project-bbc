import { describe, expect, it } from "vitest";
import { toUserMessage } from "@/lib/errors";
import { safeNextPath } from "@/lib/safe-path";

describe("toUserMessage", () => {
  it("explains duplicates and permission errors", () => {
    expect(toUserMessage({ code: "23505" })).toMatch(/already exists/);
    expect(toUserMessage({ code: "42501" })).toMatch(/permission/);
  });
  it("passes our own rule messages through", () => {
    expect(toUserMessage({ code: "23514", message: "You cannot deactivate your own account" })).toBe(
      "You cannot deactivate your own account",
    );
  });
  it("hides unknown internal errors", () => {
    expect(toUserMessage({ code: "XX000", message: "internal detail" })).not.toContain("internal");
  });
});

describe("safeNextPath", () => {
  it.each(["/settings", "/"])("keeps %s", (p) => expect(safeNextPath(p)).toBe(p));
  it.each(["//evil.example", "https://evil.example", "/\\evil", null, 42])("rejects %s", (p) =>
    expect(safeNextPath(p)).toBe("/"),
  );
});
