# Phase 0: Payload-First Security Specification (`security_spec.md`)

## 1. Data Invariants & Master Source of Truth

1. **Master Administrator Invariant**: Only the verified portfolio owner (`request.auth.token.email == 'cloud.service.pe@gmail.com'` with `request.auth.token.email_verified == true` OR a user whose UID exists in `/admins/$(request.auth.uid)` with `email_verified == true`) can create, update, or delete records in `/portfolio_profile/{profileId}` and `/projects/{projectId}`.
2. **Identity Integrity Invariant**: Every write to `/portfolio_profile/{profileId}` and `/projects/{projectId}` must have `incoming().ownerUid == request.auth.uid`. On update, `ownerUid` and `createdAt` are strictly immutable (`incoming().ownerUid == existing().ownerUid && incoming().createdAt == existing().createdAt`).
3. **Temporal Integrity Invariant**: All `createdAt` (on create) and `updatedAt` (on create and update) fields must equal `request.time`. Client-forged timestamps are rejected.
4. **Query Enforcer & Public Read Boundary**: Public visitors may only `get` or `list` documents in `/portfolio_profile` and `/projects` where `resource.data.isPublic == true`. Non-public drafts can only be read by the verified administrator who owns them (`resource.data.ownerUid == request.auth.uid`).
5. **Path Variable & Volumetric Guard**: Every single-document ID (`adminId`, `profileId`, `projectId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128`. Every string field has an explicit upper bound matching `firebase-blueprint.json`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 (Unverified Email Spoof)**: Authenticated user with `email: 'cloud.service.pe@gmail.com'` but `email_verified: false` attempts to update `/portfolio_profile/main`. -> `PERMISSION_DENIED`
2. **Payload 2 (Shadow Field Injection on Profile)**: Verified admin attempts to update `/portfolio_profile/main` with an undeclared field `isSuperAdmin: true`. -> `PERMISSION_DENIED` (blocked by `hasOnly` in `isValidPortfolioProfile` and `affectedKeys().hasOnly(...)`).
3. **Payload 3 (Owner UID Spoofing on Project Create)**: Verified admin attempts to create `/projects/proj-1` with `ownerUid: "someone-else-uid"`. -> `PERMISSION_DENIED` (blocked by `data.ownerUid == request.auth.uid`).
4. **Payload 4 (Immortal Field Mutation on Project Update)**: Verified admin attempts to mutate `createdAt` or `ownerUid` during an update on `/projects/proj-1`. -> `PERMISSION_DENIED`.
5. **Payload 5 (Forged Client Timestamp)**: Verified admin sends `updatedAt: Timestamp.fromMillis(1700000000000)` instead of `serverTimestamp()` (`request.time`). -> `PERMISSION_DENIED`.
6. **Payload 6 (ID Poisoning / Oversized Document ID)**: Attacker attempts to create `/projects/invalid$id!with*spaces` or a 200-char ID. -> `PERMISSION_DENIED` (blocked by `isValidId`).
7. **Payload 7 (Value Poisoning on Whitelisted Key)**: Verified admin updates `title` on `/projects/proj-1` with a boolean `true` or a 5,000-character string (exceeding `maxLength: 120`). -> `PERMISSION_DENIED` (blocked by `isValidPortfolioProject(incoming())` wrapping the `allow update` block).
8. **Payload 8 (Invalid Category Enum)**: Verified admin creates a project with `category: "crypto_scam"` not in the blueprint enum. -> `PERMISSION_DENIED`.
9. **Payload 9 (Unauthorized Draft Scraping via List Query)**: Anonymous user runs an unfiltered `list` query on `/projects` where a draft has `isPublic: false`. -> `PERMISSION_DENIED` (blocked by `allow list: if existing().isPublic == true || ...`).
10. **Payload 10 (Self-Privilege Escalation in `/admins`)**: Non-admin user attempts to create `/admins/{theirUid}` with `role: "owner"`. -> `PERMISSION_DENIED` (only bootstrapped verified owner `cloud.service.pe@gmail.com` can create their admin record).
11. **Payload 11 (Admin Record Mutation)**: Any user attempts to update an existing `/admins/{adminId}` document to change `uid` or `role`. -> `PERMISSION_DENIED` (`allow update: if false;`).
12. **Payload 12 (Anonymous Write Attempt)**: Unauthenticated visitor attempts to delete `/projects/zynlo`. -> `PERMISSION_DENIED`.
