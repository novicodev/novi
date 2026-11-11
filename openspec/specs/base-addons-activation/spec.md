# Base invitation and paid private onboarding

This contract implements #235 and ADR 0024. It supersedes the commercial acquisition and package-authorization decisions in #269 / ADR 0023; historical package/template/brief data remains readable.

## Requirement: Commercial intent is not access

The public visitor MUST configure a stable catalog design, existing variant and zero to four approved addons before submitting a minimum contact request. The server MUST validate all selection identifiers, preserve consent/rate limiting/idempotency, and write only `service_requests`. Requested addons and navigation markers MUST NOT authorize private fields, uploads, guests or runtime behavior.

## Requirement: Reviewed public commercial evidence

The approved base price MUST be 59,900 COP, with addon prices from the canonical commercial catalog. Immediately before submitting, the visitor MUST see design/variant, base, individual addon lines, currency, total and current event type/date. Returning to the existing configurator MUST preserve contact, note, consent, event type and date in memory. Optional addon demo links MUST exist only for curated destinations and MUST NOT toggle selection.

The server MUST calculate the quote from validated selection IDs and persist versioned immutable evidence in `service_requests.commercial_snapshot`. Request and order snapshots MUST share canonical price evidence without using the administrative order schema for intake. A missing or changed reviewed quote for a selected design MUST return the current evidence for explicit review, without insertion or accepting arbitrary client amounts. The next submit MUST compare the reviewed evidence again.

Both initial retries and insertion races MUST return the existing row's reference and snapshot by exact idempotency hash. An unrelated unique violation MUST fail safely. Historical rows and legacy intake without a selection MUST remain NULL (Por confirmar), with no invented backfill. Old links MUST retain variant selection without requiring a template. Public requests MUST NOT create projects, assets, grants, tokens or private onboarding access.

## Requirement: Base plus explicit grants

The canonical resolver MUST include hosts, dress code, gifts, main photo, logo and WhatsApp. It MUST ignore package arrays. Music, gallery, envelope motion and Novi RSVP require persisted grants. Novi RSVP MUST replace base WhatsApp; explicit contradictory grants MUST fail closed. Guest management MUST require Novi RSVP. Internal grants MUST remain a separate audited administrative surface.

## Requirement: Confirmation and activation are separate

An administrator MUST review one editable order selection prefilled from the persisted request snapshot (legacy fields only as fallback) and confirm the order; an empty selection MUST be valid without a redundant checkbox. The shared public commercial metadata MUST compute the base plus selected addon price on the server. A negotiated total MUST preserve the calculated total and require a reason. Full payment, half payment (rounded up to one COP) or a custom amount MUST determine the existing activation threshold. Confirmation MUST create a shared-runtime project with NULL package/template, without grants/token. A stale reviewed request/intake revision MUST be rejected. Confirmation MUST atomically persist an immutable itemized commercial snapshot (design, base, addon IDs/names/prices, calculated/agreed totals, currency, adjustment reason and payment mode/amount). Requested design/addons MUST remain unchanged when final scope differs. Historical orders without a breakdown MUST remain untouched. Admin MUST display the original quoted identity, variant, addon names/prices and total from request evidence, or Por confirmar when absent, with existing source attribution and project/payment access. If the saved total differs from current pricing, honoring it MUST use the existing explicit adjustment reason and audit. Request evidence and order closure snapshots MUST NOT become parallel editable public selections.

Activation MUST atomically verify accepted scope, defined price, final addons and sufficient confirmed payments, or an audited exception. NULL deposit MUST mean the total is required. The order MUST serialize payment changes and activation. Concurrent/double activation MUST create one access and one activation; stale commercial revisions MUST be rejected. Creating, rotating or reopening an access MUST NOT bypass these conditions.

## Requirement: Private access follows current payment and effective grants

Each protected server operation MUST resolve current payment readiness and effective grants. Refunded/invalidated payments MUST block private operations until regularized or excepted. Existing published invitations MUST NOT be automatically changed. Music questions, gallery uploads and Novi configuration MUST be unavailable without grants; WhatsApp contact MUST disappear when Novi RSVP is effective. New production onboarding MUST finish without a creative brief.

## Requirement: Historical records survive

Old public intake mutations and automatic cleanup MUST stop. The old link MUST show its current situation and wait for confirmation. Administrative promotion MUST preserve raw facts and asset paths, remove the staging owner atomically, and keep access unavailable before payment. Historical briefs/packages/templates MUST remain readable without authorizing capabilities.

Existing private access MUST be recorded as preexisting without fabricating payments. Operational guest/organizer evidence MUST preserve the audited Novi RSVP/guest management cases. Other projects MUST retain data/access without unsupported addon grants. Standalone organizers MUST remain operational.

## Requirement: Release is separately reviewed

Database migrations MUST be append-only. Deployment MUST inventory migration drift and snapshot production before any pending package-capability migration, review exact evidence/backfill recipients, and check equivalence after applying the reviewed sequence. Implementation MUST verify baseline, local integration, affected browser journeys and 390/1440 layouts. Implementation MUST NOT migrate production or merge its own PR.

## Requirement: Deliverable scope and explicit delivery destination (#336)

Administrative confirmation MUST select delivery destination (`astro` or `novi`)
explicitly and preserve commercial design and variant identity in the immutable
order snapshot. Family, readiness, demo kind and missing recipe MUST NOT choose
the destination. Existing snapshots without destination remain Por confirmar.

Novi confirmation MUST pin an existing exact release/recipe and reject unsupported
addons before hierarchy creation. Production settings under #278 MUST match this
release and variant; closure MUST NOT populate settings or bypass payment/media
checks. No new registry, rendering pipeline or lifecycle is introduced.

Astro confirmation MUST NOT require a React recipe. For every selected extra the
administrator MUST explicitly confirm availability and record reviewed operational
evidence in the same snapshot. Changing design/variant/addons/destination requires
reviewing that confirmation again. Selecting Astro alone MUST NOT bypass addon
validation, and an Astro order MUST NOT enter Novi production. Existing independent
Astro deployments and commercial/payment operations remain unchanged.

Public configuration/quote/new submission MUST preserve valid commercial addon
intent independently of React recipe support. The quote MUST use canonical catalog
prices and clearly state that final availability requires administrative
confirmation. Request intent MUST NOT grant entitlements, create private access or
guarantee production support. Unknown/duplicate addons and invalid design/variant
selections MUST still be rejected. Saved snapshots MUST be displayed unchanged,
with no silent removal of extras. Exact idempotent retries MUST reuse the original
reference/snapshot; new closures MUST NOT reuse historical evidence as support.
Prices, adjustments, payment/grant authorization and historical NULL values remain
unchanged. See ADR 0034.
