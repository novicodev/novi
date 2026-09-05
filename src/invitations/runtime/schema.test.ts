import { describe, expect, it } from "vitest";
import { buildCatalinaRuntimeData } from "../../../tests/helpers/runtime-fixtures";
import { PublishedInvitationDataSchema } from "./schema";

describe("published runtime document", () => {
  it("accepts Catalina without editor or layout configuration", () => {
    const parsed = PublishedInvitationDataSchema.parse(buildCatalinaRuntimeData());
    expect(parsed.release).toEqual({ implementationKey: "catalina-xv", version: 1 });
    expect(parsed).not.toHaveProperty("layout");
    expect(parsed).not.toHaveProperty("theme");
    expect(parsed).not.toHaveProperty("editor");
  });
});
