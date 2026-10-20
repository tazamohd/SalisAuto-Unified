# Training And Onboarding Quick Start Video Library

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), through ten core training videos totaling roughly 200 minutes of structured video, organized into a five-series video library that covers every workflow archetype on the platform, and into the in-app LMS at `/training-lms` for ongoing certification, refresher programs, and quiz tracking. The seeded demo environment makes the training immediately practical: 141+ modules, 6,250+ sample records, 70 staff users distributed across 24 professional roles, 200 customer accounts, and 35+ stock images guarantee that any training scenario has data to operate against. The onboarding program wraps everything into a five-stage flow — Welcome → Employee Handbook → Initial Setup → Platform Introduction → Role-S

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Quick-Login Credentials and Demo Environment 3. The 30-Minute Quick Start 4. 10 Core Training Videos 5. The Five-Series Video Library 6.

## Connection to the parent theme

In-App LMS and Mandatory Courses 7. Role-Specific Training Tracks 8. Refresher Programs and Certification Matrix 9. Onboarding Program Structure and MFA Setup 10.

## Differences from existing wave-1 expansions

Module Navigation Tips and Self-Service Resources 11. Cross-References and Sources The starting point for every training scenario is the seeded demo environment. The platform ships production-ready with enough realistic data that a trainee can exercise every workflow without first having to construct test fixtures by hand. The snapshot: | Asset | Count | Purpose | |---|---|---| | Modules | 141+ | Full coverage of garage operations, AI, accounting, HR, customer experience | | Sample records | 6,250+ | Customers, vehicles, job cards, invoices, parts, transactions | | Staff users | 70 | Distributed across all 24 professional roles | | Customer accounts | 200 | Drives portal training and customer journeys | | Stock images | 35+ | Vehicles, parts, facilities for realistic UI | | Roles | 24 | Service Manager, Service Advisor, Technician, Parts Manager, Accountant, ...

## Open questions raised

| Data integrity is guaranteed in the seed: every foreign key resolves, every status transition is consistent, and every transaction balances. This means a Quick Start trainee can create a job card from an existing customer's existing vehicle and not run into a missing reference part-way through. The seed is regenerable at any time via `npm run db:seed`, which is operationally useful when a training cohort has made a mess and the environment needs to be reset. The breadth of seeded modules also serves an important pedagogical purpose: when a trainee finishes the Quick Start, they have not just learned the end-to-end loop, they've also seen evidence of how broad the platform is — they've glimpsed inventory, reports, settings, the AI hub, the customer portal — and they leave the session with a mental map of where to go next.

## Recommended next steps

To accelerate role-specific training, the seed creates labeled accounts for six anchor roles. Every account uses the same default password — `password123` — to remove friction from credential management during training: | Role | Email | |---|---| | System Administrator | `admin@salisauto.com` | | Service Manager | `isaias.schumm@salisauto.com` | | Service Advisor | `sasha.emard@salisauto.com` | | Technician | `freddie.boyle70@gmail.com` | | Parts Manager | `fannie.deckow-howell@salisauto.com` | | Accountant | `edgar.heaney@salisauto.com` | The remaining 64 staff accounts in the seed are also usable for training and follow the same password convention. The full staff roster is documented separately in the Staff and HR Guide. The administrator account additionally has the credentials `admin@slis.sa` / `admin123` documented in the deployment guide for parity with the production seed scripts.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
