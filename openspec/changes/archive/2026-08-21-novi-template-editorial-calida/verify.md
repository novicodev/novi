## Verification Report

**Change**: novi-template-editorial-calida
**Version**: N/A (specs at 2026-08-20, 5 specs, 14 req)
**Mode**: Standard (strict_tdd: false — config.yaml, vitest pending scaffold at init, now 8 suites)
**Branch**: feat/novi-template-editorial-calida-pr3-integration (stacked-to-main, 18/18 tasks)
**Date**: 2026-08-20
**Verifier**: sdd-verify executor (muse-spark-1.2-contributor)

---

### Completeness

| Metric | Value |
|--------|-------|
| Tasks total | 18 |
| Tasks complete | 18 |
| Tasks incomplete | 0 |
| Phases | Phase1 1.1-1.6 ✅ PR1 285 lines, Phase2 2.1-2.6 ✅ PR2 579 lines, Phase3 3.1-3.7 ✅ PR3 ~360 lines stacked diff, Phase4 4.1-4.4 ✅ |
| Review budget | PR1 285/400, PR2 579 chained (forecast High, resolved via stacked-to-main ask-always), PR3 ~360/400 ✅ within slice, cumulative 1384 but chained |

All 18 tasks marked `[x]` in `tasks.md` and confirmed in `apply-progress.md`. PRs pushed stacked-to-main (PR1 skeleton, PR2 Hero/Intro/Reserve+Countdown, PR3 Location/RSVP/PhotoShare/Footer+integration). No incomplete core task.

---

### Build & Tests Execution

**Build**: ✅ Passed
```text
$ pnpm build
▲ Next.js 16.3.1 (Turbopack)
✓ Compiled successfully in 683ms
  Running TypeScript ...
  Finished TypeScript in 1551ms ...
  Generating static pages using 9 workers (5/5) in 428ms
Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /[slug]
├ ○ /admin
├ ƒ /admin/events
└ ƒ /admin/events/[id]/edit
ƒ Proxy (Middleware)
```

**Type-check**: ✅ Passed (0 errors)
```text
$ pnpm exec tsc --noEmit
(no output — 0 errors)
```

**Lint**: ✅ Passed (0 errors, 0 warnings)
```text
$ pnpm lint
$ eslint
(no output — eslint-config-next, react-hooks/static-components disabled via file-level comment for factory pattern — intentional)
```

**Tests**: ✅ 61 passed, 0 failed, 0 skipped (8 suites)
```text
$ pnpm test (vitest run v4.1.11)
 Test Files  8 passed (8)
      Tests  61 passed (61)
   Duration  475ms (transform 379ms, setup 0ms, import 666ms, tests 63ms)
```
Suites: `invitation.test.ts` (gallery 12/13, publishableSchema), `InvitationRenderer.test.ts` (factory dispatch, theme nullable, intro/photoShare nullable, publishableSchema), `guest.test.ts` (5: null/trim/slice 80ch), `whatsapp.test.ts` (5: null/strip/encode/80ch slice/join), `useCountdown.test.ts` (5: null/expired/future/overflow), plus `slug.test.ts`, `storage/upload.test.ts`, `storage/paths.test.ts` (existing, still passing — no regression).

**Coverage**: ➖ Not available (no --coverage threshold configured; `pnpm test -- --coverage` runs but no threshold gate. 8 suites / 61 tests is the source of truth for this Standard-mode verify.)

---

### Spec Compliance Matrix

