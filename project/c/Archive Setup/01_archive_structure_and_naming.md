# Archive Structure and Naming

| | |
|---|---|
| **Audience** | Operations, documentation owners, anyone filing or retrieving historical project material |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_archive_setup_procedure.md](02_archive_setup_procedure.md) · [../File Analysis/01_source_document_analysis.md](../File%20Analysis/01_source_document_analysis.md) · [../Best Practices/03_data_hygiene_best_practices.md](../Best%20Practices/03_data_hygiene_best_practices.md) |

## Summary
This document records the structure of the older `_ORGANIZED` archive as inventoried in the project tree file, explains what each top-level folder holds, and sets the naming and lifecycle rules from the knowledge-management plan (plan 25). It exists so that anyone can find a historical document quickly and so that new material is filed consistently rather than piled into "Documents".

## The `_ORGANIZED` archive at a glance

The inventory lists about 1,730 files across 17 numbered top-level folders and 51 sub-folders. Markdown and PNG dominate; presentations, Word documents and video make up most of the remainder.

| Folder | Files | Sub-folders | What it holds |
|---|---|---|---|
| `01_Overview/` | 84 | 4 (Documentation_Index, History, Planning, READMEs) | Business case, charters, executive summaries, completion reports, handoff notes, navigation and page-reference guides, user-flow indexes, design-system and component-library write-ups |
| `02_Business/` | 24 | 2 (Audience, Impact_Governance) | Audience definitions, governance and impact material |
| `03_Product_Features/` | 11 | 6 (Demo_Sales, Feature_Catalog, Modules, Navigation_Sidebar, Saudi_Localization, UI_Design_System) | Feature catalogues, module lists, sidebar navigation, Saudi localisation notes |
| `04_UI_Screens/` | 900 | 6 (Screen_Docs, Screenshots, UI_Specs and others) | Screen documentation and the bulk of the PNG screenshots |
| `05_Technical/` | 14 | 4 (Architecture, Project_Structure, Tasks_Planning, Tech_Stack) | Architecture and stack references |
| `06_API/` | 3 | 0 | Early API references |
| `07_Security_Compliance/` | 1 | 1 (Audit) | Security audit material |
| `08_User_Guides/` | 17 | 9 (Accountant, Administrator, Customer, FAQ_Troubleshooting, Portal, Purchase_Agent, Staff_HR, Technician, Training) | Role-based user guides |
| `09_Operations/` | 4 | 1 (Deployment) | Deployment notes |
| `10_Testing/` | 3 | 0 | Test reports and strategy |
| `11_Presentations/` | 204 | 0 | PowerPoint decks (pptx and ppt) |
| `12_Documents/` | 186 | 0 | Word documents (doc, docx, dotx) |
| `13_Spreadsheets/` | 36 | 0 | Excel workbooks |
| `14_PDFs/` | 5 | 0 | PDF exports |
| `15_Media/` | 176 | 0 | MP4 video, JPEG and PNG imagery |
| `16_HTML_Reports/` | 11 | 0 | HTML reports |
| `17_Installers_Logs/` | 53 | 1 (Logs) | Installer artefacts and log files |

File-type counts from the inventory: 521 PNG, 512 Markdown, 183 pptx, 168 doc, 134 mp4, 47 log, 31 docx, 21 ppt, 16 xls, 15 jpg, 15 jpeg, 13 xlsx, 12 html, 9 txt, 6 dotx.

## What the structure got right and wrong

Right: numbered folders give a stable reading order; role-based user guides are separated; screens are isolated from prose. Wrong: folders 11 to 16 are organised by file type rather than by topic, so a deck about pricing sits next to a deck about architecture; the `01_Overview` folder accumulated 84 loosely related files including handoff notes and cleanup reports; duplicate "complete documentation" files exist under several names.

The current knowledge base fixes this by organising by domain (the plan-25 workspace tree) and by keeping the archive as a time-stamped, read-only layer.

## Target archive structure

The knowledge-management plan defines the live workspace as:

```
Workspace
  01_Company            mission, values, OKRs, plans index
  02_Product            specs, ADRs, telemetry, glossary
  03_Engineering        runbooks, on-call, infrastructure
  04_Sales              battlecards, playbooks, pricing
  05_Marketing          campaigns, calendar, brand
  06_Customer Success   playbooks, health, training
  07_Operations         SOPs, RACI, vendor master
  08_Finance            close, AR/AP, tax, treasury
  09_People             handbook, policies, onboarding
  10_Legal & Compliance policies, contracts, register
  11_Field Manuals      Arabic/English customer-facing
  99_Archive            versioned, time-stamped
```

Everything in `_ORGANIZED` is archive material and belongs under `99_Archive`, keyed by original folder and year, unless it is promoted into a live section after review.

## Naming rules

| Rule | Example |
|---|---|
| Two-digit prefix plus snake_case for documents | `03_maintenance_and_backup_procedures.md` |
| Date-first for media and time-bound assets: `YYYYMMDD_topic_asset_locale_version` | `20260905_zatca_explainer_video_ar_v2.mp4` |
| Version in the filename only for released artefacts; drafts use the status field | `annual_report_2025_v3.pdf` |
| No spaces in new filenames; existing folder names with spaces are never renamed | Keep `Help Center & Support/` as is |
| Language suffix when bilingual variants exist | `_ar`, `_en` |
| Archive path mirrors origin: `99_Archive/<year>/<original_folder>/` | `99_Archive/2026/11_Presentations/` |

## Document types and required metadata

Plan 25 recognises nine document types: plan, spec/PRD, ADR, SOP, runbook, playbook, policy, reference and note. Every document carries an owner, a type tag, a status and a last-reviewed date. A note that survives 30 days of use is promoted to a higher type; a document 90 days past its review date triggers a soft-archive prompt; 30 days after soft-archive it moves to `99_Archive`.

## Retention and permissions

- Default open within the company; restricted areas are HR (compensation, performance), Legal (active matters), Security (incident details) and Finance (account credentials, banking).
- Anything touching customer data follows PDPL; invoices and ZATCA artefacts are retained for five years.
- Archive material is read-only; corrections are made by adding a newer version, never by editing the archived file.
- Files containing credentials or keys are never archived; they are deleted and the secret rotated.

## Open items
- Confirm whether the `_ORGANIZED` tree still exists on disk or only in the inventory file.
- Decide the archive retention period for installer artefacts and logs in `17_Installers_Logs`.
