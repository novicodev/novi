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
            "guest-personalization": [
              "guest-greeting",
            ],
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
            "guest-greeting",
            "text-block",
            "event-date-time",
            "venue",
            "details",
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
          "visualPreset": {
            "allowedHeroFocalPoints": [
              "center",
              "top",
            ],
            "heroFocalPoint": "center",
            "id": "portrait",
            "surface": "base",
            "typeScale": "display",
          },
        },
        {
          "capabilityMatrix": {
            "countdown": [
              "countdown",
            ],
            "guest-personalization": [
              "guest-greeting",
            ],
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
            "guest-greeting",
            "text-block",
            "event-date-time",
            "countdown",
            "venue",
            "details",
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
          "visualPreset": {
            "allowedHeroFocalPoints": [
              "right",
              "center",
            ],
            "heroFocalPoint": "right",
            "id": "garden",
            "surface": "soft",
            "typeScale": "editorial",
          },
        },
        {
          "capabilityMatrix": {
            "countdown": [
              "countdown",
            ],
            "guest-personalization": [
              "guest-greeting",
            ],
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
          "designPlanKey": "night-ceremony",
          "layoutKey": "night-editorial",
          "primitiveOrder": [
            "hero-media",
            "guest-greeting",
            "text-block",
            "event-date-time",
            "countdown",
            "details",
            "venue",
            "rsvp",
            "gallery",
            "music",
            "footer",
          ],
          "variants": {
            "details": "statement",
            "hero": "editorial-overlay",
            "rsvp": "cta",
          },
          "visualPreset": {
            "allowedHeroFocalPoints": [
              "left",
              "center",
            ],
            "heroFocalPoint": "left",
            "id": "night",
            "surface": "contrast",
            "typeScale": "editorial",
          },
        },
        {
          "capabilityMatrix": {
            "countdown": [
              "countdown",
            ],
            "guest-personalization": [
              "guest-greeting",
            ],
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
          "designPlanKey": "artwork-ceremony",
          "layoutKey": "artwork-celebration",
          "primitiveOrder": [
            "hero-media",
            "guest-greeting",
            "event-date-time",
            "text-block",
            "venue",
            "details",
            "countdown",
            "rsvp",
            "gallery",
            "music",
            "footer",
          ],
          "variants": {
            "details": "split",
            "hero": "artwork-cover",
            "rsvp": "inline",
          },
          "visualPreset": {
            "allowedHeroFocalPoints": [
              "top",
              "center",
            ],
            "heroFocalPoint": "top",
            "id": "artwork",
            "surface": "media",
            "typeScale": "compact",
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
