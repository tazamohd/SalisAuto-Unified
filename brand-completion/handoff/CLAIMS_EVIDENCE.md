# Claims evidence — what brand materials may and may not say

Researched from the repository on 2026-10-02. Paths are relative to the repository root.
Every capability statement in this package (sales deck, posts, carousel, store captions,
reels) was checked against this list. Re-check before publishing: the product moves.

## Product state (governs every claim)

- The code is implemented and tested against PostgreSQL in CI, but **there is no production
  API or database yet**. The deployed web app runs on demo (mock) data
  (`app/.env.example`, `LEGAL_REVIEW_REQUIRED.md`).
- The 2026-09-05 final verification recommended **NO-GO** for release
  (`docs/unification/FINAL_VERIFICATION.md`). Open blocker BLK-013: rendered capabilities
  without backend collections (`docs/MASTER_GAP_REPORT.md`).
- Native iOS/Android builds are **not published** to the App Store or Google Play
  (`app/src/screens/native/native-build.ts`).

Approved wording: **"Built and tested — pre-launch"**. Never "live", "deployed at",
"trusted by", "general availability".

## Capabilities the materials may describe (implemented, UI + API, pre-launch)

| Capability | Evidence |
|---|---|
| Job cards with an enforced stage flow (check-in → inspection → estimate → repair → QC → delivery → invoiced → closed) | `packages/contract/src/entities/jobCard.ts`, `server/src/routes/workshop.ts` |
| Appointments and online booking | `/appointments`, `/customer-portal/booking`, `server/src/routes/appointment-reminders.ts` (sending needs a messaging provider — not connected) |
| Estimates with role spending limits and separation of duties; customer approval screen | `server/src/routes/estimates.ts`, `approvals.ts`, `estimate-otp.ts` |
| Vehicle inspections with findings and photos | `/workshop-inspection`, `server/src/routes/inspection.ts` |
| VAT invoices, credit and debit notes, amounts in integer halalas | `server/src/routes/invoices.ts`, `debit-notes.ts` |
| Parts, inventory and procurement | `/inventory`, `server/src/routes/inventory.ts`, `procurement.ts` |
| Double-entry ledger postings from invoices, payments and goods receipt | `server/src/accounting/posting.ts` |
| CRM and call centre | `server/src/routes/crm.ts`, `call-center.ts` |
| Customer, technician, supplier and kiosk portals | golden paths in `docs/MASTER_GAP_REPORT.md` |
| Role-based access: 14 business roles, 34 permission modules | `packages/contract/src/rbac.ts` |
| Arabic-first, right-to-left interface | `project-control/STATUS.json` (404 of 432 screens Arabic-verified) |

## Integrations — status to show

| Integration | Status label used in this package |
|---|---|
| ZATCA Phase 1 (QR, hash chain) | Implemented |
| ZATCA Phase 2 (UBL, XAdES, clearance/reporting) | Built; tested against a local mock only — pending Fatoora onboarding and tax-adviser sign-off |
| SMS / OTP | Planned — no provider connected |
| WhatsApp messaging | Planned — adapter is mock only |
| Payment gateways | Planned — no adapter |
| Email delivery | Planned — provider undecided |
| VIN decoding | Implemented (offline) |
| OBD scan tools, QC vision | Planned — mock adapters only |
| AI assistance | Built; off by default; requires provider agreement and legal sign-off |
| Accounting software (QuickBooks/Xero/Odoo) | Not integrated — generic CSV export only |
| Parts brands (Bosch, Denso, Continental, Shell) | **No partnership.** Do not show their logos. |

## Prohibited claims (found in older material — do not reuse)

- "ZATCA Phase 2 compliant / certified", "Fatoora portal integration", "ZATCA-compliant from day one".
- Any measured result: "91% faster approvals", "+25% throughput", "-40% procurement", "+30% fleet utilisation". There are no deployments to measure.
- "SMS-verified e-signatures" (the SMS transport is not connected).
- "AI-powered" as a live feature; "real-time tracking" as a live service.
- "The only DMS purpose-built for Saudi" (unverifiable superlative).
- Saudi data residency or hosting location (no host chosen).
- Any security superlative ("never breached").
- App-store availability, ratings or download badges.
- Specific promotions without full, approved terms (`LEGAL_REVIEW_REQUIRED.md`).
