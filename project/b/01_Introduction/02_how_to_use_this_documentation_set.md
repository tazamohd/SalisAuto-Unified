# How to Use This Documentation Set

| | |
|---|---|
| **Audience** | Everyone who opens the `b/` folder: executives, engineers, operators, investors, support and training staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_platform_primer.md`, `../README.md`, `../02_User Docs/README.md`, `../03_Technical Docs/README.md` |

## Summary

The `b/` folder is the Project Documentation Set: a delivery-oriented record of what was built, how it was built, and for whom. It has 23 sub-folders. This guide explains how the folders relate, which ones to read for each audience, and the conventions every document follows so that readers can trust what they find.

## How the set is organised

The numbering follows a delivery lifecycle. Folders that share a number prefix are siblings covering the same stage from different angles.

| Prefix | Stage | Folders |
|---|---|---|
| 01 | Orientation | `01_Introduction`, `01_Introduction & Overview` |
| 02 | Planning and use | `02_Project Management & Strategy`, `02_User Docs` |
| 03 | Business and technical foundations | `03_Business & Financial Documentation`, `03_Technical Docs` |
| 04 | Plans, capital, and visuals | `04_Business Plans`, `04_Investor & Shareholder Documentation`, `04_Visuals` |
| 05 | Design and next phase | `05_Architecture & Design`, `05_Phase2` |
| 06 | Product detail | `06_Product & Module Documentation` |
| 07 to 13 | Quality, operations, security, support, training, future, closure | `07_Testing & Quality Assurance` through `13_Project Closure & Lessons Learned` |
| Unnumbered | Reference libraries | `Help Center & Support`, `Learning & Certification`, `Lessons Learned & Industry Knowledge` |
| 99 | Archive | `99_Archive` |

Loose `.txt` and `.md` files at the root of `b/` are working notes from earlier sessions. They are kept for provenance and are not part of the curated set.

## Reading paths by audience

### Executive or board member (about 90 minutes)

1. `01_Introduction/01_platform_primer.md`
2. `01_Introduction & Overview/02_vision_pillars_and_objectives.md`
3. `02_Project Management & Strategy/03_strategic_plan_summary.md`
4. `03_Business & Financial Documentation/02_financial_projections.md`
5. `04_Investor & Shareholder Documentation/01_investment_memorandum.md`
6. `13_Project Closure & Lessons Learned/` for target-versus-actual results

### Engineer joining the team (first week)

1. `01_Introduction/01_platform_primer.md`
2. `03_Technical Docs/01_architecture.md`, then `03_database_reference.md` and `02_api_reference_orientation.md`
3. `05_Architecture & Design/03_multi_tenant_and_security_design.md`
4. `03_Technical Docs/04_deployment_and_operations.md`
5. `07_Testing & Quality Assurance/` and `08_Deployment & Maintenance/`
6. `05_Phase2/02_phase2_workstreams_and_timeline.md` for what is coming

### Garage operator or implementation consultant

1. `02_User Docs/01_getting_started_guide.md`
2. `02_User Docs/02_daily_workflows_by_role.md`
3. `06_Product & Module Documentation/01_module_catalogue_by_navigation_group.md`
4. `02_User Docs/03_frequently_asked_questions.md`
5. `Help Center & Support/` and `Learning & Certification/`

### Investor or shareholder

1. `04_Investor & Shareholder Documentation/02_pitch_narrative.md`
2. `04_Business Plans/01_business_plan_2026.md`
3. `03_Business & Financial Documentation/03_roi_case_for_a_mid_size_garage.md`
4. `04_Investor & Shareholder Documentation/04_investor_reporting_cadence.md`
5. `09_Security & Compliance/` for the regulatory posture

### Support, training, or customer success staff

1. `02_User Docs/` in full
2. `06_Product & Module Documentation/02_core_operations_modules.md`
3. `10_Customer Experience & Support/` and `11_Training & Development/`
4. `Help Center & Support/` for article-ready answers

### Designer or front-end engineer

1. `05_Architecture & Design/02_design_system.md`
2. `04_Visuals/03_brand_visual_identity.md` and `02_diagram_and_screenshot_standards.md`
3. `04_Visuals/01_visual_asset_inventory.md` to find existing screenshots

## Document conventions

Every non-index document follows the same skeleton so readers can skim predictably:

1. A metadata table with Audience, Status, Last updated, and Related links.
2. A Summary of two to four sentences.
3. Three to six substantive sections using tables, numbered procedures, and checklists.
4. An Open items list of things still to confirm or decide.

Other rules applied throughout the set:

| Rule | Why it matters |
|---|---|
| Facts come from the source library; numbers are restated, not invented | Readers can trust counts, prices, and dates |
| `[to confirm]` marks any statement the writer could not verify | Readers know what still needs checking |
| Environment variables are named, never valued | No secrets are ever reproduced |
| Arabic regulatory terms are used where they matter (ZATCA, Fatoorah, Nitaqat, GOSI, Mada, PDPL, NCA-ECC, SDAIA) | Matches how the Saudi market and regulators speak |
| Filenames use a two-digit prefix and snake_case | Sorting inside each folder is the reading order |
| Files stay between roughly 80 and 350 lines | One topic per file, easy to review and update |

## Where conflicting numbers come from

The source library was written over several years by several teams, so some figures differ between documents. The most common cases:

| Topic | Variants you will meet | What this set uses |
|---|---|---|
| Module count | 141+, 154, 156+ | 156+ (latest engineering audit) |
| UI pages | 174, 235, 238, 345 screen docs | 235 pages |
| Database tables | 175+, 290+, 320+, 407 | 320+ with the 407 schema count noted |
| Subscription tier names | Basic/Standard/Premium; Starter/Growth/Pro/Chain; Starter/Professional/Enterprise; product codes STARTER/PRO/ENTERPRISE | Basic / Standard / Premium plus Enterprise; alternatives are flagged where they appear |
| Three-year revenue | $1.1M to $4.5M; SAR 540K to SAR 15M; SAR 1.2M to SAR 12M ARR | The dollar plan, with the SAR plans presented as alternative scenarios |

When a document in this set notes a discrepancy, it picks the most recent or most specific source and says so in one line.

## Raising corrections

1. Note the file path and the line or section.
2. Cite the source that contradicts it (path under `/c/docs/_WRITING/`, `/c/DOCWRITR/`, or `PROJECT/2/`).
3. Send to the documentation owner or add a note under the file's Open items.
4. Do not edit the loose root notes in `b/`; they are historical.

## Open items

- Owner and review cadence for this documentation set are not yet assigned `[to confirm]`.
- Whether the root-level loose notes should be moved into `99_Archive` is a pending decision.
