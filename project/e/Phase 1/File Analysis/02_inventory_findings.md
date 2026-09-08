# Inventory Findings (scan of 2026-09-05)

| | |
|---|---|
| **Audience** | Documentation lead, migration reviewers, Phase 2 information architects |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_file_inventory_method.md`, `../File Organization/02_migration_map_old_to_new.md`, `../Archive Setup/01_archive_setup_plan.md` |

## Summary

The scan covered four sources plus three asset stores. In total the estate holds roughly 1,360 live files across the three live sources, of which about 1,290 are Markdown, and a further 1,766 file entries recorded in the old `_ORGANIZED` listing, of which fewer than a third are Markdown. The old archive is dominated by screenshots, presentations, Word files, and video; the live sources are almost entirely Markdown. No exact duplicate basenames exist inside the old listing, but 127 names carry copy-style suffixes and several titles repeat with small wording changes.

## Scan record: live sources

| Source | Files | Markdown | Size | Notes |
|---|---|---|---|---|
| `/c/docs/_WRITING` | 1,250 | 1,216 | 111 MB | Also 11 PDF, 9 DOCX, 7 RAR, 2 ZIP, 2 YAML, 2 PY, 1 7Z |
| `/c/DOCWRITR` | 55 | 55 | 744 KB | Pure Markdown, generated from the codebase |
| `PROJECT/2` | 35 entries | 19 | 25 MB | 7 PDFs, 2 MP4 (14.5 MB and 6.3 MB), 2 XLSX, 2 PNG, 1 HTML, sub-folders `API`, `SALIS`, `WhatsApp` |

### `_WRITING` breakdown

| Sub-folder | Files | Size | Content |
|---|---|---|---|
| `01_briefs` | 38 | 568 KB | 30 topic briefs plus index |
| `02_full_topics` | 38 | 1.4 MB | Same 30 topics, full length |
| `03_wave1_expansion` | 619 | 23 MB | 17 themes plus `New folder` (295 mixed deep dives) |
| `04_wave2_discoveries` | 369 | 16 MB | Further themed deep dives |
| `_PROJECT_PLANS` | 125 | 3.4 MB | 101 numbered plans, competitor intelligence, SDAIA ethics |
| `proj_documentation` | 50 | 218 KB | PM methodology notes |
| `docw` | 3 | 1.2 MB | Archives |
| `design` | 1 | 36 KB | Design brief |

### `DOCWRITR` breakdown

| Sub-folder | Files | Content |
|---|---|---|
| top level | 11 | README, DEPLOYMENT, DATABASE, FRONTEND, ENDPOINTS, five legacy endpoint parts |
| `endpoints` | 10 | Modular API catalog, 9 domain docs plus README (~483 endpoints, ~110 route files) |
| `manual` | 17 | 16 chapters (00 to 15) plus README |
| `training` | 8 | Orientation, 5 role tracks, assessments, README |
| `knowledge-base` | 5 | Front-office how-to (32 articles), back-office how-to (34), FAQ and troubleshooting, 45 power-user tips, README |
| `marketing` | 4 | Plan, 90-day GTM, video scenarios, README |

### `PROJECT/2` Markdown

19 Markdown files totalling 7,841 lines. The largest are `SALIS_AUTO_EXECUTION_PLAN.md` (about 78 KB), `srs.md` (about 69 KB), and `prd.md` (about 52 KB). Seven PDFs (architecture, execution plan, master architecture, PRD, RBAC matrix, SRS, user stories) are renders of Markdown siblings and should not be migrated as separate documents.

## Scan record: old archive listing (`full_tree.txt`)

The listing is 1,962 lines (72 KB). Lines 1 to about 1,780 are the `_ORGANIZED` tree; the remaining 180 unindented lines are an appended plan text (garage marketing toolkit) that does not belong to the tree and should be treated as a stray paste.

| Section | File entries |
|---|---|
| `01_Overview` | 88 |
| `02_Business` | 26 |
| `03_Product_Features` | 17 |
| `04_UI_Screens` | 906 |
| `05_Technical` | 18 |
| `06_API` | 3 |
| `07_Security_Compliance` | 2 |
| `08_User_Guides` | 26 |
| `09_Operations` | 5 |
| `10_Testing` | 3 |
| `11_Presentations` | 204 |
| `12_Documents` | 186 |
| `13_Spreadsheets` | 36 |
| `14_PDFs` | 5 |
| `15_Media` | 176 |
| `16_HTML_Reports` | 11 |
| `17_Installers_Logs` | 54 |
| **Total** | **1,766** across 52 directories |

### Formats in the old archive

| Extension | Count | Extension | Count |
|---|---|---|---|
| `.png` | 521 | `.jpg` / `.jpeg` | 15 / 15 |
| `.md` | 512 | `.xlsx` | 13 |
| `.pptx` | 183 | `.html` | 12 |
| `.doc` | 168 | `.txt` | 9 |
| `.mp4` | 134 | `.dotx` | 6 |
| `.log` | 47 | `.pdf` | 5 |
| `.docx` | 31 | `.odt` / `.ods` | 4 / 4 |
| `.ppt` | 21 | `.m4a` | 4 |
| `.xls` | 16 | `.xlsb` | 3 |

Markdown is 29% of entries; images 31%; presentations 12%; Word-family 12%; video 8%.

## Scan record: asset stores

| Store | Entries | Size | Content |
|---|---|---|---|
| `PROJECT/screens` | 210 PNG plus a `Videos` sub-folder | 36 MB | Named by feature (`accounts_payable.png`, `ai_chatbot.png`, `balance_sheet.png`) |
| `PROJECT/visuals` | 3,540 PNG plus a `Videos` sub-folder | 13 MB | Mostly `PNG_<number>.png` exports; one named `System_Architecture_Diagram.png` |
| `PROJECT/app pages` | 305 HTML, 1 TXT | not measured | Captured page HTML |

## Duplicates observed

| Type | Evidence | Recommendation |
|---|---|---|
| Exact basename duplicates in old listing | 0 found | None needed |
| Copy-style suffixes | 127 lines match `(1)`, `_1`, `_1_1`, `copy`, `final`, `old`, `v2` | Review each; keep the newest, archive the rest |
| Arabic document pairs | Two `.docx` titles appear both plain and with ` (1)` (digital transformation guide; service-centre system explainer) | Keep one, rename per naming rules |
| Presentation exports | Many `20260108_<date>_<id>_1.ppt` and `_1_1.ppt` names in `11_Presentations` | Likely repeated exports of the same deck; hash when files are available |
| Near-identical `.odt` names | Three `salisauto_integrated_management_platform*.odt` variants in `02_Business/Impact_Governance` | Keep the plainly named one |
| Overlapping "complete documentation" files | `SALIS_AUTO_COMPLETE_DOCUMENTATION.md`, `SALIS_AUTO_COMPLETE_PROJECT_DOCUMENTATION.md`, `SALIS_AUTO_COMPLETE_APPLICATION_DESCRIPTION.md`, `SALIS_AUTO_DOCUMENTATION.md` in `01_Overview` | Merge into one product overview; archive originals |
| Markdown with PDF render | `PROJECT/2`: 7 PDFs mirror Markdown siblings | Migrate Markdown only |
| Brief and full topic pairs | `_WRITING/01_briefs` and `02_full_topics` cover the same 30 topics | Treat as summary and detail of one topic, not duplicates |

## What the findings mean for migration

1. Conversion effort is concentrated in Office and presentation formats: about 430 Word, PowerPoint, and spreadsheet files in the old archive have no Markdown equivalent. Prioritise the 88 files in `01_Overview`, 26 in `08_User_Guides`, and 26 in `02_Business`; leave `11_Presentations` and `13_Spreadsheets` as attachments.
2. `04_UI_Screens` (906 entries, mostly PNG) is an asset store, not documentation; it maps to `PROJECT/screens` and `PROJECT/visuals`.
3. `15_Media` (176 entries, mostly video and audio) and `17_Installers_Logs` stay in Tier 0.
4. The live sources need no conversion; they need selection and synthesis. `DOCWRITR` is the most product-accurate and should be treated as canonical where sources disagree.
5. Source figures differ on scale: `DOCWRITR` reports 407 schema tables and ~483 modular endpoints; theme 15 cites 290+ tables, 1,198 endpoints, and 174 portal pages; the fact sheet gives 320+ tables, 1,000+ endpoints, 235 pages. The KB uses the fact sheet figures and notes `DOCWRITR` as the current schema count.

## Open items

- `[to confirm]` Whether the physical `_ORGANIZED` files are reachable so that hash-based duplicate detection can run.
- `[to confirm]` Whether the appended plan text at the end of `full_tree.txt` should be removed from the listing file.
- `[to confirm]` Size of `PROJECT/app pages` (not measured in this scan).
