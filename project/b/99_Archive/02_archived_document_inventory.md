# Archived Document Inventory

| | |
|---|---|
| **Audience** | Documentation owner, anyone searching for legacy material, auditors tracing evidence |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_archive_policy.md](./01_archive_policy.md), `../13_Project Closure & Lessons Learned/01_project_closure_report.md`, `../01_Introduction & Overview/` |

## Summary

This inventory summarises the older `_ORGANIZED` archive as recorded in the project inventory file `full_tree.txt` (1,962 lines). The archive has 17 top-level sections holding 1,911 files. Counts below were computed from the indentation of the inventory file and are approximate to that snapshot; the live folder may differ. Use this document to find where legacy material sits before the current documentation set was written.

## Section overview

| Section | Files | Sub-folders | What it holds |
|---|---|---|---|
| 01_Overview | 84 | 4 (Documentation_Index, History, Planning, READMEs) | Business case, executive summary, project charter, release notes, component library, design system, API reference, authentication guide, backup and recovery procedures, monitoring guide, security audit checklist, Saudi features, mobile web apps phase, comprehensive test report |
| 02_Business | 24 | 2 (Audience, Impact_Governance) | Audience analyses and the AI governance reports |
| 03_Product_Features | 11 | 6 (Demo_Sales, Feature_Catalog, Modules, Navigation_Sidebar, Saudi_Localization, UI_Design_System) | Feature catalogue, module lists, sidebar navigation, localisation notes |
| 04_UI_Screens | 901 | 3 top-level (Screen_Docs, Screenshots, UI_Specs) plus nested | Screen documentation, screenshots (the bulk of the 521 PNG files), UI specifications |
| 05_Technical | 14 | 4 (Architecture, Project_Structure, Tasks_Planning, Tech_Stack) | Architecture notes, project structure, task planning, stack description |
| 06_API | 3 | 0 | API reference exports |
| 07_Security_Compliance | 1 | 1 (Audit) | Audit material |
| 08_User_Guides | 17 | 9 (Accountant, Administrator, Customer, FAQ_Troubleshooting, Portal, Purchase_Agent, Staff_HR, Technician, Training) | Role-based user guides and FAQ |
| 09_Operations | 4 | 1 (Deployment) | Deployment notes |
| 10_Testing | 3 | 0 | Test reports |
| 11_Presentations | 204 | 0 | PowerPoint decks, including a government pitch deck and many dated imports |
| 12_Documents | 186 | 0 | Word documents (168 .doc, 31 .docx across the archive) |
| 13_Spreadsheets | 36 | 0 | Excel workbooks (.xls and .xlsx) |
| 14_PDFs | 5 | 0 | PDF exports |
| 15_Media | 176 | 0 | Video (134 .mp4) and audio, including marketing clips such as a Saudi startup blueprint and a digitising-the-automotive-ecosystem piece |
| 16_HTML_Reports | 11 | 0 | HTML reports, including the folder restructure plan and the bilingual coverage report |
| 17_Installers_Logs | 231 | 1 (Logs) | Installer packages and 47 timestamped log files from January 2026 |
| **Total** | **1,911** | | |

## File types across the archive

| Extension | Count | Note |
|---|---|---|
| .png | 521 | Almost entirely UI screenshots in section 04 |
| .md | 512 | Markdown documentation across sections 01 to 10 |
| .pptx | 183 | Presentations |
| .doc | 168 | Legacy Word documents |
| .mp4 | 134 | Video |
| .log | 47 | Logs from 8 January 2026 runs |
| .docx | 31 | Word documents |
| .ppt | 21 | Legacy presentations |
| .xls | 16 | Legacy spreadsheets |
| .jpg and .jpeg | 30 | Photos |
| .xlsx | 13 | Spreadsheets |
| .html | 12 | Reports |
| .txt | 9 | Notes |
| no extension | 22 | Mixed |

## Where legacy topics now live

| Legacy location | Current documentation set folder |
|---|---|
| 01_Overview business case, charter, executive summary | `01_Introduction & Overview`, `02_Project Management & Strategy` |
| 01_Overview backup, monitoring, deployment guides | `08_Deployment & Maintenance` |
| 01_Overview security audit checklist, client and technician portal security | `09_Security & Compliance` |
| 01_Overview comprehensive test report; 10_Testing | `07_Testing & Quality Assurance` |
| 02_Business audience and governance | `03_Business & Financial Documentation`, `09_Security & Compliance` |
| 03_Product_Features, 04_UI_Screens | `06_Product & Module Documentation`, `05_Architecture & Design` |
| 08_User_Guides | `Help Center & Support`, `11_Training & Development` |
| 08_User_Guides/Training | `11_Training & Development`, `Learning & Certification` |
| 11_Presentations, 12_Documents, 13_Spreadsheets | Retained in archive; summarised in business folders where relevant |
| 15_Media | Retained in archive as brand assets |
| 16_HTML_Reports | `13_Project Closure & Lessons Learned` (folder-health findings) |
| 17_Installers_Logs | Regenerable; candidate for disposal under the archive policy after a diff record |

## Known findings about this archive

- The April 2026 folder-health scan of the wider project counted 68,889 files; this `_ORGANIZED` slice is the curated 1,911-file subset.
- The bilingual report covered 11,790 files: 98.0% English-only, 2.0% bilingual, 0% Arabic-only.
- Large exports and unnamed folders identified in that scan are not in this inventory and were not deleted because full diffs showed real differences.
- Several section 01 documents reference credentials or demo accounts; any such content is redacted before reuse, never copied forward.

## How to use this inventory

1. Search this document for the topic.
2. Open the matching section in the archive; screenshots are under section 04 by screen name.
3. If a current document exists in the mapping table, prefer it; the archive is historical.
4. If you archive or dispose of anything, append a row to the log below in the same change.

## Archive log

| Date | Action | Path | Reason | Approver |
|---|---|---|---|---|
| 2026-09-05 | Inventory created | `_ORGANIZED` (17 sections, 1,911 files) | Baseline for this documentation set | Documentation owner `[to confirm]` |

## Open items

- Confirm the live file counts against the inventory snapshot.
- Decide the disposal date for section 17 installers and logs.
- Confirm which section 01 documents are superseded by the current set and mark them.