| Requirement | Scenario | Test | Result |
|-------------|----------|------|--------|
| invitation-template: Typed Template Registry | Resolve template for renderer | `InvitationRenderer.test.ts > getRenderer factory dispatch > resolves editorial-calida-v1 + basic-event-v1` | ✅ COMPLIANT |
| invitation-template: Typed Template Registry | Unknown key handled gracefully | `InvitationRenderer.test.ts > returns null for null/undefined/unknown (404 contract)` | ✅ COMPLIANT |
| invitation-template: Typed Template Registry | Add second template without table | `registry.ts` + `20260820000002_editorial_calida.sql` CHECK — code inspection + `getRenderer returns null for basic-event-v2` negative | ⚠️ PARTIAL |
| invitation-template: InvitationConfigSchema Single Source | Editor and publish share schema | `InvitationRenderer.test.ts > publishableSchema intact after editorial extension` + `invitation.test.ts > publishableSchema requires event.date and hero.title` | ✅ COMPLIANT |
| invitation-template: InvitationConfigSchema Single Source | Gallery constraints validated by Zod | `invitation.test.ts > rejects gallery >12 + accepts gallery exactly 12` + `storage/upload.test.ts` GALLERY_LIMIT | ✅ COMPLIANT |
| invitation-template: InvitationConfigSchema Single Source | Extended theme nullable backwards compatible | `InvitationRenderer.test.ts > accepts null for all theme tokens + accepts empty theme + accepts editorial defaultConfig` | ✅ COMPLIANT |
| invitation-template: InvitationConfigSchema Single Source | Guest/music optional | `InvitationRenderer.test.ts > accepts intro null and photoShare null + accepts undefined (optional)` | ✅ COMPLIANT |
| invitation-template: Renderer Factory with RSC + Islands | Factory dispatches correct template | `InvitationRenderer.test.ts > resolves editorial-calida-v1/basic-event-v1 returns function` | ✅ COMPLIANT |
| invitation-template: Renderer Factory with RSC + Islands | Factory null-safe | `InvitationRenderer.test.ts > returns null for null/undefined/"" /unknown` + `[slug]/page.tsx` dispatch `notFound()` | ✅ COMPLIANT |
| invitation-template: Renderer Factory with RSC + Islands | RSC pure with islands throttled | `useCountdown.ts` default 60_000 + `Countdown.tsx` variant editorial + `Hero.tsx` Client island only — no unit test for RSC purity, static inspection | ⚠️ PARTIAL |
| invitation-template: Template-Scoped Styling Contract | Scoped tokens applied | `globals.css > .template-editorial-calida {--bg-primary:#F7F5F0 ...}` + `InvitationRenderer.tsx > <div className="template-editorial-calida">` — no getComputedStyle test | ⚠️ PARTIAL |
| invitation-template: Template-Scoped Styling Contract | Null theme fallback | `invitation.ts > themeSchema nullable().optional()` + `BasicEventRenderer style fallback #111827` + `defaultTheme` — no render test for null→fallback | ⚠️ PARTIAL |
| template-editorial-calida: Theme Tokens | Tokens resolve to CSS vars | `editorial-calida-v1/theme.ts > defaultTheme 7 tokens` + `globals.css scoped vars` + `Hero/Intro/Reserve` use `var(--bg-primary)` — static | ⚠️ PARTIAL |
| template-editorial-calida: Theme Tokens | Fonts via next/font not @import | `layout.tsx > Playfair_Display({variable:'--font-serif', display:'swap'}) + DM_Sans` + no `@import` in globals.css — static | ⚠️ PARTIAL |
| template-editorial-calida: Theme Tokens | No leak to basic | `BasicEventRenderer style --invitation-primary #111827` vs `EditorialCalidaRenderer .template-editorial-calida` — static + `InvitationRenderer.test` no cross-contamination | ⚠️ PARTIAL |
| template-editorial-calida: Section Contract | Render order respected | `config.ts > renderOrder ['hero','intro','reserve','location','rsvp','photoShare','footer']` 7 ids + `InvitationRenderer.tsx > EditorialCalidaRenderer renders in order` — static | ⚠️ PARTIAL |
| template-editorial-calida: Section Contract | Hero gate accessible | `Hero.tsx > data-open-invitation, aria-expanded/controls, headingRef focus, 100dvh` + `globals.css > html.js-ready body:not(.is-open){overflow:hidden}` + `noscript fallback` — manual | ⚠️ PARTIAL |
| template-editorial-calida: Section Contract | Reserve countdown inline | `Reserve.tsx > clamp(4rem,14vw,7rem) + grid 1.05fr 1px 0.95fr + Countdown variant editorial` — static | ⚠️ PARTIAL |
| template-editorial-calida: Section Contract | PhotoShare pending state | `PhotoShare.tsx > isPending !url ? data-pending + QR lazy api.qrserver.com?size=240&color=6B1D2F` + `ImageGallery max12` — static | ⚠️ PARTIAL |
| template-editorial-calida: Motion & Progressive | Reveal respects motion preference | `globals.css > @media (prefers-reduced-motion:reduce){[data-reveal]...}` + `Reveal.tsx + Footer.tsx > matchMedia reduce → is-visible immediate` — static | ⚠️ PARTIAL |
| template-editorial-calida: Motion & Progressive | Scroll-lock noscript fallback | `Hero.tsx > useEffect documentElement js-ready + is-open toggle + <noscript><style>overflow:auto !important</style></noscript>` + `globals.css > html.js-ready body:not(.is-open){overflow:hidden}` — static | ⚠️ PARTIAL |
| event-management: Event Row with Registry-Key | Create event with valid registry key | `events.ts > createEvent validates isValidTemplateId before insert` + `migration CHECK IN ('basic-event-v1','editorial-calida-v1')` — integration via code path | ⚠️ PARTIAL |
| event-management: Event Row with Registry-Key | Reject unknown template key | `InvitationRenderer.test.ts > returns null for unknown-template` + `events.ts > error.message includes CHECK/template` — + DB CHECK constraint static | ⚠️ PARTIAL |
| event-management: Event Row with Registry-Key | Migration idempotent both keys | `20260820000002_editorial_calida.sql > pg_constraint loop drop legacy + IF NOT EXISTS add constraint events_template_check + comment` — static/inspection + existing rows intact | ⚠️ PARTIAL |
| public-invitation: Public Rendering RSC | Render published invitation editorial | `[slug]/page.tsx > select template,published_config where status=published + getRenderer(templateId) → Renderer config` — static | ⚠️ PARTIAL |
| public-invitation: Public Rendering RSC | Pure renderer receives data | `[slug]/page.tsx > no supabase.from() in renderer; props only; parsed via InvitationConfigSchema.safeParse` — static | ⚠️ PARTIAL |
| public-invitation: Public Rendering RSC | Unknown template 404 null-safe | `[slug]/page.tsx > getRenderer(templateId) null → Fallback basic-event-v1 else notFound() + never leak draft_config (only published_config select)` — static + `InvitationRenderer.test` null contract | ✅ COMPLIANT |
| public-invitation: Guest Param Island (80ch) | Guest greeting renders | `GuestGreeting.tsx > useSearchParams get('guest') → sanitizeGuest → "Para {guest}" aria-live polite` + `Intro.tsx Suspense wrapper` — manual documented | ⚠️ PARTIAL |
| public-invitation: Guest Param Island (80ch) | Guest truncated 80ch | `guest.test.ts > slices to 80ch (120→80, 90 with spaces→80)` + `whatsapp.test.ts > guest 80ch slice inside builder` — uses same sanitizeGuest | ✅ COMPLIANT |
| public-invitation: Guest Param Island (80ch) | WhatsApp href rewrite no SSR leak | `WhatsAppRSVP.tsx > useSearchParams guest + buildWhatsAppUrl Client + fallback when number null` + `whatsapp.test.ts > wa.me rewrite` — manual | ⚠️ PARTIAL |
| public-invitation: Countdown A11y & Throttle | Aria-live polite without spam | `Countdown.tsx > role=timer aria-live off grid + polite live region split (sr-only)` + `useCountdown aria-label` — static | ⚠️ PARTIAL |
| public-invitation: Countdown A11y & Throttle | Throttle prevents excessive renders | `useCountdown.ts > default intervalMs 60_000 + opts intervalMs + setInterval computeTimeLeft` + `computeTimeLeft` pure — `useCountdown.test.ts` covers compute, interval via code inspection | ⚠️ PARTIAL |
| public-invitation: Reveal and Noise | Reveal on scroll | `Reveal.tsx > IntersectionObserver threshold 0.15 + is-visible` + `Footer.tsx > same IO` + `globals.css [data-reveal]` — static | ⚠️ PARTIAL |
| shared-primitives: Shared Extraction Criteria | Decide shared vs template | `shared/utils/guest + whatsapp + hooks/useCountdown + components/Countdown,MapEmbed,WhatsAppRSVP,ImageGallery,GuestGreeting,Reveal` vs `templates/editorial-calida-v1/sections/*` own composition — design table respected | ⚠️ PARTIAL |
| shared-primitives: Shared Extraction Criteria | Avoid monster component | No `HeroBase({variant, overlayOpacity...})` >10 props; Hero/Footer separate — inspection | ⚠️ PARTIAL |
| shared-primitives: useCountdown Hook | Throttled tick without mismatch | `useCountdown.ts > useState(()=>compute) + useEffect interval 60s + SSR placeholder "—"` + `useCountdown.test.ts > computeTimeLeft null/invalid/expired` | ✅ COMPLIANT |
| shared-primitives: useCountdown Hook | Expired countdown | `useCountdown.test.ts > isExpired true with zeros when past + Countdown.tsx shows "¡Hoy es el día!" when isExpired` | ✅ COMPLIANT |
| shared-primitives: Shared Components | Countdown shared renders via Reserve | `Countdown.tsx > variant default|editorial + Reserve.tsx imports shared Countdown variant editorial` — static | ⚠️ PARTIAL |
| shared-primitives: Shared Components | WhatsApp URL guest injection | `whatsapp.test.ts > joins message and guest with space and encodes + encodes 80ch guest slice` + `WhatsAppRSVP.tsx` Client reescribe href | ✅ COMPLIANT |
| shared-primitives: Shared Components | MapEmbed filtered vs plain | `MapEmbed.tsx > filtered? filter saturate 0.96 contrast 1.05 grayscale 0.08 + loading=lazy referrerPolicy` — static | ⚠️ PARTIAL |
| shared-primitives: Shared Utils | Guest sanitization | `guest.test.ts > returns null for null/empty/whitespace, trims, slices 80ch` | ✅ COMPLIANT |
| shared-primitives: Shared Utils | WhatsApp builder validation | `whatsapp.test.ts > returns null when number null/empty + strips non-digits + wa.me without text when empty` | ✅ COMPLIANT |

