# Security Specification: Antrian Klinik Staff Dashboard

## 1. Data Invariants
1. **Identity Integrity**: Every document in `staff_profiles/{userId}`, `clinics/{clinicId}`, and `clinics/{clinicId}/queue_items/{itemId}` must bind `uid`/`ownerId` strictly to `request.auth.uid` on creation, and `email_verified` must be `true`.
2. **Master Gate**: A `QueueTicket` in `clinics/{clinicId}/queue_items/{itemId}` cannot exist unless its parent `clinics/{clinicId}` exists (or is created in the same atomic write) and belongs to `request.auth.uid`.
3. **Immutable Audit Fields**: `ownerId`, `clinicId`, `ticketNumber`, and `createdAt` cannot be modified after creation.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
5. **Terminal State Locking**: Once a `QueueTicket` status becomes `'completed'` or `'skipped'`, non-admin users cannot transition it again.
6. **Privilege Escalation Prevention**: `StaffProfile.role` is strictly constrained to `'staff'`; users cannot self-assign `'admin'`.

## 2. Dirty Dozen Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Attempt `get` or `write` on `clinics/userA` with `auth == null`.
2. **Unverified Email Write**: Attempt `create` on `clinics/userA` with `email_verified == false`.
3. **Cross-Tenant Ownership Spoof**: User B attempts `create` on `clinics/userB` with `ownerId: "userA"`.
4. **Privilege Escalation on StaffProfile**: User A attempts `create` on `staff_profiles/userA` with `role: "admin"`.
5. **Shadow / Ghost Field Injection**: User A attempts `create` or `update` on `clinics/userA` adding `"isVerified": true`.
6. **Path ID Poisoning (1KB+ ID)**: Attempt `create` on `clinics/userA/queue_items/<200-char-invalid-id!>` with non-alphanumeric chars or >128 chars.
7. **Denial-of-Wallet String Overflow**: Attempt `create` on `queue_items/item1` with `patientLabel` of 5,000 characters.
8. **Type Poisoning on Update**: Attempt `update` on `clinics/userA` setting `currentNumber: "999"` (string instead of int) or negative integer `-5`.
9. **Client Timestamp Spoofing**: Attempt `create` on `queue_items/item1` with a forged past `createdAt` instead of `request.time`.
10. **Immutable Field Tampering**: Attempt `update` on `queue_items/item1` changing `ticketNumber` or `ownerId`.
11. **Terminal State Resurrection**: Attempt `update` on `queue_items/item1` with existing `status: "completed"` back to `status: "waiting"`.
12. **Blanket List Query Scraping**: User B attempts `list` on `clinics/userA/queue_items` without matching `ownerId == request.auth.uid`.
