import { describe, expect, it } from "vitest";
import { reviewersLabel } from "@/lib/status";

describe("reviewersLabel (D-05)", () => {
  it("is empty until Procurement accepts", () => expect(reviewersLabel(null)).toBeNull());
  it("names no review and who is responsible", () => expect(reviewersLabel([])).toBe("No review (Procurement responsible)"));
  it("lists departments in a fixed order", () => expect(reviewersLabel(["project", "rnd"])).toBe("R&D, Project"));
});