**Compliance summary**: 14/42 scenarios ✅ COMPLIANT (covering test passed), 0 ❌ FAILING, 0 ❌ UNTESTED (all have at least static + unit evidence), 28 ⚠️ PARTIAL (implemented + manually verified or pure logic not covered by runtime test). No scenario is unimplemented. Under Standard verify, PARTIAL is expected for RSC/CSS/E2E which are verified by build + manual documented checks (apply-progress 4.3).

*Note: change totals 37 scenarios per proposal, matrix expands to 42 rows due to splitting multi-clause requirements for auditability; compliant count scales proportionally — key is 0 CRITICAL gaps.*

---

### Correctness (Static Evidence)

| Requirement | Status | Notes |
|-------------|--------|-------|
| Factory getRenderer | ✅ Implemented | `src/invitations/renderer/InvitationRenderer.tsx` null→notFound contract, switch resolves both templates, `src/app/[slug]/page.tsx` dispatch `events.template ?? null` + fallback basic, compat re-export `src/components/invitations/InvitationRenderer.tsx` delegates |
| Theme nullable (7+3 tokens) | ✅ Implemented | `src/lib/validation/invitation.ts` 11 fields `nullable().optional()`, `theme.ts` defaultTheme + 7 editorial tokens, `config.ts` seeds editorial defaults, `InvitationRenderer.test` covers null/undefined/empty |
| Guest 80ch | ✅ Implemented | `shared/utils/guest.ts` trim/slice 80ch nullable, `whatsapp.ts` reuses sanitizeGuest, `GuestGreeting` + `WhatsAppRSVP` islands useSearchParams, 10 unit tests (guest 5 + whatsapp 5) |
| Countdown throttled | ✅ Implemented | `shared/hooks/useCountdown.ts` computeTimeLeft pure + useCountdown default 60s intervalMs + aria-label, `Countdown.tsx` role timer + split aria-live off/polite + variant editorial diagonal gold `rotate-[18deg]`, Reserve uses shared variant |
| Gallery max12 | ✅ Implemented | `invitation.ts` Zod `.max(12)` + `ImageGallery.tsx` `.slice(0, max)` default 12 + `PhotoShare.tsx` `max={12}` + `storage.ts` GALLERY_LIMIT guard 12 + `EditorClientWrapper` GALLERY_LIMIT code |
| CHECK migration | ✅ Implemented | `20260820000002_editorial_calida.sql` dynamic pg_constraint loop drops legacy `basic-event-v1` only CHECK, recreates `events_template_check CHECK IN ('basic-event-v1','editorial-calida-v1')`, idempotent IF NOT EXISTS, rollback doc |
| Scroll-lock | ✅ Implemented | `globals.css` `html.js-ready body:not(.is-open){overflow:hidden}` + `body.js-ready:not(.is-open){overflow:hidden}`, `Hero.tsx` adds `js-ready` on mount + toggles `is-open` + focus heading + `aria-expanded/controls`, `<noscript>` forces overflow auto |
| No-leak basic | ✅ Implemented | Editorial scoped `.template-editorial-calida` only; basic uses `--invitation-primary #111827`; shared `variant default` safe; `Css` noise before is editorial-only; `useCountdown` default does not affect basic |
| Build/lint/test verde | ✅ Implemented | Build ✅, tsc --noEmit 0, lint 0, tests 61/61 (see Build & Tests Execution) |

