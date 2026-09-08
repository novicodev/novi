import { describe, expect, it } from "vitest";
import { SetProjectAgreedTotalSchema } from "@/lib/validation/project-agreed-total";

describe("SetProjectAgreedTotalSchema", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";

  it.each([null, 0, 125000])("accepts agreed total %s", (total) => {
    expect(SetProjectAgreedTotalSchema.safeParse({ projectId, total }).success).toBe(true);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 10_000_000_000_000])("rejects invalid agreed total %s", (total) => {
    expect(SetProjectAgreedTotalSchema.safeParse({ projectId, total }).success).toBe(false);
  });

  it("rejects an invalid project id", () => {
    expect(SetProjectAgreedTotalSchema.safeParse({ projectId: "no", total: 0 }).success).toBe(false);
  });
});
