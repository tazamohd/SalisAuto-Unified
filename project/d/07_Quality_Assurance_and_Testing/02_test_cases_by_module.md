# Test Cases by Module

| | |
|---|---|
| **Audience** | QA engineers, developers, UAT participants, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_qa_strategy.md](01_qa_strategy.md) · [03_bug_triage_and_release_criteria.md](03_bug_triage_and_release_criteria.md) · [../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md](../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md) · [../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md](../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md) |

## Summary

This document catalogues the test cases QA executes per module family, aligned to the navigation groups and the 36-module end-to-end suite that passed in October 2025. Each case names the precondition, the steps, and the expected result. Detailed scripts live in the test repository; this is the handbook-level index used for UAT planning and release sign-off.

## Case identifiers and conventions

- Case IDs follow `TC-<GROUP>-<NNN>`, for example `TC-BILL-004`.
- Every case names the role executing it and the `data-testid` selectors it relies on.
- Cases are tagged P0 (release-blocking), P1 (must pass before GA of the feature), or P2 (regression).
- Bilingual cases run twice: once in English, once in Arabic with RTL assertions.

## Authentication and tenancy

| ID | Case | Expected |
|---|---|---|
| TC-AUTH-001 | Login with valid credentials, land on role dashboard | Session created; redirect to role portal |
| TC-AUTH-002 | Eight failed logins | Account locked for 300 s; audit entry |
| TC-AUTH-003 | Enable TOTP 2FA and log in | Code required; admins cannot disable |
| TC-AUTH-004 | Logout | Session destroyed; protected route redirects |
| TC-TEN-001 | Request another tenant's job card by ID | 404 returned, never data |
| TC-TEN-002 | User with roles at two branches switches branch | Only that branch's data visible |
| TC-TEN-003 | Rate limit on login route | Requests above the limit rejected |

## Customers, vehicles, and appointments

| ID | Case | Expected |
|---|---|---|
| TC-REG-001 | Create customer with +966 phone and Arabic name | Saved; E.164 stored |
| TC-REG-002 | Add vehicle with Saudi plate and VIN decode | NHTSA data populated; VIN uniqueness enforced |
| TC-REG-003 | Duplicate registration number | Rejected with validation error |
| TC-APT-001 | Book appointment beyond bay capacity | Conflict message; alternative slots offered |
| TC-APT-002 | Reminder dispatch | SMS or WhatsApp sent in the customer's language |
| TC-APT-003 | Kiosk check-in by plate | Appointment found; staff notified |

## Job cards and workshop lifecycle

| ID | Case | Expected |
|---|---|---|
| TC-WRK-001 | Full lifecycle Check-In → Delivery | Each transition audited with user and timestamp |
| TC-WRK-002 | Invalid transition (Check-In to Repair) | 422 with allowed transitions |
| TC-WRK-003 | Technician attempts to pass QC on own repair | Blocked by separation of duties |
| TC-WRK-004 | Estimate above SAR 5,000 by Service Advisor | Routed to Branch Manager approval |
| TC-WRK-005 | Photo upload on job card | Stored; EXIF stripped; visible in customer portal |
| TC-WRK-006 | Technician clock-in and clock-out per job | Time logged; payroll feed updated |
| TC-WRK-007 | Bay monitor update | WebSocket event received within 5 s |

## Parts and inventory

| ID | Case | Expected |
|---|---|---|
| TC-INV-001 | Stock falls below reorder point | Reorder suggestion created |
| TC-INV-002 | Purchase order above agent ceiling | Approval chain triggered; raiser cannot approve |
| TC-INV-003 | Barcode scan of a part | Correct part loaded; quantity adjustable |
| TC-INV-004 | Goods receipt against PO | Stock incremented; supplier ledger updated |
| TC-INV-005 | Duplicate part number | Rejected |

## Billing, VAT, and ZATCA

