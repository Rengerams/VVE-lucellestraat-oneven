# Security Specification — VvE Lucellestraat Firestore

## Data Invariants
1. **Identity Integrity:** Every document in `/pollVotes/{voteId}`, `/dossierVerifications/{recordId}`, `/gameScores/{scoreId}`, and `/alvShouts/{shoutId}` must store `ownerUid == request.auth.uid`. For `/pollVotes`, `/gameScores`, and `/alvShouts`, the document ID must strictly equal `request.auth.uid` so each verified Google account holds at most one live ballot, leaderboard entry, and street banner.
2. **Email Verification:** All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero PII Exposure:** Shared collections store only anonymous/optional apartment unit labels, callsigns, game metrics, poll choices, status enums, and non-PII notes; emails and user profiles are never written to shared collections.
4. **Immutable Ownership & Creation Time:** `ownerUid`, `voteId`/`recordId`/`scoreId`/`shoutId`, `visibility`, and `createdAt` cannot be modified after creation.
5. **Server Timestamps:** `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. **Strict Schema & Bounds:** Every string length, enum value, and integer range (`appSatireRating` 1..5, `score` 0..999999, `diplomaScore` 0..26, `collectedCount` 0..31) is validated inside `isValidPollVote`, `isValidVerification`, `isValidGameScore`, and `isValidAlvShout`, and `affectedKeys().hasOnly(...)` guards all updates.
7. **Scoped Queries:** `/pollVotes` and `/dossierVerifications` require `isSignedIn() && resource.data.visibility == 'shared'`. `/gameScores` and `/alvShouts` store zero PII and allow public `get`/`list` strictly scoped to `resource.data.visibility == 'shared'`, while all creates/updates/deletes still require verified sign-in and ownership.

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
