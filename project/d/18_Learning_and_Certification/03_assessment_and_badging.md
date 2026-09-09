# Assessment and Badging

| | |
|---|---|
| **Audience** | Instructional designer, trainers, assessors, LMS administrator, partner managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_customer_academy.md](01_customer_academy.md), [02_certification_tracks.md](02_certification_tracks.md), [../11_Team_Training_and_Certification](../11_Team_Training_and_Certification) |

## Summary

This document defines how SALIS AUTO assesses learners and issues credentials: question design, capstone scenarios, pass rules, anti-cheating controls, trainer sign-off, digital badges, validity, and recertification. It draws on the consolidated assessment pack already written for the accountant and admin tracks and generalizes it to all nine certifications.

## Assessment components

| Component | Purpose | Where used |
|---|---|---|
| Quick check | 3 to 5 questions at the end of every module | All tracks |
| Track quiz | 8 to 12 questions mixing multiple choice, short answer, and scenario | All certifications |
| Capstone | End-to-end scenario performed in the sandbox tenant | Advisor, Manager, Accountant, Admin, Trusted Accountant Pro, Reseller |
| Trainer competency checklist | Observed Pass or Retry per competency | Trainer-led sessions |
| Recorded demo or proposal | Practical evidence | Reseller Certified |

## Question design

- Questions test doing, not remembering: "On a SAR 300 net invoice at 15% VAT, what is the VAT amount and the total?" rather than "What is the VAT rate?".
- Sequence questions test workflows: "List the three ZATCA e-invoicing steps in order" (validate → QR → clearance).
- Rule questions test invariants: "What single rule must every journal entry satisfy before it can post?" (debits equal credits).
- Every question has one unambiguous answer in the answer key and references the manual chapter that teaches it.
- Question pools are randomized and time-boxed; each learner sees a different subset.
- Arabic and English versions are equivalent, not literal translations; numbers and names are identical.

## Capstone scenarios

| Track | Capstone | Pass condition |
|---|---|---|
| Accountant | "Close the month for one customer": create a VAT-correct invoice with line items, record a partial then full payment, run ZATCA validate → QR → clearance, issue and verify a gate pass, post a balanced journal entry, produce the VAT summary | All artefacts present and correct in the sandbox |
| Admin and Platform Admin | "Onboard a new garage end to end": create the tenant, set TRN and branches, add users with correct roles and branch scoping, configure a payment gateway and one messaging integration (keys by name only), run an export, review the audit trail | Tenant operable by an advisor in a follow-up check |
| Service Advisor | Take a booking, create the customer and vehicle by VIN, estimate, convert to job card, invoice, send tracking link | Invoice reaches Paid with correct VAT |
| Manager | Assign a day's jobs across bays, approve a discount, resolve a low-stock alert, read the correct report for revenue | Decisions match the answer rubric |
| Technician | Clock in, update a job through photos and notes, request a part, complete QC | Job reaches QC-passed |
| Trusted Accountant Pro | Migrate a spreadsheet ledger into a new tenant and prepare a quarterly VAT return | 80% rubric score |
| Reseller | Recorded 20-minute demo plus a written proposal for a 5-bay garage | Rubric score and partner-manager sign-off |

## Pass rules

| Rule | Standard |
|---|---|
| Quiz pass mark | 70% for role certifications; 80% for Trusted Accountant Pro and Reseller Certified |
| Capstone | Pass or Retry; every competency row must be Pass |
| Retakes | 48-hour cooldown; second attempt draws a harder pool; third attempt requires a trainer conversation |
| Time limit | Quiz 30 minutes; capstone 90 minutes in sandbox |
| Integrity | Randomized pools, time-boxing, sandbox activity log compared to submitted answers |

## Trainer competency checklist

Trainer-led sessions end with a sign-off table. Example rows for the Accountant track: creates VAT-correct invoices with line items; records full and partial payments and reads status; runs ZATCA validate → QR → clearance; issues and verifies gate passes; posts balanced journal entries. The trainee passes when every row is Pass and the capstone condition is met. Sign-off records trainer name, date, and track version.

## Digital badges

| Attribute | Standard |
|---|---|
| Format | Verifiable digital badge (Credly or equivalent `[to confirm]`) |
| Public profile | Learner page on the academy site; LinkedIn add supported |
| Metadata | Certification name, issue date, expiry date, track version, issuer SALIS AUTO |
| Visual | Brand palette (blue gradient #0A5ED7 → #0BB3FF, deep navy #0B1F3B); orange reserved for warnings, not badges |
| Levels | Certified; Pro (advanced tracks); Trainer (internal) |
| Revocation | On confirmed integrity breach or partner agreement termination |

In-product gamification (points, badges, leaderboard in the Technician Portal) is separate from academy credentials, though technician badges can count toward Technician Certified quick checks.

## Validity and recertification

- Valid 24 months from issue.
- Reminder at 90, 30, and 7 days before expiry.
- Recertification is about half the original time and uses refreshed modules reflecting product releases.
- Expired credentials show "expired" on the public profile rather than disappearing.
- Target recertification rate: 70% or better.

## Reporting

| Metric | Use |
|---|---|
| Pass rate per question | Identify ambiguous questions; retire or rewrite below 40% or above 98% |
| Completion by module | Find drop-off points |
| Time to certify | Compare micro-learning vs trainer-led paths |
| Tickets per certified tenant | Prove the 25% reduction target |
| Badges shared publicly | Advocacy signal |

## Open items

- Confirm pass marks per certification with CS leadership `[to confirm]`.
- Select the badging provider.
- Write quiz pools for tracks that only have capstone outlines today (Advisor, Manager, Technician).
