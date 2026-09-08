# Organization Rules

| | |
|---|---|
| **Audience** | Writers performing the migration, documentation lead, folder owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_migration_map_old_to_new.md`, `../Archive Setup/02_folder_taxonomy_and_naming.md`, `../File Analysis/02_inventory_findings.md` |

## Summary

These rules govern how files move from the old `_ORGANIZED` archive and the Tier 2 source libraries into the PROJECT working archive. They decide where a file goes, which copy is canonical when several exist, what gets converted to Markdown, what stays as an attachment, and what is archived or dropped. The rules are deliberately few; the exception log handles the rest.

## Rule 1: place by audience and purpose, not by format

The old archive grouped by format (`12_Documents`, `13_Spreadsheets`, `14_PDFs`, `16_HTML_Reports`). The new layout groups by what a reader needs. A pricing spreadsheet belongs with financial planning, not with other spreadsheets.

| Purpose | Primary destination |
|---|---|
| Strategy, business case, market, investor | `a/01_Strategy`, `d/03_Business_and_Financials`, `d/04_Investor_and_Legal_Documents` |
| Requirements, PRD, SRS, user stories | `a/02_Requirements`, `d/06_Feature_Modules_and_Requirements` |
| Architecture, database, API | `a/03_Architecture`, `a/04_Data`, `d/05_Product_Architecture_and_Design`, `c/Utilities_Openapi` |
| UI/UX, design system, mockups | `a/05_UIUX`, `b/04_Visuals`, assets to `screens/` and `visuals/` |
| User guides, manuals, how-to | `e/User Documentation`, `e/Help Center`, `d/14_Knowledge_Base_and_Documentation` |
| Training | `e/Learning Center`, `e/Training & Development`, `a/09_Expert_Training`, `salisauto_Training_Academy_Bundle16` |
| Operations, deployment, backup, monitoring | `a/06_Operations`, `d/08_Deployment_Maintenance_DevOps`, `e/Admin & Maintenance` |
| Security, compliance, RBAC | `d/09_Security_Compliance_and_Governance`, `salisauto_Legal_Compliance_Bundle17` |
| Testing and QA | `d/07_Quality_Assurance_and_Testing` |
| Presentations, pitch, demo | `Stages/Stage_N_Pitch_Video_Pack`, `d/04_Investor_and_Legal_Documents` |
| Lessons learned, closure, retrospectives | `d/13_Lessons_Learned_and_Project_Closure`, `b/13_Project Closure & Lessons Learned` |

When a file fits two destinations, place it in the `d/` area (the broadest taxonomy) and link from the other.

## Rule 2: one canonical copy

1. Markdown beats PDF, DOCX, or HTML renders of the same text.
2. Of several Markdown variants, the most recent by content (not file date) is canonical; older ones go to `99_Archive` with a dated sub-folder.
3. The canonical file carries a `supersedes:` list in front matter naming the archived variants.
4. `DOCWRITR` wins on product behaviour; `_WRITING` briefs win on strategy and plans; `PROJECT/2` wins on formal requirements (PRD, SRS, RBAC matrix, execution plan).

## Rule 3: convert or attach by format

| Format | Action | Notes |
|---|---|---|
| `.md` | Migrate; rename to `NN_snake_case.md`; add front matter | Split above 480 lines |
| `.txt` | Convert to Markdown if it is prose; otherwise attach | `b/00.txt` (Workshop ERP Guide) is prose and converts |
| `.doc`, `.docx`, `.odt`, `.dotx` | Convert to Markdown when the content is a document the KB needs (policies, SLA, terms, guides); otherwise attach | Governance set in `02_Business/Impact_Governance` converts |
| `.ppt`, `.pptx` | Attach; write a one-page Markdown summary only for decks still in use | 204 decks; most are export repeats |
| `.xls`, `.xlsx`, `.xlsb`, `.ods` | Attach; extract tables to Markdown only when they are reference data (module list, feature guide) | Arabic module specification and feature guide spreadsheets are reference data |
| `.pdf` | Attach only if no source exists; otherwise drop | All 7 PDFs in `PROJECT/2` have Markdown sources |
| `.html` | Convert reports to Markdown; page captures stay in `app pages/` | 12 HTML reports in old archive, 305 captures |
| `.png`, `.jpg`, `.jpeg` | Move to `screens/` (named feature captures) or `visuals/` (exports); rename descriptively when referenced | 521 PNG in old archive |
| `.mp4`, `.m4a` | Stay in Tier 0 or a media store; KB links by title | 134 MP4, 4 M4A |
| `.log` | Never migrate; Tier 0 only | Secrets risk |
| `.rar`, `.zip`, `.7z` | Unpack into Tier 0, inventory contents, then apply these rules | 10 archives in `_WRITING` |

Conversion is done with any tool that produces clean Markdown; the converter's name is not prescribed. Converted files get `source_format:` and `converted_on:` in front matter.

## Rule 4: merge, do not accumulate

- Files whose titles differ only by suffix, typo, or wording are merged into one.
- When merging, keep the union of facts; where facts conflict, keep the most recent or most specific and add a one-line discrepancy note.
- Never merge across confidentiality classes (see Phase 3); an internal post-mortem and its public summary remain two files.

## Rule 5: archive rather than delete

- Nothing from the old archive is deleted during Phase 1.
- Archived items go to the nearest `99_Archive` with a `YYYY-MM-DD_description` sub-folder.
- Items with no foreseeable use (installer logs, chat exports, duplicate deck exports) are listed in the exception log as "drop candidates" for a decision after Phase 4.

## Rule 6: scan before moving

Every batch is grepped for secrets indicators (see `../File Analysis/01_file_inventory_method.md`) before it enters Tier 1. Seeded demo credentials, connection strings, and API keys are replaced with the environment variable name or the phrase "issued by the administrator".

## Exception log format

Each old section keeps one exception log inside the migration map's status notes or a short `99_exceptions_<section>.md` `[to confirm]` in the destination folder.

| Field | Content |
|---|---|
| Old path | Path as listed in `full_tree.txt` |
| Decision | Migrated, merged into X, attached, archived, drop candidate |
| Reason | One line |
| Decided by | Role |
| Date | ISO date |

## Migration checklist per section

1. Read the section's row in `02_migration_map_old_to_new.md`.
2. List its files; group duplicates.
3. Pick canonical copies (Rule 2).
4. Convert or attach (Rule 3).
5. Rename per naming rules; add front matter.
6. Secrets scan (Rule 6).
7. Move; write exception log entries.
8. Mark the section done in the map.

## Open items

- `[to confirm]` Exception log location (in-map notes versus per-folder file).
- `[to confirm]` Whether `b/`, `f/`, `g/`, `h/` remain migration targets or only `a/`, `d/`, `e/`, `Stages/`, and bundles.
