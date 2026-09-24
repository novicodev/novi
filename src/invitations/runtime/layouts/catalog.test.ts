import { describe, expect, it } from "vitest";
import { RUNTIME_CAPABILITIES, SHARED_RUNTIME_LAYOUT_KEYS } from "../types";
import {
  getSharedRuntimeLayout,
  isSharedRuntimeCapabilitySupportedByLayout,
  isSharedRuntimeLayoutTupleAllowed,
  SHARED_RUNTIME_LAYOUT_CATALOG,
  SHARED_RUNTIME_PRIMITIVE_KEYS,
} from "./catalog";

describe("shared runtime layout catalog", () => {
  it("defines every closed layout with deterministic primitive choreography", () => {
    expect(SHARED_RUNTIME_LAYOUT_CATALOG.map((layout) => layout.layoutKey)).toEqual(
      SHARED_RUNTIME_LAYOUT_KEYS,
    );
    expect(SHARED_RUNTIME_LAYOUT_CATALOG).toMatchInlineSnapshot(`
      [
        {
          "capabilityMatrix": {
            "countdown": [
              "countdown",
            ],
            "guest-personalization": [],
            "music": [
              "music",
            ],
            "rsvp-whatsapp": [
              "rsvp",
            ],
            "venue-map": [
              "venue",
            ],
          },
          "designPlanKey": "celebration-portrait",
          "layoutKey": "portrait-ceremony",
          "primitiveOrder": [
            "hero-media",
            "text-block",
            "event-date-time",
            "venue",
            "countdown",
            "rsvp",
            "gallery",
            "music",
            "footer",
          ],
          "variants": {
            "details": "stacked-cards",
            "hero": "framed-portrait",
            "rsvp": "inline",
          },
        },
        {
          "capabilityMatrix": {
            "countdown": [
              "countdown",
            ],
            "guest-personalization": [],
            "music": [
              "music",
            ],
            "rsvp-whatsapp": [
              "rsvp",
            ],
            "venue-map": [
              "venue",
            ],
          },
          "designPlanKey": "garden-ceremony",
          "layoutKey": "garden-editorial",
          "primitiveOrder": [
            "hero-media",
            "text-block",
            "event-date-time",
            "countdown",
            "venue",
            "gallery",
            "rsvp",
            "music",
            "footer",
          ],
          "variants": {
            "details": "timeline",
            "hero": "full-bleed",
            "rsvp": "cta",
          },
        },
      ]
    `);
  });

  it("maps every capability to allowed primitives without component references", () => {
    for (const layout of SHARED_RUNTIME_LAYOUT_CATALOG) {
      expect(Object.keys(layout.capabilityMatrix).sort()).toEqual([...RUNTIME_CAPABILITIES].sort());
      for (const primitiveKeys of Object.values(layout.capabilityMatrix)) {
        expect(primitiveKeys.every((key) => SHARED_RUNTIME_PRIMITIVE_KEYS.includes(key))).toBe(true);
      }
    }
  });

  it("accepts only cataloged layout, plan, and variant tuples", () => {
    const portrait = getSharedRuntimeLayout("portrait-ceremony");
    expect(isSharedRuntimeLayoutTupleAllowed(portrait)).toBe(true);
    expect(
      isSharedRuntimeLayoutTupleAllowed({
        ...portrait,
        variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
      }),
    ).toBe(false);
  });

  it("requires every capability primitive to appear in the fixed layout choreography", () => {
    for (const layout of SHARED_RUNTIME_LAYOUT_CATALOG) {
      for (const capability of RUNTIME_CAPABILITIES) {
        expect(isSharedRuntimeCapabilitySupportedByLayout({ layoutKey: layout.layoutKey, capability })).toBe(true);
      }
    }
  });
});
