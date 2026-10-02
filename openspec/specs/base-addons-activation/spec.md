# Base invitation and paid private onboarding

This contract implements #235 and ADR 0024. It supersedes the commercial acquisition and package-authorization decisions in #269 / ADR 0023; historical package/template/brief data remains readable.

## Requirement: Commercial intent is not access

The public visitor MUST configure a stable catalog design, existing variant and zero to four approved addons before submitting a minimum contact request. The server MUST validate all selection identifiers, preserve consent/rate limiting/idempotency, and write only `service_requests`. Requested addons and navigation markers MUST NOT authorize private fields, uploads, guests or runtime behavior.

## Requirement: Base plus explicit grants

The canonical resolver MUST include hosts, dress code, gifts, main photo, logo and WhatsApp. It MUST ignore package arrays. Music, gallery, envelope motion and Novi RSVP require persisted grants. Novi RSVP MUST replace base WhatsApp; explicit contradictory grants MUST fail closed. Guest management MUST require Novi RSVP. Internal grants MUST remain a separate audited administrative surface.

## Requirement: Confirmation and activation are separate

An administrator MUST review final addons initialized from request intent and confirm the order; an empty selection MUST be valid without a redundant checkbox. The shared public commercial metadata MUST compute the base plus selected addon price on the server. A negotiated total MUST preserve the calculated total and require a reason. Full payment, half payment (rounded up to one COP) or a custom amount MUST determine the existing activation threshold. Confirmation MUST create a shared-runtime project with NULL package/template, without grants/token. A stale reviewed request/intake revision MUST be rejected. Confirmation MUST atomically persist an immutable itemized commercial snapshot (design, base, addon IDs/names/prices, calculated/agreed totals, currency, adjustment reason and payment mode/amount). Requested design/addons MUST remain unchanged when final scope differs. Historical orders without a breakdown MUST remain untouched.

Activation MUST atomically verify accepted scope, defined price, final addons and sufficient confirmed payments, or an audited exception. NULL deposit MUST mean the total is required. The order MUST serialize payment changes and activation. Concurrent/double activation MUST create one access and one activation; stale commercial revisions MUST be rejected. Creating, rotating or reopening an access MUST NOT bypass these conditions.

## Requirement: Private access follows current payment and effective grants

Each protected server operation MUST resolve current payment readiness and effective grants. Refunded/invalidated payments MUST block private operations until regularized or excepted. Existing published invitations MUST NOT be automatically changed. Music questions, gallery uploads and Novi configuration MUST be unavailable without grants; WhatsApp contact MUST disappear when Novi RSVP is effective. New production onboarding MUST finish without a creative brief.

## Requirement: Historical records survive

Old public intake mutations and automatic cleanup MUST stop. The old link MUST show its current situation and wait for confirmation. Administrative promotion MUST preserve raw facts and asset paths, remove the staging owner atomically, and keep access unavailable before payment. Historical briefs/packages/templates MUST remain readable without authorizing capabilities.

Existing private access MUST be recorded as preexisting without fabricating payments. Operational guest/organizer evidence MUST preserve the audited Novi RSVP/guest management cases. Other projects MUST retain data/access without unsupported addon grants. Standalone organizers MUST remain operational.

## Requirement: Release is separately reviewed

Database migrations MUST be append-only. Deployment MUST inventory migration drift and snapshot production before any pending package-capability migration, review exact evidence/backfill recipients, and check equivalence after applying the reviewed sequence. Implementation MUST verify baseline, local integration, affected browser journeys and 390/1440 layouts. Implementation MUST NOT migrate production or merge its own PR.
