import { describe, expect, it } from "vitest";
import { getRuntimeImplementation, hasRuntimeRelease, runtimeReleaseOptions } from "./registry";

describe("runtime implementation registry", () => {
  it("resolves an exact implementation key and version", () => {
    expect(hasRuntimeRelease({ implementationKey: "catalina-xv", version: 1 })).toBe(true);
    expect(getRuntimeImplementation({ implementationKey: "catalina-xv", version: 1 })?.release).toEqual({
      implementationKey: "catalina-xv",
      version: 1,
    });
    expect(hasRuntimeRelease({ implementationKey: "isabella-jardin-luz", version: 1 })).toBe(true);
    expect(hasRuntimeRelease({ implementationKey: "shared-runtime", version: 1 })).toBe(true);
  });

  it("does not fall back to another or latest version", () => {
    expect(hasRuntimeRelease({ implementationKey: "catalina-xv", version: 2 })).toBe(false);
    expect(hasRuntimeRelease({ implementationKey: "unknown", version: 1 })).toBe(false);
  });

  it("exposes the exact allowlist used by runtime authoring", () => {
    expect(runtimeReleaseOptions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ release: { implementationKey: "catalina-xv", version: 1 } }),
        expect.objectContaining({ release: { implementationKey: "isabella-jardin-luz", version: 1 } }),
        expect.objectContaining({ release: { implementationKey: "shared-runtime", version: 1 } }),
      ]),
    );
  });
});
