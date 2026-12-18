# Firestore Security Specification (Phase 0)

## 1. Data Invariants
- Every user profile at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
- Every subcollection document (`/wordbooks/{wordbookId}`, `/cards/{cardId}`, `/extensionCaptures/{captureId}`, `/examResults/{examId}`, `/mistakes/{mistakeId}`) requires verified owner authentication (`isOwner(userId)`), strict document ID validation (`isValidId()`), strict field allowlists (`hasOnly` / `hasAll`), explicit `.size()` bounds matching `firebase-blueprint.json`, immutable `ownerId` / `id` / `createdAt`, and server-timestamp enforcement (`request.time`).
- Completed exam attempts (`/examResults/{examId}`) are immutable after creation (`allow update: if false;`), while mistake notebook entries (`/mistakes/{mistakeId}`) only permit updates to `['lastWrongIndex', 'wrongCount', 'resolved', 'updatedAt']` (all other fields including `questionEn`, `options`, `correctIndex`, `ownerId`, and `createdAt` remain immutable).
- Audio recordings for ELSA pronunciation feedback are ephemeral in memory only and NEVER stored in Firestore or Storage.
- Global catch-all `{document=**}` denies all reads and writes by default.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/users/uidA/cards/card1` or `/users/uidA/mistakes/m1` -> PERMISSION_DENIED.
2. Unverified email (`email_verified: false`) attempting create/update on `/users/uidA` -> PERMISSION_DENIED.
3. Cross-tenant read/list on `/users/uidB/cards` or `/users/uidB/examResults` by `uidA` -> PERMISSION_DENIED.
4. Cross-tenant write where `ownerId` is spoofed to `uidB` inside `/users/uidA/mistakes/m1` -> PERMISSION_DENIED.
5. Shadow field injection (`isAdmin: true` or `role: 'admin'`) on `/users/uidA` or `/examResults` create/update -> PERMISSION_DENIED.
6. Oversized ID injection (`examId` or `mistakeId` > 128 chars or with `/../`) -> PERMISSION_DENIED.
7. Resource exhaustion string > 900 chars in `passageOrScriptEn` or > 500 chars in `explanationVi` -> PERMISSION_DENIED.
8. Unbounded or invalid `options` array (> 4 elements or < 2 elements or non-string item) in `mistakes` -> PERMISSION_DENIED.
9. Client-forged `createdAt` or `updatedAt` not matching `request.time` -> PERMISSION_DENIED.
10. Mutating immutable `createdAt`, `ownerId`, or `correctIndex` on `mistakes` update, or attempting any update on `/examResults/{examId}` -> PERMISSION_DENIED.
11. Invalid `track` enum (e.g., `"sat"`) or out-of-range `scorePercent` (< 0 or > 100) / `correctIndex` (< 0 or > 3) -> PERMISSION_DENIED.
12. Reading `/test/connection` vs writing `/test/connection` -> writes to `/test/connection` are PERMISSION_DENIED.
