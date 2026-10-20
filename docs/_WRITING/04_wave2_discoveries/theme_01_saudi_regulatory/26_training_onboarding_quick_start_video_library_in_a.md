# Training Onboarding Quick Start Video Library In A

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's training program runs from a 30-minute Quick Start (login → customer → vehicle → appointment → job card → key-module tour) through 10 core training videos (3–30 minutes each) organized into a five-series video library, an in-app LMS at `/training-lms`, and a formal onboarding curriculum (Welcome → Employee Handbook → Initial Setup → Platform Introduction → Role-Specific Overview). Each role draws from a curated set of mandatory courses configured at user creation, with refresher programs (quarterly / annual) and a certification matrix tracked in the LMS. The seeded demo environment supports training out of the box with 141+ modules, 6,250+ sample records, 70 staff users across 24 roles, 200 customers, and 35+ stock images. - 30-minute Quick Start: 6 parts × 5 minutes each - Default password: `password123` - 10 core training videos, durations 5–30 minutes - Video library structured into 5 series: Getting Started (5), Core Operations (8), Advanced Features (6), Role-Based Tra

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**Part 3 — Add Vehicle:** from the customer profile → Vehicles tab → + Add Vehicle → make/model/year/VIN/plate → Save. **Part 4 — Book Appointment:** Appointments → New → select customer → vehicle → service type → date/time → confirm. **Part 5 — Create Job Card from Appointment:** when the customer arrives, convert appointment to job card; assign technician; track to completion. **Part 6 — Tour of Key Modules:** Invoices, Inventory, Reports, Settings.

## Connection to the parent theme

After 30 minutes the user has executed the canonical end-to-end loop. | # | Title | Duration | Audience | |---|---|---|---| | 1 | Getting Started | 5 min | All users | | 2 | Administrator Complete Training | 30 min | Admins | | 3 | Manager Training | 25 min | Managers | | 4 | Technician Training | 20 min | Technicians | | 5 | Dashboard Deep Dive | 15 min | All | | 6 | Task Management Workflow | 20 min | All | | 7 | Creating Job Cards | 25 min | Service Advisor / Tech | | 8 | Inventory Management | 18 min | Parts Manager | | 9 | Customer Relationship Management | 22 min | Service Advisor | | 10 | Invoicing and Payments | 20 min | Accountant / Cashier | Each script follows the same arc: INTRO (logo + welcome) → LOGGING IN → MAIN CONTENT (role-specific workflow) → CLOSING (next steps + CTA). Sample (Video 1 — Getting Started): INTRO 0:00–0:30 logo animation + welcome; LOGGING IN 0:30–1:30 navigate to `salisauto.app` → enter username → password → sign in; then dashboard tour and core navigation. The full video library expands the 10 core videos into five thematic series.

## Differences from existing wave-1 expansions

**Series 1 — Getting Started** (5 videos) introduces the platform, login, dashboard, navigation, and customer portal basics. **Series 2 — Core Operations** (8 videos) walks every primary workflow: appointments, job cards, parts, billing, QC, inspections, payments, and customer comms. **Series 3 — Advanced Features** (6 videos) covers AI features (chatbot, advisor, voice commands, smart assignment), reporting, and white-label. **Series 4 — Role-Based Training** (5 videos) is the per-persona deep-dive matching the 10 core videos to specific role workflows.

## Open questions raised

**Series 5 — Administration** (4 videos) covers system configuration, user management, security audit, and integration setup. Each video script carries explicit INTRO / MAIN / OUTRO timing markers and visual cues so producers can shoot to spec. The LMS at `/training-lms` is the runtime learning surface. Per-user training progress, certifications, and quiz scores are tracked individually; the HR Manager dashboard surfaces completion rates across the workforce.

## Recommended next steps

Mandatory courses are configured at user creation (during HR onboarding) and flow into a per-user training queue. Course content combines videos, interactive walkthroughs, and assessments. **Role-specific training tracks** mirror the platform's three primary operational lenses: **GMS (Garage Management)** — creating/managing job cards, scheduling jobs, invoicing basics, with practice scenarios for new-job-card creation + technician assignment and for invoice generation + discrepancy troubleshooting; **SP (Spare Parts)** — inventory tracking and adjustment, reordering, supplier management, with practice scenarios for new-part entry + reorder threshold and for restocking PO processing; **CRM** — customer profile management, appointment scheduling, service-history tracking, and the loyalty program, mirroring customer-engagement flows. Refresher programs run on a **quarterly + annual** cadence: quarterly refreshers maintain platform fluency and surface any new feature rollouts; annual refreshers cover compliance topics (Saudi labour law updates, ZATCA changes, security best practices).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
