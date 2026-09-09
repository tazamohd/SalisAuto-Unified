# Source Document Analysis

| | |
|---|---|
| **Audience** | Documentation owners, executives deciding what to write next, anyone navigating the source libraries |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_content_gap_analysis.md](02_content_gap_analysis.md) · [../Archive Setup/01_archive_structure_and_naming.md](../Archive%20Setup/01_archive_structure_and_naming.md) · [../01_Introduction & Overview/02_onboarding_reading_path_for_new_hires.md](../01_Introduction%20%26%20Overview/02_onboarding_reading_path_for_new_hires.md) |

## Summary
This document inventories the three source libraries that feed the knowledge base: the writing library under `docs/_WRITING`, the engineering documentation under `DOCWRITR`, and the project documents under `PROJECT/2`. Counts and sizes were measured on 2026-09-05 with a file walk; they describe what each folder holds and how large it is so that writers know where to look and executives know what already exists.

## Measurement method

A recursive file listing counted files per folder, counted Markdown files separately, and summed on-disk size in kilobytes. Line counts were taken for the Markdown sets. Archives (`.zip`, `.rar`) are counted as single files. Sizes are approximate and will drift as the libraries grow.

## Library 1: the writing library (`docs/_WRITING`)

| Folder | Files | Markdown | Size (KB) | What it holds |
|---|---|---|---|---|
| `01_briefs/` | 38 | 38 | 568 | 30 numbered topic briefs (about 3,800 lines total) plus an index and a few imported one-off briefs (numbers 31 to 35) |
| `02_full_topics/` | 38 | 38 | 1,348 | The same 30 topics at full length |
| `03_wave1_expansion/` | 619 | 616 | 23,436 | 17 named theme folders plus a `New folder/` with 295 mixed deep dives and about 25 single-file `theme_19` to `theme_21` imports |
| `04_wave2_discoveries/` | 369 | 367 | 15,428 | Second-wave deep dives concentrated in seven themes |
| `_PROJECT_PLANS/` | 125 | 105 | 3,412 | 101 numbered plans (about 16,500 lines), an index, a backlog, competitor intelligence and an SDAIA AI-ethics sub-folder |
| `design/` | 1 | 1 | 36 | The design brief |
| `proj_documentation/` | 50 | 48 | 218 | Project-management methodology notes (agile, scrum, PMBOK, PRINCE2, SAFe, kanban, lean, six sigma, waterfall, devops) |
| Root | | | | Topic catalogue, expansion-opportunities note, zip and rar archives of the plans and the whole library |
| **Total** | **1,250** | **1,216** | **112,710** | |

Wave-1 theme sizes vary widely. Large themes: partner channel (51 files), process excellence (38), multi-country (38), HR and talent (37), user journeys (36), documentation and knowledge management (35). Small themes: Saudi regulatory, vertical plays, devops, AI/ML governance and customer lifecycle hold two files each in wave 1 (an overview and a discoveries log) because their depth moved to wave 2. Founder and executive holds nine files. Brand and marketing assets is empty in both waves.

Wave-2 theme sizes: Saudi regulatory 112 files, vertical plays 70, devops engineering 49, DR/BCP tabletop 31, founder executive 28, audit and compliance 26, risk management 25, hardware 25, user journeys 1. Nine wave-2 theme folders are empty.

## Library 2: engineering documentation (`DOCWRITR`)

| Folder | Files | Size (KB) | What it holds |
|---|---|---|---|
| Root | 11 | About 170 | README, DEPLOYMENT, DATABASE, FRONTEND, ENDPOINTS (worked examples), and six legacy-endpoint catalogues for the monolith |
| `manual/` | 17 | 220 | User manual: README plus chapters 00 to 15 organised by sidebar menu group |
| `endpoints/` | 10 | 80 | Modular API catalogue: README plus nine domain files covering about 483 endpoints across about 110 route files |
| `training/` | 8 | 116 | README, orientation, five role tracks, assessments |
| `knowledge-base/` | 5 | 88 | README, front-office how-to (32 articles), back-office how-to (34 articles), FAQ and troubleshooting, power-user tips (45) |
| `marketing/` | 4 | 72 | README, marketing plan, 90-day go-to-market plan, video scenarios (12 videos) |
| **Total** | **55** | **744** | About 13,660 lines of Markdown |

This library is the only one written against the shipped application screens and route files. It flags sample-data screens, integration-key dependencies and a set of unauthenticated endpoints. For any statement about what the product does today, it outranks the writing library.

## Library 3: project documents (`PROJECT/2`)

| Type | Count | Notes |
|---|---|---|
| Markdown | 19 | PRD, SRS, user stories, architecture, master architecture, RBAC matrix, execution plan, business plan, strategic plan, market analysis, competitive analysis, marketing and sales management plans, sales playbook, product overview, feature highlights, press kit, case-study template, database hardening sprint |
| PDF | 7 | Exports of the PRD, SRS, user stories, architecture, master architecture, RBAC matrix and execution plan |
| Media | 5 | Logo, two videos (promo and owner tour), two images |
| Spreadsheets | 2 | Content calendar, customer-journey plan |
| Other | 2 | An HTML architecture page and a saved browser page whose filename indicates stored API keys |
| **Total** | **35 files, 25,236 KB** | Size is dominated by the two videos |

The saved browser page named for API keys should be treated as a secret-bearing file: do not open it into documentation, do not archive it, and have its owner rotate anything it contains. This is recorded as a finding, not reproduced.

## Cross-library observations

| Observation | Implication |
|---|---|
| The writing library is about 150 times the size of the engineering docs | Depth is not the constraint; accuracy and currency are |
| Three tier-naming systems coexist (Basic/Standard/Premium; STARTER/PRO/ENTERPRISE; Starter/Growth/Pro/Chain/Enterprise) | Every commercial document must state which system it uses |
| Two financial models coexist (SAR ARR in the plans, USD revenue in the fact sheet and briefs) | Label the model in every table |
| Founder-library narratives quote customer counts and funding rounds that the plans treat as future milestones | Confirm against the cap table and CRM before external use |
| The engineering docs report ~483 modular endpoints while briefs report 1,000+ documented endpoints | Both are true of different surfaces (modular catalogue versus monolith plus modular); cite the surface |
| Brief 17 and some legacy files contain seeded demo credentials | Never reproduce; scrub before archiving |

## Where to find what

| Question | Best source |
|---|---|
| What does screen X do and who can open it | `DOCWRITR/manual/` |
| Which endpoint and which guard | `DOCWRITR/endpoints/` |
| How to deploy, back up, monitor | `DOCWRITR/DEPLOYMENT.md` |
| Dense facts on a topic in ten minutes | `docs/_WRITING/01_briefs/` |
| Operating plan for a function | `docs/_WRITING/_PROJECT_PLANS/` |
| Buyer-grade depth on regulation, verticals, devops, risk, DR, hardware | `docs/_WRITING/04_wave2_discoveries/` |
| Founder narrative, capital, exits | `docs/_WRITING/03_wave1_expansion/theme_17_founder_executive/` |
| Requirements, RBAC matrix, execution plan | `PROJECT/2/` |

## Open items
- Confirm whether the `New folder/` deep dives in wave 1 are duplicates of wave-2 material or unique content.
- Confirm ownership and rotation of the secret-bearing file in `PROJECT/2`.
- Re-run the measurement quarterly and record deltas in the content gap analysis.