| ID | Case | Expected |
|---|---|---|
| TC-BILL-001 | Invoice from completed job card | Line items match; VAT 15% shown separately |
| TC-BILL-002 | SAR 300 net invoice | VAT SAR 45; total SAR 345 |
| TC-BILL-003 | B2B invoice validate → QR → submit | Clearance success; stamp stored; QR decodes to five TLV tags |
| TC-BILL-004 | B2C simplified invoice | Reported within 24 h window; QR valid |
| TC-BILL-005 | Fatoora outage simulation | Queued with retry; alert if backlog exceeds 1 h |
| TC-BILL-006 | Full and partial payments | Statuses paid and partially paid; balance correct |
| TC-BILL-007 | Refund after payment | Invoice reopens; reversing journal entry posted |
| TC-BILL-008 | Gate pass request | Only on fully paid invoice; verify allowed for Admin, Manager, Advisor |
| TC-BILL-009 | TRN entry | 15-digit validation; formatted display |
| TC-BILL-010 | Card payment via Stripe, PayPal, Mada, Apple Pay | Success and failure paths; webhook signature verified |

## Accounting suite

| ID | Case | Expected |
|---|---|---|
| TC-ACC-001 | Unbalanced journal entry | Cannot post |
| TC-ACC-002 | Trial balance after postings | Debits equal credits; differences highlighted |
| TC-ACC-003 | Income statement and balance sheet for period and date | Correct classification; prior-period comparison |
| TC-ACC-004 | Cash flow statement | Beginning and ending cash reconcile |
| TC-ACC-005 | Arabic labels and RTL on all ten modules | Rendered correctly; PDF and Excel export |
| TC-ACC-006 | Branch Manager opens ledger | Own branch only |

## HR and compliance

| ID | Case | Expected |
|---|---|---|
| TC-HR-001 | Request Hajj leave | Statutory default applied |
| TC-HR-002 | Iqama expiring in 60 days | Alert generated |
| TC-HR-003 | GOSI calculation for Saudi and non-Saudi employees | 22.25% and 2% totals respectively |
| TC-HR-004 | End-of-service after 3 years | 15 days' salary per year |
| TC-CMP-001 | Quarterly VAT summary | Output, input, and net VAT correct |
| TC-CMP-002 | Audit-log export | Immutable; filterable; PDF, Excel, JSON, CSV |

## Customer portal, CX, and AI

| ID | Case | Expected |
|---|---|---|
| TC-PTL-001 | Customer approves estimate with SMS OTP e-signature | Approval recorded; job moves to Repair |
| TC-PTL-002 | Public tracking link by token | Status visible without login; nothing else exposed |
| TC-PTL-003 | Cancel appointment with under 2 hours' notice | Policy enforced |
| TC-CX-001 | Negative feedback submitted | Sentiment flagged; manager alert and callback task |
| TC-CX-002 | Loyalty points on payment | Points accrue; tier progression |
| TC-AI-001 | Customer chatbot in Arabic | Response under 2 s; conversation stored |
| TC-AI-002 | Fraud detection high alert | Flagged; approval required |
| TC-AI-003 | AI recommendation without human approval on irreversible action | Blocked |

## Platform, mobile, and accessibility

| ID | Case | Expected |
|---|---|---|
| TC-SYS-001 | Health endpoints | Liveness and readiness respond; readiness fails when DB is down |
| TC-SYS-002 | AI crawler files | robots, llms, sitemap, OpenAPI documents served |
| TC-MOB-001 | PWA install and offline job list | Works on the five device classes |
| TC-MOB-002 | Touch targets | 44 × 44 px minimum |
| TC-A11Y-001 | Keyboard navigation and skip links | All interactive elements reachable |
| TC-A11Y-002 | Contrast on dark navy | AA ratios met |
| TC-I18N-001 | Switch to Arabic | `dir="rtl"`, font swap, mirrored layout, icons flipped |
| TC-I18N-002 | Hijri and Gregorian dates | Both rendered; Ramadan month detected |

## UAT sign-off matrix

| Group | P0 cases | Owner |
|---|---|---|
| Auth and tenancy | 7 | Security lead |
| Registry and appointments | 6 | Product |
| Workshop | 7 | Operations lead |
| Billing and ZATCA | 10 | Finance lead |
| Accounting | 6 | Finance lead |
| HR and compliance | 6 | Compliance officer |
| Portal, CX, AI | 8 | Customer success |
| Platform and accessibility | 8 | QA lead |

## Open items

- Map each case to its automated test ID in the repository `[to confirm]`.
- Add cases for the emerging-technology modules once kill criteria are defined.
