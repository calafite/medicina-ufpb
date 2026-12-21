## Why

An independent student initiative needs one place to register interest, compare applicants' standing within a participating cohort, and share a UFPB gallery maintained by authorized Medicina students.

## What Changes

- Add a Portuguese public entry and UFPB gallery.
- Add applicant registration, estimates from correct-answer counts, later entry of official scores, and a member leaderboard that separates estimates from official results and hides identities.
- Add a restricted veteran workspace for viewing submissions and uploading authorized gallery photos.
- Keep real data intake disabled in the initial build; use a deterministic synthetic cohort and explicitly fictional cutoff.

## Capabilities

### New Capabilities
- `medicina-portal`: applicant ranking and restricted veteran operations.

### Modified Capabilities

None.

## Impact

Next.js and TypeScript, Vercel Node runtime, MongoDB. Production requires a data owner, approved field and retention policy, access provisioning, a cutoff methodology, and licensed gallery material. No SISU integration or official claims.
