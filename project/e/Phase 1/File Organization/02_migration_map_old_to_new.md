# Migration Map: `_ORGANIZED` (old) to PROJECT (new)

| | |
|---|---|
| **Audience** | Writers performing the migration, documentation lead, anyone tracing where an old file went |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_organization_rules.md`, `../File Analysis/02_inventory_findings.md`, `../Archive Setup/02_folder_taxonomy_and_naming.md` |

## Summary

The old archive listed in `PROJECT/full_tree.txt` has 17 numbered sections holding 1,766 file entries in 52 directories. This map gives each section a primary destination in the new PROJECT layout, names the notable files, states the conversion need, and says what is attached, archived, or dropped. Counts come from the 2026-09-05 inventory. The status column is updated as sections are migrated.

## Destination legend

| Code | Destination |
|---|---|
| A | `PROJECT/a/` (strategy, requirements, architecture, data, UI/UX, operations, study guide, expert training) |
| B | `PROJECT/b/` (lifecycle set and working notes) |
| C | `PROJECT/c/` (executive pack, management functionalities, OpenAPI utilities, mirrored KB folders) |
| D | `PROJECT/d/` (26-area lifecycle taxonomy; the default home) |
| E | `PROJECT/e/` content folders (User Documentation, Help Center, Learning Center, Admin & Maintenance, Product & Module Documentation) |
| S | `PROJECT/Stages/` stage packs |
| KB | `SalisAuto Knowledge Base/`, `SalisAuto_KnowledgeBase_Starter/` |
| BU | Bundles: `salisauto_Full_20_Bundles_MasterPack`, `..._Legal_Compliance_Bundle17`, `..._POC_Commercial_Bundle7`, `..._Partner_Enablement_Bundle19`, `..._Training_Academy_Bundle16` |
| AS | Asset stores `screens/`, `visuals/`, `app pages/` |
| T0 | Tier 0 raw capture (not migrated) |

## Section map

| Old section | Entries | Primary destination | Secondary | Conversion | Status |
|---|---|---|---|---|---|
| `01_Overview` | 88 | D `01_Introduction_and_Overview`, `02_Project_Management_and_Strategy` | A `01_Strategy`, C `Executive_Pack`, E `Product & Module Documentation` | Merge the four "complete documentation" variants into one; `00.txt` and `000.txt` to review | Open |
| `02_Business` | 26 | D `03_Business_and_Financials`, `09_Security_Compliance_and_Governance` | BU Legal & Compliance 17, S `Stage_Q_ESG_Vision2030_Pack` | Convert the 11 numbered governance `.docx` (accountability, human-rights impact, risk, privacy, transparency, fairness), SLA, terms, privacy policy, test plan to Markdown | Open |
| `03_Product_Features` | 17 | E `Product & Module Documentation`, D `06_Feature_Modules_and_Requirements` | BU POC Commercial 7 (demo and sales sub-folder), D `16_Globalization_Localization_Strategy` (Saudi localisation), A `05_UIUX` (UI design system) | Mostly Markdown; rename | Open |
| `04_UI_Screens` | 906 | AS `screens/` and `visuals/` | E `User Documentation` for the numbered screen docs (`01-dashboard-overview.md` to `06-job-cards-service.md` and onward) | Images move; `Screen_Docs` and `UI_Specs` Markdown migrate; `Screenshots` stay images | Open |
| `05_Technical` | 18 | A `03_Architecture`, `04_Data`, D `05_Product_Architecture_and_Design` | C `Utilities_Openapi`, D `08_Deployment_Maintenance_DevOps` | Two API references (`6-api-reference.md`, `25-API_REFERENCE.md`) merge; `DOCWRITR/endpoints` supersedes both; the `.cjs` demo script is attached, not converted | Open |
| `06_API` | 3 | D `26_Appendices_References_Resources` | E `Help Center` (FAQ), D `01_Introduction` (project overview), release notes to the changelog set | Files are mislabelled (FAQ, overview, release notes are not API docs); reclassify | Open |
| `07_Security_Compliance` | 2 | D `09_Security_Compliance_and_Governance` | BU Legal & Compliance 17 | `Audit` sub-folder content converts | Open |
| `08_User_Guides` | 26 | E `User Documentation`, E `Help Center` | E `Learning Center` (`Training` sub-folder), D `14_Knowledge_Base_and_Documentation`, `17_Help_Center_and_Support` | Role sub-folders (Accountant, Administrator, Customer, Portal, Purchase Agent, Staff HR, Technician) map to portal chapters; `USER-MANUAL.md` superseded by `DOCWRITR/manual` | Open |
| `09_Operations` | 5 | E `Admin & Maintenance`, D `08_Deployment_Maintenance_DevOps` | A `06_Operations` | Data seeding guide and RBAC documentation are internal; RBAC content superseded by `PROJECT/2/MASTER_RBAC_MATRIX.md` | Open |
| `10_Testing` | 3 | D `07_Quality_Assurance_and_Testing` | B `07_Testing & Quality Assurance` | Issues, review summary, testing report migrate as historical reports | Open |
| `11_Presentations` | 204 | S `Stage_N_Pitch_Video_Pack`, D `04_Investor_and_Legal_Documents` | BU POC Commercial 7 | Attach; write a one-page summary only for the government pitch deck and the "start here" deck; repeated `_1`, `_1_1` exports archived | Open |
| `12_Documents` | 186 | D by topic (rule 1) | B `99_Archive` for dated exports | Triage: named documents (project history, partnership and business development template) convert; dated `20260108_*` exports need a human title before placement | Open |
| `13_Spreadsheets` | 36 | D by topic | A `04_Data` for data reference | Attach; extract the Arabic module-specification and feature-guide workbooks to Markdown tables | Open |
| `14_PDFs` | 5 | D `04_Investor_and_Legal_Documents` (investor pitch deck) | T0 | Investor deck attaches; four print proofs (`Sah print`, `24 - 4`) are drop candidates | Open |
| `15_Media` | 176 | T0 | S `Stage_N_Pitch_Video_Pack` index links | Not migrated; catalogued by title in a media index `[to confirm]` | Open |
| `16_HTML_Reports` | 11 | D by topic | C `Executive_Pack` | Convert reports (bilingual report, brand guidelines, competitor matrix, documentation hub, duplicate report, financial dashboard) to Markdown; brand guidelines to `a/05_UIUX` | Open |
| `17_Installers_Logs` | 54 | T0 | none | Never migrated; 47 log files are a secrets risk | Closed (no action) |

## Notable files and their targets

| Old path | New home | Note |
|---|---|---|
| `01_Overview/3-project-charter.md`, `4-project-overview.md`, `16-executive-summary.md` | D `01_Introduction_and_Overview` | Charter and overview are the seed for the KB introduction |
| `01_Overview/Planning/MASTER_PLAN.md`, `EXECUTION_PLAN.md`, `47-PHASES_5-8_IMPLEMENTATION_PLAN.md` | D `02_Project_Management_and_Strategy` | `PROJECT/2/SALIS_AUTO_EXECUTION_PLAN.md` is canonical for the execution plan |
| `01_Overview/12-component-library.md`, `13-design-system.md`, `SALIS_AUTO_UIUX_DESIGN_SYSTEM.md`, `COMPONENT_LIBRARY_GUIDE.md` | A `05_UIUX` | Merge into design-system reference; Design System v14.0.0 per fact sheet |
| `01_Overview/27-AUTHENTICATION_GUIDE.md`, `72-AUTHENTICATION_RBAC_GUIDE.md`, `79-USER_ROLES_GUIDE.md`, `60-USER-UI-ACCESS-MATRIX.md` | D `09_Security_Compliance_and_Governance` | Cross-check against `PROJECT/2/MASTER_RBAC_MATRIX.md` |
| `01_Overview/28-BACKUP_RECOVERY_PROCEDURES.md`, `30-MONITORING_LOGGING_GUIDE.md`, `69-TROUBLESHOOTING-GUIDE.md` | E `Admin & Maintenance` | Troubleshooting also feeds the Help Center FAQ |
| `01_Overview/38-SAUDI_ARABIA_FEATURES.md`, `73-COMPLIANCE_FLOWS.md` | D `16_Globalization_Localization_Strategy`, BU Legal & Compliance 17 | ZATCA, VAT, Hijri, Arabic-first |
| `01_Overview/71-ALL_USER_SCENARIOS.md`, `75-OPERATIONAL_LIFECYCLE.md`, `76-PORTAL_FLOWS.md`, `77-SALIS_AUTO_USER_FLOWS_INDEX.md`, `80- WORKFLOW_DIAGRAMS.md` | E `User Documentation` | Rename `80- WORKFLOW_DIAGRAMS.md` (space in name) |
| `01_Overview/SALIS_AUTO_TRAINING_SCRIPTS.md`, `55-VIDEO_SCRIPT_OUTLINES.md` | E `Learning Center`, BU Training Academy 16 | Pair with `DOCWRITR/marketing` video scenarios |
| `01_Overview/HANDOFF_GROUP_*.md` (5 files), `Cleanup_Review_2026-04-08.md`, `FolderHealth_Report_*.md` | D `13_Lessons_Learned_and_Project_Closure` | Historical; archive after summarising |
| `01_Overview/conversation.md`, `C.md`, `Merged Files List.txt` | T0 | Working notes |
| `02_Business/Impact_Governance/SalisAuto_SLA.docx`, `SalisAuto_Terms_of_Service.docx`, `SalisAuto_Privacy_Policy.docx` | BU Legal & Compliance 17, D `04_Investor_and_Legal_Documents` | Convert; SLA tiers 99.5 / 99.9 / 99.95 per fact sheet |
| `02_Business/Audience/53-AUDIENCE_PAIN_POINTS.md` | D `03_Business_and_Financials`, A `01_Strategy` | Feeds personas |
| `03_Product_Features/Demo_Sales/DEMO_WALKTHROUGH.md` | BU POC Commercial 7 | Pair with `05_Technical/SLIS-GMS-Demo-Walkthrough.cjs` |
| `08_User_Guides/FAQ_Troubleshooting/` | E `Help Center` | Superseded in part by `DOCWRITR/knowledge-base/faq-troubleshooting.md` |
| `09_Operations/57-DATA-SEEDING-GUIDE.md` | E `Admin & Maintenance` (internal class) | Contains demo account references; secrets scan required |
| `16_HTML_Reports/SalisAuto_Duplicate_Report.html` | `../File Analysis/` reference | An earlier duplicate analysis; compare with the 2026-09-05 findings |

## Sequence and effort

| Wave | Sections | Reason |
|---|---|---|
| 1 | `01`, `03`, `05`, `08`, `09` | Markdown-heavy; feeds Phase 2 templates and the help centre backlog immediately |
| 2 | `02`, `06`, `07`, `10`, `16` | Small sections; conversion of governance documents and HTML reports |
| 3 | `04`, `12`, `13` | Large; mostly attach or move images; needs titling of dated exports |
| 4 | `11`, `14`, `15` | Attach-only; index by title |
| none | `17` | Not migrated |

## Open items

- `[to confirm]` Whether the physical files behind `full_tree.txt` are available; without them only the map can be prepared, not executed.
- `[to confirm]` Media index location for `15_Media` titles.
- `[to confirm]` Whether `b/`, `f/`, `g/`, `h/` receive copies or links only.
