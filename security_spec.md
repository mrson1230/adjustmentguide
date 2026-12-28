# Security Specification (Payload-First TDD)

## 1. Data Invariants
1. All private user paths (`/users/{userId}/state/workspace`, `/users/{userId}/debts/{debtId}`, `/users/{userId}/contactLogs/{logId}`) are strictly readable and writable only by the owning authenticated user (`request.auth.uid == userId`).
2. Zero PII (no email, phone number, real name, resident ID) is stored inside `/sharedReviews/{reviewId}`.
3. Every `create` and `update` call enforces exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict types, length bounds, numeric bounds, and `request.time` server timestamps.
4. Every single-document ID path variable passes `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` (length <= 128).
5. `ownerId` and `createdAt` are immutable after creation.
6. Every `allow list` rule strictly evaluates `resource.data` (`resource.data.ownerId == request.auth.uid` for private collections, `resource.data.visibility == 'public'` for public reviews).

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users/userA/state/workspace` -> DENY
2. UserB attempting `get` on `/users/userA/debts/debt1` -> DENY
3. UserB attempting `list` on `/users/userA/contactLogs` -> DENY
4. UserA creating `/users/userA/debts/debt1` with spoofed `ownerId: "userB"` -> DENY
5. Shadow field injection on `/sharedReviews/r1` (`isAdmin: true`) -> DENY
6. ID poisoning on `/sharedReviews/<1.5KB junk>` -> DENY
7. Value poisoning on `/users/userA/debts/debt1` (`principalMan: -500` or `99999999`) -> DENY
8. Forged timestamp on `/sharedReviews/r1` (`createdAt: clientTimestamp`) -> DENY
9. Unverified email user writing to `/sharedReviews/r1` (`email_verified: false`) -> DENY
10. UserB deleting or updating UserA's `/sharedReviews/r1` -> DENY
11. UserA mutating immutable `createdAt` or `ownerId` on update -> DENY
12. Oversized string injection on `/sharedReviews/r1` (`content` > 800 chars) -> DENY
