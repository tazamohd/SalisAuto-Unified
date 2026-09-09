# Assessment Bank Overview

| | |
|---|---|
| **Audience** | Trainers, customer-success managers signing off competence, academy programme owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_learning_center_catalogue.md](01_learning_center_catalogue.md) · [02_course_outlines_by_role.md](02_course_outlines_by_role.md) · [../../Training & Development/02_trainer_guide.md](../../Training%20%26%20Development/02_trainer_guide.md) |

## Summary
This document describes what assessment material exists, how it is structured, how results are recorded, and what is still to be built. Today the assessments pack in the engineering docs provides two quizzes with answer keys, two capstone scenarios and a trainer competency sign-off for the accountant and admin tracks; every track also ends with a final assessment checklist and every lesson with a knowledge check. The customer academy plan adds design rules for certification exams.

## Assessment types

| Type | Where it lives | Purpose |
|---|---|---|
| Knowledge check | End of every lesson (two to three questions) | Immediate recall of the lesson's steps and rules |
| Final assessment checklist | End of every track | Observable tasks the learner performs in the sandbox |
| Quiz with answer key | Assessments pack (Quiz A Accountant, Quiz B Admin and Platform Admin) | Written verification of concepts and rules |
| Capstone scenario | Assessments pack (Capstone A "Close the month for one customer", Capstone B "Onboard a new garage end to end") | Integrated performance across a whole workflow |
| Trainer competency sign-off | Assessments pack | Trainer attests each competency observed; signature and date |
| Certification exam (academy) | Planned LMS | Multiple choice, short answer and scenario items; pass threshold per certification |

## Current inventory

| Track | Knowledge checks | Final checklist | Quiz | Capstone | Sign-off table |
|---|---|---|---|---|---|
| Orientation | Yes | Yes | No | No | No |
| 01 Service Advisor | Yes | Yes | Not yet | Not yet | Not yet |
| 02 Technician | Yes | Yes | Not yet | Not yet | Not yet |
| 03 Manager | Yes | Yes | Not yet | Not yet | Not yet |
| 04 Accountant | Yes | Yes | Quiz A with key | Capstone A | Yes |
| 05 Admin and Platform Admin | Yes | Yes | Quiz B with key | Capstone B | Yes |

## What the existing assessments cover

**Capstone A, close the month for one customer:** create an invoice with correct VAT, record payments, validate and clear the invoice with ZATCA, issue the gate pass, post the resulting journal entries, run AR aging, and reconcile the bank for that customer. Success means the learner can explain each status and each ledger effect.

**Capstone B, onboard a new garage end to end:** collect tenant details including VAT/TRN, choose the plan and branch limit, create the garage, verify billing, hand off ADMIN credentials, configure roles, invite staff, enforce 2FA, connect an integration without exposing keys, create and download a backup, and record the onboarding in the audit trail.

**Quizzes** test rules such as which roles can delete invoices, the invoice status transitions, what a stub ZATCA result means, plan gates, backup responsibilities and the readiness-versus-liveness distinction.

## Item-writing rules

1. Every item maps to one lesson objective and one competency.
2. Items use the real screen labels and menu paths.
3. Scenario items describe a Saudi garage context (SAR amounts, VAT 15%, Arabic-speaking customer).
4. Distractors are plausible mistakes seen in support tickets, not trick wording.
5. Each item records: track, module, difficulty, correct answer, rationale, source section in the manual.
6. Bilingual: Arabic and English versions reviewed together.

## Scoring and recording

| Assessment | Pass rule | Record |
|---|---|---|
| Knowledge check | Formative; no pass mark | Not recorded |
| Final checklist | All items observed | Trainer initials per item |
| Quiz | 80% or above (academy standard for advanced certifications; adopt for internal quizzes) | Score and date in the LMS or training register |
| Capstone | All required outputs produced and explained | Trainer sign-off |
| Certification exam | Threshold per certification; time-boxed; randomised pool; cooldown before retake | Badge issued; valid 24 months |

The trainer sign-off table records learner name, track, date, trainer, and a competency-by-competency attestation. Store sign-offs with the employee record in HR; for customers, in the academy LMS.

## Anti-cheating and integrity

Time-boxed sessions, randomised question pools, sandbox activity tracked for scoring, and retake cooldowns with increased difficulty, as set in the academy plan. Internal quizzes are open-manual by design because the goal is correct behaviour with the documentation at hand.

## Build plan for the missing items

| Priority | Item | Effort |
|---|---|---|
| 1 | Quiz C Service Advisor with answer key (15 items) and Capstone C "Walk-in to paid" | Medium |
| 2 | Quiz D Technician (10 items, mobile-oriented) and Capstone D "One job documented end to end" | Small |
| 3 | Quiz E Manager (15 items) and Capstone E "A day of oversight: capacity, reorder, leave, approval" | Medium |
| 4 | Trainer sign-off tables for tracks 01 to 03 | Small |
| 5 | Academy certification pools: 40 to 60 items per certification, starting with Accountant Certified and Trusted Accountant Pro | Large |
| 6 | Bilingual review of all items | Medium |

## Analytics to track

Pass rate per item (retire items everyone or no one passes), time to complete, retake rate, correlation between certification and support tickets per tenant (target a 25% reduction), programme NPS (target above 60).

## Open items
- Confirm where quiz results are stored today (LMS module in the product, or a spreadsheet).
- Confirm ownership of item writing between customer success and the instructional designer role in the academy plan.
