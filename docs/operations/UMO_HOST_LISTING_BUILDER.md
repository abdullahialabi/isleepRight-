# UMO Milestone 1 — Host Property Onboarding & Listing Builder

## Scope

This milestone adds a structured host listing workflow to the existing iSleepRight partner workspace. It does not replace the current authentication, property, rate-plan, calendar, reservation, payment or marketplace foundations.

## Host workflow

1. Sign in using the existing verified iSleepRight partner account.
2. Create a property using the supported accommodation category and location details. The listing must have a street address and map coordinates before it can be submitted.
3. Complete host and operating details, check-in/out times, guest policies, emergency contact, exact-address visibility and host/privacy acknowledgement.
4. Add buildings or accommodation areas where relevant.
5. Add room types. Private rooms, shared rooms and dormitories are separate room kinds; room type is not a physical room.
6. Add each physical room unit to a room type and optionally assign it to a building.
7. Add the actual beds inside each physical room unit, including bed type, dimensions and bunk position.
8. Add property-wide and room-specific amenities from the controlled catalogue.
9. Declare facilities and their guest rules.
10. Declare safety equipment and emergency information. Each item distinguishes available, unavailable, not applicable and not confirmed.
11. Upload categorised property, room, bathroom, amenity, safety and surrounding-area photos. Captions and alt text are supported. Property cover photo and photo ordering can be changed while the media is pending review.
12. Add nearby places and attractions, or explicitly confirm there are none.
13. Upload host identity and ownership / authority evidence. The evidence bucket is private. Managers may upload their own identity and authority-to-let evidence; only the organisation owner can submit ownership evidence.
14. Review the server-generated completion checklist and guest-facing preview.
15. Complete the existing rate-plan and availability calendar setup, then submit for verification.

Drafts are persisted as records are saved. Hosts can leave the workspace and return to continue the draft.

## Roles and access

- Organisation owner: organisation-wide property access, verification evidence, property team assignment and revocation.
- Property manager: access only to properties assigned to them, subject to the listing permissions assigned by the owner.
- Property staff: assigned-property read-only access through a limited projection; private host contacts, exact address, coordinates and evidence are not returned. Listing structure and inventory changes are disabled.
- iSleepRight administrator: review access remains protected by the existing AAL2 requirement.

A manager or staff member must already have an iSleepRight account before the owner assigns their email to a property. Invitation delivery is part of the later team-management milestone.

## Submission and review rules

The database completion function checks host/privacy acknowledgement, property identity and address, identity and authority evidence, room types, physical units, beds, room dimensions, bathroom details, room amenities, safety declarations, facilities, property cover photo, room photo and nearby-place declaration.

Submission also retains the existing active rate-plan, nightly-rate and available-inventory checks. The frontend checklist is informative; the database RPC is authoritative.

Partner uploads remain pending moderation. A partner cannot approve their own photos or evidence. Admin approval publishes the listing and approves its pending media; rejection leaves the listing unpublished and marks pending media/evidence for review.

## Storage

Two private buckets are declared in `supabase/config.toml`:

- `property-media`: JPEG, PNG and WebP, maximum 10 MB.
- `property-evidence`: PDF, JPEG and PNG, maximum 10 MB.

The production workflow provisions these buckets through the Supabase Storage CLI after applying database migrations. Do not create or edit Supabase-managed Storage rows directly with SQL. Media is served through short-lived signed URLs after listing publication and media approval. Identity and ownership evidence is never guest-facing.

## Safety and legal notices

Safety information is host-declared and is not a building, fire, safety or legal certification. The host terms and privacy acknowledgement text in this milestone is a draft for product testing. A complete legal terms document, privacy notice, POPIA retention schedule and rights-request process must be reviewed and approved before public launch.

## Test checklist

- Create a draft property with complete address and map coordinates.
- Save and reload the workspace; confirm all saved details persist.
- Add two room types, including a dormitory.
- Add multiple physical units and beds, including upper/lower bunks.
- Add property and room amenities.
- Add facilities and safety declarations using each status.
- Upload property and room photos; confirm captions, alt text, cover selection and ordering.
- Upload host identity and ownership / authority evidence.
- Add nearby places or confirm none.
- Assign an existing account as a manager; confirm the manager can see only the assigned property. Revoke access and confirm access is removed.
- Confirm the checklist blocks submission until required sections are complete.
- Complete the existing rate plan and calendar setup, then submit.
- As an administrator with AAL2, inspect evidence and media, then approve or reject.
- Confirm approved photos appear on the guest-facing listing and unapproved photos do not.
- Confirm no guest-facing query returns the property's exact street address.

## Deliberate exclusions

Reservation-triggered exact-address reveal, booking operations beyond the existing reservation and inventory foundation, full staff invitation delivery, finance and owner settlements, payouts, advanced portfolio analytics and channel integrations remain in later milestones.


## Production deployment

The GitHub Actions workflow targets the iSleepRight Supabase project `ummydvrqtyuqcnbgclrq`. It requires one secret in the GitHub `production` environment: `SUPABASE_ACCESS_TOKEN`. Supabase CLI v3 uses the explicit project reference and its short-lived project-scoped database login, so a database URL or database password does not need to be stored in GitHub. The workflow applies migrations, provisions the private `property-media` and `property-evidence` buckets from `supabase/config.toml`, runs advisors, and deploys the three Edge Functions.
