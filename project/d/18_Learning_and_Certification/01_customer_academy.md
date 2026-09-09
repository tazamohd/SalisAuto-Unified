# Customer Academy

| | |
|---|---|
| **Audience** | Head of CS, instructional designer, marketing, partner managers; customers choosing a learning path |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_certification_tracks.md](02_certification_tracks.md), [03_assessment_and_badging.md](03_assessment_and_badging.md), [../11_Team_Training_and_Certification](../11_Team_Training_and_Certification), [../17_Help_Center_and_Support/01_help_center_design.md](../17_Help_Center_and_Support/01_help_center_design.md) |

## Summary

The SALIS AUTO Academy turns platform users into recognized experts. It exists to reduce support load, drive retention, generate advocacy, and build a pipeline of trained workshop staff for the Saudi aftermarket. This document sets the academy's purpose, audiences, pedagogy, sandbox, content production, distribution, and pricing; the tracks and assessments are detailed in the sibling documents.

## Purpose and outcomes

| Outcome | Why it matters |
|---|---|
| Lower support load | Certified tenants should raise 25% fewer tickets |
| Higher retention | Trained users reach activation faster and stay |
| Advocacy | Certified users become references, community contributors, and speakers |
| Workforce pipeline | Vocational partners (TVTC) and accountants gain a portable credential |
| Vision 2030 alignment | Free Arabic training for technicians and accountants supports SME digitization and upskilling |

## Principles

1. Arabic-first content; English available for every module.
2. Short, modular, mobile-friendly; technician content is built for a phone.
3. Practice over theory: every module ends in a hands-on task in a sandbox tenant.
4. Certifications are earned and verifiable, never given.
5. Free for paying customers; a modest fee for non-customers.

## Audiences and paths

| Learner | Entry path | Recommended progression |
|---|---|---|
| Garage owner or operator | Garage Owner Certified | → Branch Manager Certified |
| Branch or shop manager | Branch Manager Certified | Skim advisor and technician tracks |
| Service advisor | Service Advisor Certified | → Customer Service Certified |
| Technician | Technician Certified (mobile-only path) | Gamification badges in the Technician Portal |
| In-house or external accountant | Accountant Certified | → Trusted Accountant Pro |
| Parts agent | Parts Agent Certified | Inventory power-user tips |
| Front desk or CS rep | Customer Service Certified | → Service Advisor Certified |
| Channel partner | Reseller Certified | Implementation partner certification |
| Vocational student | Orientation plus role track under TVTC partnership | Placement with customer garages |

Everyone starts with Orientation (60 to 75 minutes): meet the platform, roles and plans and what you can see, getting around the UI, the dashboard and getting help.

## Module template

Every module has the same shape so learners know what to expect:

1. Objective, one line.
2. Prerequisites.
3. Video, 2 to 6 minutes, Arabic primary with English subtitles.
4. Optional reading, linked to the user manual chapter.
5. Hands-on task in the sandbox tenant using real menu paths.
6. Quick check, 3 to 5 questions.
7. Completion marker.

Lessons inside the engineering training tracks follow the same pattern: Objective, Steps, Hands-on Exercise, Knowledge Check.

## Sandbox environment

- Tenant-isolated practice environment, never writing to production.
- Pre-loaded with realistic Saudi data: customers, vehicles, parts, the two demo garages (AutoFix Garage, QuickCare Motors).
- Refreshed daily.
- Activity tracked for assessment scoring.
- Trainers running in-house sessions set up a demo garage so exercises do not touch live data.

## Pedagogy

- Adult-learner aligned: real tasks, immediate application, no lecture decks.
- Examples drawn from Saudi context: 15% VAT, ZATCA clearance, Hijri dates, WhatsApp reminders, GOSI and Iqama alerts.
- Visual: short videos and screenshots; minimal slides.
- Native Arabic on-screen presenter.

## Content production

| Item | Standard |
|---|---|
| Team | In-house instructional designer plus native Arabic presenter |
| Pre-launch cadence | 2 modules per week |
| Sustaining cadence | 1 module per week |
| Update trigger | Every product release that changes a screen used in a module |
| Localization | Follows the localization framework; captions in both languages |
| Review | Product accuracy check plus native Arabic review before publish |

## Distribution

- Linked from in-product help and the Knowledge Base persona pages.
- Linked from onboarding lifecycle emails by persona.
- Promoted in the customer newsletter, social channels, and the partner network.
- Cross-listed with TVTC where partnerships exist; students on partnered programs attend free.

## Pricing

| Learner | Price |
|---|---|
| Paying customers (all tiers) | Free |
| Non-customer individual (recruiter, freelance accountant) | SAR 99 per year |
| Non-customer firm, multiple seats | SAR 999 per year |
| TVTC-partnered students | Free |

## Tooling

| Need | Choice |
|---|---|
| LMS | Open-source or SaaS (Moodle, TalentLMS) or lightweight in-house `[to confirm]` |
| Video hosting | In-Kingdom CDN |
| Badging | Credly or in-house |
| Analytics | Integrated with PostHog; completion events follow the tracking-plan conventions |

## KPIs

| KPI | Target |
|---|---|
| Customers with at least one certified user | ≥ 70% by year two |
| Total certifications issued | ≥ 1,000 by month 18 |
| Program NPS | > 60 |
| Support tickets per certified tenant | ≥ 25% reduction vs uncertified |
| Trusted Accountant Pros active | ≥ 20 by month 18 |
| Resellers certified | ≥ 5 by month 18 |
| Recertification rate | ≥ 70% |

## Open items

- Select the LMS and badging platform `[to confirm]`.
- Confirm the academy domain and public profile URLs.
- Confirm whether the five non-Arabic, non-English UI languages receive academy content.
