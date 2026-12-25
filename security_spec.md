# Security Specification — SAHULATMART.pk

## Data Invariants
1. Default-deny catch-all blocks every unspecified collection and path.
2. Only verified admins (`admins/{uid}` or verified runtime admin email `raomujahid243@gmail.com`) can modify catalog products, loyalty tiers, social reward rules, store settings, approve/reject social submissions, delete reviews, or read customer contact messages.
3. User PII (`users/{uid}`) and orders (`orders/{orderId}`), reward history (`rewardHistory/{entryId}`), and social submissions (`socialSubmissions/{submissionId}`) are strictly scoped to the owning user (`uid == request.auth.uid`) or verified admin.
4. Social submissions must always start in `status == 'pending'`, require `disclosureAccepted == true`, and cannot be self-approved by customers.
5. Vouchers cannot be altered by non-admin customers except a strictly bounded redemption (`usedCount == existing.usedCount + 1`, `usedCount <= usageLimit`, `totalDiscountCost` monotonic non-decreasing bounded by `maxDiscount` or `discountValue`).
6. Document IDs on single-document operations match `^[a-zA-Z0-9_-]+$` (`<= 128` chars).
7. Every string field and array field enforces explicit `.size()` limits matching `firebase-blueprint.json`.
8. Timestamps on creates/updates are checked against `request.time`.

## The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Order**: Customer A submits an order with `userId: "customer_b"`. Must fail (`PERMISSION_DENIED`).
2. **Self-Approved Social Claim**: Customer submits a social claim with `status: "approved"`. Must fail (`PERMISSION_DENIED`).
3. **Admin Privilege Escalation**: Customer writes `/admins/{ownUid}` or adds `role: "admin"` to `/users/{ownUid}`. Must fail (`PERMISSION_DENIED`).
4. **Shadow Field Injection on Voucher**: User attempts update on voucher adding `{ isUnlimited: true }`. Must fail (`PERMISSION_DENIED`).
5. **Email Spoofing**: Unverified token (`email_verified: false`) claims `email: "raomujahid243@gmail.com"` to read `/contactMessages`. Must fail (`PERMISSION_DENIED`).
6. **PII Blanket Read**: Customer A runs `getDoc('/users/customer_b')` or unbounded `getDocs('/users')`. Must fail (`PERMISSION_DENIED`).
7. **ID Poisoning**: Write to `/products/` with a 500-char or special-char document ID. Must fail (`PERMISSION_DENIED`).
8. **Value Poisoning on Review**: Review submitted with `rating: 99` or 5000-char `comment`. Must fail (`PERMISSION_DENIED`).
9. **Blanket Voucher Tampering**: Customer changes `discountValue` from `10` to `100` on an existing voucher. Must fail (`PERMISSION_DENIED`).
10. **Terminal State Bypass**: Customer tries to reopen or modify a `status: 'approved'` social submission. Must fail (`PERMISSION_DENIED`).
11. **Missing Disclosure Consent**: Social submission created with `disclosureAccepted: false`. Must fail (`PERMISSION_DENIED`).
12. **Client-Side Message Scraping**: Non-admin customer queries `/contactMessages`. Must fail (`PERMISSION_DENIED`).
