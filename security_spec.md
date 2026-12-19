# Security Specification — UniConnect DBU Firestore Rules

## 1. Data Invariants
1. **DBU Microsoft Email Enforcement**: Student accounts created via Firebase Auth must authenticate with a verified `@dbu.edu.et` email (`request.auth.token.email_verified == true && request.auth.token.email.matches('(?i)^[^@\\s]+@dbu\\.edu\\.et$')`). Organizer accounts may also optionally sign in with a verified `@dbu.edu.et` Microsoft account.
2. **No Self-Assigned Admin**: Users may create `/users/{uid}` only with `role` in `['student', 'organizer']`, never `'admin'`. `verificationStatus` on organizer self-creation must be `'pending'`.
3. **Immutable Identity & Timestamps**: `uid`, `email`, `role`, `createdAt`, `ownerUid`, `studentUid`, `applicantUid`, and `recipientUid` cannot be modified after creation. `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **PII Isolation**: `/users/{uid}` contains email/phone/studentIdNumber and is strictly readable only by the owner (`request.auth.uid == userId`) or an admin. Blanket `list` queries on `/users` are denied for non-admins.
5. **Relational Integrity**: Creating a `/tickets/{ticketId}` document requires `exists(/databases/$(database)/documents/events/$(incoming().eventId))`.
6. **Terminal State Locking**: Events with `status == 'archived'`, tickets with `status == 'cancelled'`, certificates with `verificationStatus == 'revoked'`, and applications with `status` in `['approved', 'rejected']` cannot be mutated by non-admins.
7. **Strict Key Allowlists & Size Bounds**: Every `isValid[Entity]()` helper checks `keys().hasAll(...)`, `keys().hasOnly(...)`, string `.size()` limits, list `.size()` limits, and `isValidId()` regex guards (`^[a-zA-Z0-9_\\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Non-DBU Student Sign-Up**: Creating `/users/u1` with `email: "hacker@gmail.com"`, `role: "student"` -> `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Accessing `/users/u2` as `email: "petrosgeto7@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: Creating `/users/u3` with `role: "admin"` -> `PERMISSION_DENIED`.
4. **Role Escalation Update**: Updating `/users/u3` to change `role` from `"student"` to `"admin"` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Updating `/users/u3` with extra key `isVerified: true` -> `PERMISSION_DENIED`.
6. **Cross-User PII Read**: Authenticated student `u1` calling `get` on `/users/u2` -> `PERMISSION_DENIED`.
7. **Blanket User List Scraping**: Non-admin running `list` on `/users` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/events/` with a 200-char ID containing invalid characters (`$$$`) -> `PERMISSION_DENIED`.
9. **Orphaned Ticket Creation**: Creating `/tickets/t1` referencing non-existent `eventId: "missing-event"` -> `PERMISSION_DENIED`.
10. **Forged Ticket Owner**: Student `u1` creating `/tickets/t2` with `studentUid: "u2"` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Non-admin updating a `cancelled` ticket back to `valid` -> `PERMISSION_DENIED`.
12. **Client-Spoofed Timestamp**: Creating `/events/evt-1` with a past/future hardcoded `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
