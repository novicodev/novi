# Implementation Contract

Core event information must never depend on an enhancement. Build a semantic, usable static baseline before decoration, motion, music, or platform wiring.

## Degradation policy

| Failure | Required fallback |
|---|---|
| Custom font unavailable | System font stack with maintained hierarchy |
| Hero image/video unavailable | Designed color/gradient surface and readable copy |
| Decorative asset unavailable | Omit it without a layout gap |
| Audio unavailable | Hide or disable player without autoplay |
| JavaScript/motion unavailable | Static composition; no content loss |
| Countdown unavailable | Render confirmed event date/time, or semantic pending placeholder |
| Gallery item unavailable | Remove item without collapse |
| Map/action data pending | Label pending and disable or omit action |

Use valid language metadata, readable contrast, visible keyboard focus, and controls with at least 44px tap targets. A responsive invitation is a vertical story: fluid type with `clamp()`, a single breakpoint around 700–720px where useful, and no horizontal overflow.
