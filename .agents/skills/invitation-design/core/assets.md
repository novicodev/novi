# Asset Contract

Before generating or fetching an asset, write an asset manifest. Every entry must earn its bytes and have a fallback.

```json
{
  "assets": [{
    "id": "rose-corner",
    "purpose": "decorative-corner",
    "source": "generated",
    "reusable": true,
    "sections": ["hero", "rsvp"],
    "format": "webp",
    "fallback": "css-botanical-corner"
  }]
}
```

Source assets in this order: **CSS → SVG → existing project asset → licensed external asset → generated asset**. Client gallery photos are never generated or substituted. Reuse compatible assets before adding another variant. Generated assets are justified only when detail, photography, or a non-recolorable rich ornament materially improves the design.

The manifest must record purpose, source, reuse, sections, format, licensing/source attribution when relevant, and fallback. Delete or do not ship unused planned assets.
