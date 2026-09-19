import { describe, expect, it } from "vitest";
import { getRuntimeImplementation, hasRuntimeRelease, runtimeReleaseOptions } from "./registry";

describe("runtime implementation registry", () => {
  it("resolves only the supported Shared Runtime release", () => {
    expect(hasRuntimeRelease({ implementationKey: "shared-runtime", version: 1 })).toBe(true);
    expect(getRuntimeImplementation({ implementationKey: "shared-runtime", version: 1 })?.release).toEqual({
      implementationKey: "shared-runtime",
      version: 1,
    });
  });

  it("does not resolve retired or unknown releases", () => {
    expect(hasRuntimeRelease({ implementationKey: "catalina-xv", version: 1 })).toBe(false);
    expect(hasRuntimeRelease({ implementationKey: "isabella-jardin-luz", version: 1 })).toBe(false);
    expect(hasRuntimeRelease({ implementationKey: "shared-runtime", version: 2 })).toBe(false);
    expect(hasRuntimeRelease({ implementationKey: "unknown", version: 1 })).toBe(false);
  });

  it("exposes Shared Runtime as the sole authoring option", () => {
    expect(runtimeReleaseOptions).toEqual([
      expect.objectContaining({ release: { implementationKey: "shared-runtime", version: 1 } }),
    ]);
  });
});
