# ADDED Requirements

## Requirement: Clear organizer workspace

The existing authenticated organizer portal MUST show separate totals for guest records, assigned seats, confirmed invitations and pending invitations. Search MUST match names and phone numbers without requiring accents, case or phone formatting. A response filter MUST combine with search while summary counts remain global. Empty lists, no matches and load failures MUST have distinct states.

Guest rows MUST be readable without exposing editable controls by default. An explicit edit form MUST provide the same name, optional contacts, seats, treatment and response controls on mobile and desktop. Creation and editing MUST use the shared guest validation schema, label every field, explain seat meaning and show errors next to fields. A failed operation MUST retain the draft and release its pending state; zero-row updates/deletions MUST NOT be reported as success. Repeating a new draft after a lost committed response MUST NOT create another guest.

## Requirement: Individual contact links

For a guest with an explicit international phone number, the portal MUST offer a WhatsApp chat link and an invitation link with prepared text containing only that guest's personalized RSVP URL. The organizer confirms sending in WhatsApp. Opening a link MUST NOT persist delivery state or change RSVP status.

The form MUST offer country-code selection and accept pasted international numbers. Existing ambiguous numbers MUST be preserved when editing unrelated fields, with WhatsApp actions unavailable until their country code is reviewed. Missing phones MUST NOT prevent guest creation. Missing invitation-link metadata MUST NOT produce an incorrect invitation link.

## Requirement: Preserve existing ownership and identity

All guest operations MUST continue to use the existing session/RLS boundary and preserve slug/token identity. Listing and writing are scoped to the signed-in organizer's slug. An optional readable event title MUST be resolved server-side from that organizer's own account; unauthenticated or revoked accounts receive no title/link metadata. Existing usernames, credentials, commercial permissions, public snapshots and Astro routing remain unchanged.

Deletion MUST explicitly identify the guest, explain the effect on their link and require confirmation. Logging out MUST report failure when it fails; successful logout clears private list state.

No migrations, mass messaging, production fixtures, automatic credential renaming or onboarding-activation changes are part of this change.

Guest email MUST NOT be shown, collected or searched in Organizer. Updates MUST preserve any previously stored email. Response badges MUST use green for confirmed, amber for pending and red for declined, retaining text and icons.
