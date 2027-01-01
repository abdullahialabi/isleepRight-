# UMO Phase 1 — Host Property Onboarding & Listing Builder

**Status:** Implemented on the feature branch; awaiting CI, migration review, merge and deployment.  
**Source of truth:** UMO's *Isleepright Host Property Onboarding & Listing Builder — Developer Specification, v1.0 (1 January 2027)*.

## Host workflow

1. A verified partner owner or manager opens a draft property from the existing partner workspace.
2. The host saves the property profile, address/map pin, guest-facing summary and description, target guest types, languages, operations and guest policies, contacts, and address-privacy preference.
3. The host records acceptance of the versioned host terms and privacy notice.
4. The host uploads private identity, ownership/authority, business-registration or address evidence as applicable.
5. The host defines buildings, room types, physical room/dormitory units and individual beds/berths.
6. The host records room and property amenities, facilities, safety declarations, nearby places and linked photographs.
7. The host configures rates and physical availability using the existing inventory manager.
8. The host checks the completion list, opens the guest preview, confirms accuracy, and submits for review.
9. An AAL2 administrator inspects the listing, private documents and photographs, records a decision note, then approves or requests changes.

## Data and inventory rules

- Room type, physical room unit, bed/berth and sellable inventory are separate records.
- Private rooms are sold per room; dormitories are sold per bed.
- Bunk frames have separately recorded upper and lower berths.
- Bed dimensions can be recorded in centimetres and marked approximate.
- Guest capacity is compared with declared physical beds. An exception requires a written host reason and administrator approval; hosts cannot approve their own override.
- Calendar quantities are checked against active physical rooms or beds by the server-side inventory RPC.
- Preview confirmation is invalidated whenever relevant listing, media, verification, rate or availability data changes.

## Security

- Supabase Auth and PostgreSQL remain the identity and application-data authority.
- Tenant-owned records use RLS and property/organisation membership checks.
- Identity and authority evidence and listing photographs are stored in private Storage buckets and served through short-lived signed URLs.
- Hosts cannot write reviewer-controlled document/media statuses, platform-verification flags, distance-source values or capacity-override approval status.
- Listing decisions require an AAL2 administrator, prevent self-review and write verification history.
- CCTV declarations cannot identify bedrooms or bathrooms as coverage areas.
- Host safety declarations are not presented as independent safety or legal certification.

## Explicit Phase 1 boundaries / launch gates

- The supplied specification does not provide approved legal wording for the host terms and privacy notice. Consent versioning and capture are implemented, but the approved full legal documents must be supplied before real hosts are asked to accept them.
- Email verification is inherited from the existing Supabase Auth flow. SMS/phone OTP is not configured as a separate verification path.
- Image uploads validate type, size and minimum dimensions, retain the original privately and create an optimised WebP preview. Malware scanning and a formal report/takedown workflow are not connected yet; uploads remain private pending human review.
- Nearby-place distances are explicitly host-supplied; platform geocoding/distance verification is not claimed.
- The builder reuses the existing rate/calendar manager. Advanced seasonal pricing, taxes/fees, deposits and stay restrictions remain follow-on booking work.
- Guest search/booking presentation, booking operations and notifications, staff invitations, owner payouts/settlements and finance reconciliation are later milestones. This feature does not claim those workflows are complete.

## Release sequence

1. Run the frontend build and full local Supabase migration/pgTAP suite.
2. Apply the additive migration to the correct iSleepRight Supabase project.
3. Merge the feature branch into main.
4. Confirm Cloudflare Worker deployment and smoke-test the partner workspace, host listing builder and AAL2 admin review.
5. Give UMO the deployed test URL and test account instructions.

No production migration or deployment should be treated as complete until the corresponding tool result confirms it.