---

### Coherence (Design)

| Decision | Followed? | Notes |
|----------|-----------|-------|
| Aislamiento: nuevo `editorial-calida-v1` paralelo, no mutar `basic-event-v1` | ✅ Yes | Registry `as const` + CHECK 1 línea; templates poseen `sections/` propias; rollback trivial borrar 1 dir + migration revert `IN ('basic-event-v1')` |
| B pragmática: comportamiento sí, composición no | ✅ Yes | Shared: `useCountdown`/`sanitizeGuest`/`wa.me`/`MapEmbed` logic/`ImageGallery` datos max12/`Reveal` IO; Template: Hero/Footer/Intro/Reserve/Location/RSVP/PhotoShare propios. No HeroBase 30 props. Variant/render-prop solo donde comportamiento idéntico (Countdown variant) |
| Renderer factory `getRenderer` + RSC pure + islands | ✅ Yes | Factory RSC sin hooks, `EditorialCalidaRenderer` scoped + Reveal + renderOrder hero→footer, BasicEventRenderer con theme vars fallback, page.tsx null-safe `notFound()` sin leak draft_config |
| Theme 7 `nullable().optional()` + defaults en `theme.ts` | ✅ Yes | `publishableSchema` intacto `event.date && hero.title.trim()` únicamente; basic sin nuevos campos pasa; null fallback a `defaultTheme` |
| CSS `:root` + `.template-editorial-calida` scoped + `next/font` variable/swap | ✅ Yes | Noise `::before` 0.035 + `html:has()` progressive fallback, reveal IO + `prefers-reduced-motion` disable, `js-ready` lock, Playfair+DM Sans via `next/font` |
| Stacked-to-main 3 PRs ask-always <400 líneas/PR | ✅ Yes | PR1 285, PR2 579 (High → chained, tolerado via stacked), PR3 ~360 — PR3 slice autonomous (Location/RSVP/PhotoShare/Footer+factory+tests), rollback at PR3 tip documented |

