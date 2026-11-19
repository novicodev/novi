# Cinematic Motion Direction

Use for an invitation whose story depends on coordinated movement between visual beats. Extend the existing creative artifact and choreography; do not create a persisted scene schema, a configurable engine, or a mandatory animation stack.

## Compose a motion score

Before choosing components or libraries, record each significant transition in a short table:

| Beat / purpose | Focal relationship | Driver and progression | Reading hold / exit | Mobile / static equivalent |
| --- | --- | --- | --- | --- |
| Portrait opens into introduction | The same photograph yields space to the name, then the message | Native scroll moves the crop before revealing the reading plane; scrolling back restores it | Hold the message at full contrast before the next transformation | Recompose the crop above the message; static view keeps both in reading order |

Describe the start, midpoint and end; identify what remains continuous across the cut. Give each beat a dominant action, subordinate movement and a resting state. Avoid making every section enter with the same fade or moving all layers together. Express timed durations/easing or scroll ranges as initial hypotheses to inspect, not universal cinematic presets.

Keep navigation independent of the score. Visitors can stop, reverse, use anchors and reach RSVP without completing a sequence. Do not smooth, snap or intercept native scroll merely to obtain a cinematic effect. If scrub smoothing noticeably trails the visitor, reduce or remove it. Restrict sticky/pinned passages to moments whose transformation needs that space; do not pin practical information or forms.

## Photography, typography and atmosphere

- Plan crops and focal points at each beat and breakpoint. A photograph may open into the next composition instead of being replaced by an unrelated image. Preserve the subject; check faces and text collisions at intermediate progress, not just the endpoints. Keep approved client photography and its permissions intact.
- Reveal typography by semantic phrase or line when it helps hierarchy. Keep one complete accessible name in the document; hide decorative duplicates from assistive technology. Motion must not be the only way to receive the name, date or invitation text. Handle long names, font fallback and delayed font loading.
- Use light, material or shallow layer displacement to support the photographic space. Keep ambient movement subordinate to reading and interactive targets. Avoid random particles, constant zoom, large animated blur and independent floating ornaments without a narrative purpose.
- Provide a way to stop ongoing ambient movement; disable it for reduced motion and pause it when offscreen or the document is hidden. Pointer depth is optional for precise pointers, never required to reveal content; touch and keyboard keep the same information and actions.

## Choose technology after the creative gates

Inspect installed dependencies and actual consumers. Select the smallest implementation that expresses the score clearly; document the benefit before adding a dependency. Do not install a library simply because a registered skill mentions it.

| Need | Candidate / decision evidence |
| --- | --- |
| Isolated entrance, hover/focus response, ambient transform | CSS; IntersectionObserver for visibility. No general timeline needed. |
| A few continuous properties linked to one local passage | Native scroll timelines where target-browser behavior is verified, or a bounded requestAnimationFrame update. Provide an unsupported-browser static baseline. |
| Several overlapping, reversible stages with relative timing and breakpoint changes | Evaluate GSAP + ScrollTrigger against the native prototype. Prefer it when timeline coordination and cleanup reduce bespoke state; keep selectors and teardown scoped to this template. |
| React gesture or layout continuity, particularly when Motion is already installed | Evaluate Motion against that interaction. Do not add it alongside GSAP for duplicate ownership of the same properties. |

Keep initial HTML usable before hydration and dynamic imports resolve. Scope browser-only setup to a client boundary and clean up frames, observers, media listeners, timelines and styles on unmount or preference changes. Scope cleanup to owned instances, not all animations in the document. Refresh measurements after relevant media/font changes without changing the visitor's scroll position. A failed enhancement leaves readable content in normal flow.

## Recompose for access and performance

- Derive mobile pacing from available reading space and image crops; do not just scale the desktop timeline. Check short landscape, browser toolbar changes, rotation, text zoom and long content. When sticky space cannot contain the content, use normal flow rather than clipping or hiding information.
- Reduced motion removes spatial travel, parallax and loops, including when the preference changes during the visit. Preserve hierarchy and final information in a static composition. Provide a discoverable static mode for a heavily choreographed experience.
- Keep focus order consistent with the visible reading plane. Do not leave focus inside a layer made inert or invisible by scroll; test keyboard traversal into and out of pinned passages. Dialogs need contained focus, Escape and focus return; never animate the form or its error/status message out of reach.
- Reserve image dimensions and reading space. Prioritize the opening image; defer later images, serve appropriately sized modern formats, and retain useful alt text and visible information when media fails. Do not make image decoding a blocking intro.
- Prefer transform/opacity where suitable. Masks, clip-path, filters and will-change are not proof of compositor acceleration; profile their actual paint/memory cost. Avoid continuous React state updates for scroll. Suspend inactive work and remove will-change when it is no longer useful.
- Set project-specific image, JavaScript and motion budgets before implementation. Measure representative scrolling with browser performance tools, including frame/long-task behavior, layout shifts and rasterization. Report device, viewport, cache/network and throttle conditions. Reduce painted area or simplify layers before adding effects to compensate for poor performance.

## Review the moving sequence

Render → inspect → critique → refine → inspect again. Capture narrow, wide and risky intermediate viewports; record screenshots at the start, midpoint and end of each signature transition. Also scroll forward/backward and capture a short video or browser trace: screenshots alone cannot prove rhythm, responsiveness or frame pacing.

Exercise anchors, keyboard/focus, touch, reduced motion, static mode, no JS, unavailable media, slow loading, resize and return navigation. Include a real RSVP token and local service evidence before claiming RSVP verified; never submit client responses as visual QA. Compare equivalent static/moving views for content parity.

Return the motion score, chosen technology and rejected alternatives, asset provenance, meaningful visual refinements, capture/trace paths, technical checks and unverified conditions. Distinguish desktop emulation from physical mobile testing and local lifecycle checks from production evidence. Do not claim cinematic quality, accessible interaction or mobile fluidity solely from a build or unit test pass.
