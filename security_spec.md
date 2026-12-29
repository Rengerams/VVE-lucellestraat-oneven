# Security Specification — VvE Lucellestraat Firestore

## Data Invariants
1. **Identity Integrity:** Every document in `/pollVotes/{voteId}` and `/dossierVerifications/{recordId}` must store `ownerUid == request.auth.uid`. For `/pollVotes/{voteId}`, `voteId` must strictly equal `request.auth.uid` so each verified Google account casts at most one live ballot.
2. **Email Verification:** All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero PII Exposure:** Poll and verification records store only anonymous/optional apartment unit labels, poll choices, status enums, and non-PII notes; emails and user profiles are never written to shared collections.
4. **Immutable Ownership & Creation Time:** `ownerUid`, `voteId`/`recordId`, `visibility`, and `createdAt` cannot be modified after creation.
5. **Server Timestamps:** `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. **Strict Schema & Bounds:** Every string length, enum value, and integer range (`appSatireRating` 1..5) is validated inside `isValidPollVote` and `isValidVerification`, and `affectedKeys().hasOnly(...)` guards all updates.
7. **Scoped Queries:** `allow list` enforces `isSignedIn() && resource.data.visibility == 'shared'`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write to `/pollVotes/{uid}` or `/dossierVerifications/{id}`.
2. Write with unverified email (`request.auth.token.email_verified == false`).
3. Voting under another user's `voteId` (`voteId != request.auth.uid`).
4. Setting `ownerUid` to another user's UID on create.
5. Injecting a shadow/ghost field (`isAdmin: true` or `email: "leak@example.com"`).
6. Oversized `unit` string (`length > 24`) or `comment` (`length > 400`).
7. Invalid enum value (e.g. `ubo: "hacked"`, `status: "approved_forever"`).
8. Out-of-bounds `appSatireRating` (`0`, `6`, or `"5"` string).
9. Spoofing client `createdAt` or `updatedAt` instead of `request.time`.
10. Updating `ownerUid`, `voteId`, `visibility`, or `createdAt` on an existing document.
11. Deleting or updating another user's `pollVotes` or `dossierVerifications` document (non-admin).
12. Invalid path ID containing `.` or `/` or length > 128 (`"bad.id/foo"`).