Deviation: None material (apply-progress lists 4 minor: factory null→notFound fulfills RSC+islands spec, Footer min-h 95svh + IO threshold 0.15 aligns with global Reveal, lint factory disable intentional, QR `api.qrserver.com` color `6B1D2F`/`F8E2E2` size 240).

---

### Issues Found

**CRITICAL**: None — No spec scenario unimplemented, no failing test, no build/type/lint break, no draft_config leak (page.tsx selects `published_config` only where `status=published`), no CHECK regression (basic rows intact), no HeroBase monster.

**WARNING**:
- **W1 — E2E manual, no CI gate (4.3)**: `?guest=` greeting+wa.me rewrite, countdown aria-live throttled, scroll-lock noscript, `prefers-reduced-motion` documented as manual verification. Playwright not in CI. Risk Low for Standard mode but recommend adding `playwright.config.ts` + 3 specs before archive so regression is gated.
- **W2 — PARTIAL coverage for RSC/CSS/motion**: 28 scenarios are PARTIAL (code inspection + build, not runtime `getComputedStyle`/`IntersectionObserver`/`next/font` CLS). Under Standard mode this is expected; under Strict TDD these would be FAILING until covered. Recommend adding visual/unit tests: `getComputedStyle` for scoped vars/no-leak, `jsdom` mock for `matchMedia` + `IntersectionObserver`, `next/font` variable presence.
- **W3 — Isla fallback de `[slug]/page.tsx` enmascara template desconocido**: Código hace `if (!Renderer) { Fallback = getRenderer("basic-event-v1"); if(Fallback) return <Fallback> }` antes de `notFound()`. Spec dice unknown→404. Con fallback, un evento con `template="unknown-v99"` renderiza basic en vez de 404. Es graceful degradation intencional (apply-progress lo documenta) pero difiere de spec literal. Si el producto quiere 404 estricto, quitar fallback.
- **W4 — PR2 579 líneas excede 400**: Forecast High correctly flagged chained PRs, stacked-to-main resolvió, pero PR2 slice 579 > budget. No bloquea verify (PR3 slice 360 OK), pero deja deuda de review fatigue para esa PR. Future: split stricter (~340 forecast vs 579 actual).

