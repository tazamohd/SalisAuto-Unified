# Certification and Assessment

| | |
|---|---|
| **Audience** | Trainers, HR, Customer Success, academy program owner |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_training_curriculum.md](./01_training_curriculum.md), [02_role_tracks_summary.md](./02_role_tracks_summary.md), `../Learning & Certification/02_certification_levels_and_exams.md` |

## Summary

This document covers how competence is assessed and certified: the internal assessment pack (quiz, capstone, trainer sign-off) used for staff onboarding today, and the Customer Academy certification program that extends it to customers, external accountants, and resellers. Pass marks, re-take rules, sandbox requirements, and credential validity are defined here.

## Assessment pack (internal staff)

Each role track ends with three components.

| Component | Format | Pass condition |
|---|---|---|
| Quiz | Open book; the trainee may use the manual and the track | 80% or higher |
| Capstone | Hands-on scenario in a demo or sandbox garage | All steps complete; trainee explains each status change |
| Trainer sign-off | Competency checklist per role, signed and dated | Every row ticked |

Tracks 04 (Accountant) and 05 (Admin and Platform Admin) have their quizzes and capstones in the consolidated pack; Tracks 01 to 03 carry quizzes in their own files.

### Capstone A: Accountant, "Close the month for one customer"

A fleet customer had three completed jobs last month.

1. Create or confirm invoices for all three jobs with correct 15% VAT.
2. Record a full payment on two and a partial payment on the third; read the resulting statuses.
3. Validate each invoice with ZATCA, generate the QR, submit for clearance.
4. Issue gate passes for the two paid invoices; confirm a second active pass cannot be issued.
5. Post an adjusting journal entry; confirm it appears in the general ledger and the trial balance still balances.
6. Run the revenue report and the VAT period summary; export both.
7. Reverse one payment as a refund and re-post the correcting entry.

Pass: trial balance balances, VAT totals reconcile, every status change explained.

### Capstone B: Admin, "Onboard a new garage end to end"

Create the garage, configure settings, add users with roles, enable 2FA for an admin, set the plan and confirm gating, connect one integration, run a backup, export a CSV, and read the audit trail for the actions just performed.

### Sample quiz items and expected answers

| Question | Expected answer |
|---|---|
| VAT and total on a SAR 300 net invoice at 15% | SAR 45 and SAR 345 |
| The three ZATCA e-invoicing steps in order | Validate, generate QR, submit for clearance |
| Condition before a gate pass can be issued | Invoice fully paid; verification allowed for ADMIN, MANAGER, ADVISOR |
| Rule every journal entry must satisfy | Total debits equal total credits |
| Statement reported "as of a date" | Balance sheet |
| Two factors that decide the sidebar | User role and garage plan |
| Feature flag versus plan gating | A flag toggles a feature per garage; plan gating unlocks by subscription tier |

## Customer Academy certification program

### Principles

1. Arabic-first content, English available.
2. Short, modular, mobile-friendly.
3. Practice over theory; every module ends in a hands-on task.
4. Certifications are earned and verifiable, not given.
5. Free for customers; modest fee for non-customers.

### Certifications

| Certification | For | Duration | Modules |
|---|---|---|---|
| Garage Owner Certified | Owner or operator | about 90 min | 6 |
| Branch Manager Certified | Branch manager | about 2 h | 8 |
| Service Advisor Certified | Service advisor | about 60 min | 5 |
| Technician Certified | Technician | about 45 min | 4, mobile-first |
| Accountant Certified | In-house or external accountant | about 2 h | 8, ZATCA-heavy |
| Parts Agent Certified | Parts agent | about 45 min | 4 |
| Customer Service Certified | Front desk or CS rep | about 45 min | 4 |
| Trusted Accountant Pro | External accountant who implements | about 6 h | 12 plus assessment |
| Reseller Certified | Channel partner | about 4 h | 10 plus assessment |

### Module template

Objective (one line), prerequisites, video (2 to 6 minutes, Arabic primary), optional reading, hands-on task in the sandbox tenant, quick check (3 to 5 questions), completion marker.

### Assessment design

- Mix of multiple choice, short answer, and scenario questions.
- Pass threshold per certification; 80% for Trusted Accountant Pro.
- Re-takes allowed after a cooldown, with increased difficulty.
- Anti-cheating: time-boxed, randomised question pool.

### Sandbox

Tenant-isolated practice environment pre-loaded with realistic Saudi data (customers, vehicles, parts), refreshed daily, with no write-back to production and activity tracked for scoring.

### Credentials

- Verifiable digital badge (Credly or equivalent) and a public profile URL on the academy site.
- Certification valid 24 months; recertification takes about half the original time; refresh content free for current holders.

### Pricing

| Audience | Price |
|---|---|
| Paying customers (all tiers) | Free |
| Non-customer individuals | SAR 99 per year |
| Non-customer firms (multiple seats) | SAR 999 per year |
| TVTC-partnered students | Free |

### Program KPIs

| KPI | Target |
|---|---|
| Customers with at least one certified user | 70% or more by Year 2 |
| Total certifications issued | 1,000 or more by month 18 |
| NPS of the certification program | above 60 |
| Support tickets per certified tenant | reduced 25% or more |
| Trusted Accountant Pros active | 20 or more by month 18 |
| Resellers certified | 5 or more by month 18 |
| Recertification rate | 70% or more |

## Record keeping

- Internal completions recorded in the in-app LMS against the user; HR dashboard shows completion rates.
- Academy completions recorded in the LMS with badge id and expiry.
- Sign-off sheets retained with HR records; no credentials or screenshots containing customer data attached.

## Open items

- Confirm the LMS platform for the academy (Moodle, TalentLMS, or in-house).
- Confirm the badge provider.
- Confirm whether the academy has launched and the current number of certifications issued `[to confirm]`.
