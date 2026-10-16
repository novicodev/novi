# Meta Contact after a persisted request

`RequestSuccess` maps an explicit WhatsApp click to Meta `Contact`. Pixel and CAPI use the same UUID as the persisted internal `WhatsAppClick`; retries reuse it. This measures opening the contact channel, not a sent/received WhatsApp message. Lead and Purchase keep their existing meaning.

## Validation

- RED: new Pixel, CAPI mapping and endpoint tests failed before implementation (6 failures).
- `pnpm lint`: passed, 0 errors and 13 existing warnings.
- `pnpm typecheck`: passed.
- `pnpm test --maxWorkers=2`: 177 files / 1,421 tests passed. The default parallel run hit a 5-second timeout in the unrelated admin requests UI test; that file passed alone (4 tests), then the complete suite passed with 2 workers.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-contact-stack pnpm test:integration tests/integration/meta-capi.test.ts tests/integration/advertising-consent.test.ts tests/integration/commercial-analytics.test.ts`: 17 tests passed against the local consent stack at `127.0.0.1:55331` (Postgres `55332`). Initial attempts used a stale local test URL / mismatched CLI workdir; both were corrected before the passing run. No hosted credentials were used.
- `pnpm test:integration tests/integration/meta-capi.test.ts`: verifies shared Contact identity, retry deduplication, immediate delivery, cron recovery, historical/non-consented exclusion and revocation, in addition to existing Lead/Purchase tests.
- `NEXT_PUBLIC_META_PIXEL_ID=12345 META_CAPI_ENABLED=false NEXT_PUBLIC_WHATSAPP_NUMBER=573244196436 pnpm test:e2e e2e/meta-contact.spec.ts`: 2 Chromium journeys passed, including a fresh production `pnpm build` and `next start`. Verifies no Contact before clicking, shared persisted/browser ID, granted/denied consent, an intact WhatsApp link and retry deduplication. Meta SDK is intercepted; server delivery tests use HTTP mocks.
- Local SQL postflight: `commercial_analytics_events` RLS remains enabled; anon SELECT, authenticated INSERT and anon claim execution remain denied; service_role claim execution remains allowed.
- `git diff --check`: passed.

## Migration and release

Review `20261016000950_meta_whatsapp_contact.sql` before deployment. It adds one nullable consent revision column to the existing internal sink and extends the private scoped claim for new eligible WhatsApp clicks. No new public grants, tables, packages, environment variables, or backfill. The NULL default excludes historical clicks. Runtime begin/finish authorization and consent revocation remain authoritative; direct delivery and cron share the existing lease/acknowledgement path.

The migration was executed only against the local consent database. Production migration, merge, deployment and Meta Test Events reception/deduplication remain pending. Apply the reviewed migration before releasing the app, then select Contact alongside Lead/Purchase for dataset `1080908944554204`. Verify matching browser/server IDs using the current test code, and confirm the token belongs to this dataset before enabling CAPI.

Rollback: disable `META_CAPI_ENABLED` to pause server sends and deploy the previous app version to stop browser Contact. Preserve evidence and the nullable column; restore the previous scoped claim using a reviewed forward migration if necessary. Do not delete historical events or restore revoked consent.