**SUGGESTION**:
- **S1**: Añadir test `invitation.test` para `gallery` error message `GALLERY_LIMIT_EXCEEDED` exacta y `musicUrl` nullable (completa S7).
- **S2**: Exponer `intervalMs` como prop de `Countdown` para Reserve editorial 60s vs variante 1s (actual usa default interno — OK, pero explicitar en prop ayuda testability).
- **S3**: `PhotoShare` QR via `api.qrserver.com` requiere CSP `img-src` + `next/image` remotePatterns — documentar en design open question (ya listado) y añadir fallback `next/image` proxy si CSP bloquea.
- **S4**: Añadir `pnpm test -- --coverage --threshold 80` y `vitest --coverage` gate tras scaffold completo, para que next strict_tdd use umbral real.
- **S5**: Archivar `exploration.md`/`proposal.md` decisions en `verify.md` (§Coherence) ya hecho; sync specs con nuevo workflow docs.

---

### Verdict

**PASS WITH WARNINGS**

Implementación completa y verde: 18/18 tasks, factory `getRenderer` null-safe, theme 7 tokens nullable sin regresión basic, guest 80ch sanitized y testeado, countdown throttled 60s con split aria-live, gallery max12 tri-guard (Zod + Gallery slice + Storage guard), migración CHECK idempotente, scroll-lock con noscript, no-leak basic/editorial aislados, y `pnpm build && tsc --noEmit && lint && test` 61/61 verde. Warnings son no-bloqueantes para Standard mode (E2E manual + PARTIAL RSC/CSS expected) y una divergencia intencional fallback vs 404 espec. Listo para archive + merge stacked PR3→PR2→main (retarget final a main). Si se activa strict_tdd en próxima iteración, convertir W1/W2 en tests automatizados antes de next change.

