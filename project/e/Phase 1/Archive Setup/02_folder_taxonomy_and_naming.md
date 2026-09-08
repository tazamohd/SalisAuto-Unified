# Folder Taxonomy and Naming

| | |
|---|---|
| **Audience** | Writers, documentation lead, anyone creating or moving files in PROJECT |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_archive_setup_plan.md`, `../File Organization/01_organization_rules.md`, `../../Phase 2/Structure/01_kb_information_architecture.md` |

## Summary

This document fixes the folder taxonomy for the PROJECT working archive and the naming rules for folders and files. The taxonomy already exists on disk (lettered folders `a` to `h`, `Stages`, bundle folders, and knowledge-base folders); the job here is to state what each level means so that new material lands in a predictable place. Naming rules are chosen to survive OneDrive sync, Git, and shell scripts.

## Top-level taxonomy

| Folder | Meaning | Typical content |
|---|---|---|
| `a/` | Strategy, requirements, architecture, data, UI/UX, operations, study guide, expert training | Numbered `01_Strategy` to `09_Expert_Training` |
| `b/` | Project lifecycle set (introduction, PM, business, investor, architecture, modules, QA, deployment, security, CX, training, future, closure) plus working notes | 13 numbered areas, `99_Archive`, loose notes and prompts |
| `c/` | Programme packs: executive pack, management functionalities, manufacturing media, OpenAPI utilities, plus mirrored KB folders | Mixed |
| `d/` | The broadest lifecycle taxonomy: 26 numbered areas from introduction to appendices | `14_Knowledge_Base_and_Documentation`, `17_Help_Center_and_Support`, `18_Learning_and_Certification` |
| `e/` | This folder: the KB programme and its content folders | Phases 1 to 4 and content folders |
| `f/` | Four-part set: executive overview, technical specification, product and module docs, business and financial planning | Numbered 1 to 4 |
| `g/` | Nine-part set: core project docs, technical, user and training, market, partnerships, marketing, financial, future, documentation index | Numbered 1 to 9 |
| `h/` | Book-style outline: introduction, core and advanced functionality, emerging tech, CX, sustainability, security, BI, customisation, future, references | Numbered 1 to 11 |
| `Stages/` | Stage packs A to R (templates, team organisation, pitch video, case studies, competitive moat, ESG and Vision 2030, localisation) | One folder per stage |
| `salisauto_*_Bundle*/` | Deliverable bundles: full 20-bundle master pack, legal and compliance (17), POC commercial (7), partner enablement (19), training academy (16) | Bundle contents |
| `SalisAuto Knowledge Base/`, `SalisAuto_KnowledgeBase_Starter/` | KB seed folders (introduction, PM, business, investor, help centre, learning) | Starter articles |
| `screens/`, `visuals/`, `app pages/` | Asset stores: 210 screen PNGs, 3,540 visual PNGs, 305 HTML page captures | Images and captures only |
| `zip/` | Export bundles produced in Phase 4 | Archives only |
| `vehicle_data_templates/` | Vehicle data import templates | Templates |

Overlap between `b`, `d`, `f`, `g`, and `h` is deliberate at this stage: they are different audience views of the same estate. The migration map in `../File Organization/` says which view is primary for each old section.

## Folder naming rules

1. Existing folder names are never changed, even when they contain spaces or `&` (for example `Help Center & Support`). Scripts must quote paths.
2. New folders are not created by writers during the KB programme. Requests go to the documentation lead.
3. Numbered folders use a two-digit prefix and an underscore or a space consistently within their parent; do not mix styles inside one parent.
4. `99_Archive` is the only archive folder name; dated sub-folders inside it use `YYYY-MM-DD_description`.

## File naming rules

| Rule | Example | Reason |
|---|---|---|
| `NN_snake_case.md`, two-digit prefix, lowercase | `01_archive_setup_plan.md` | Sorts predictably; readable in shell |
| One topic per file, 80 to 350 lines, hard maximum 480 | | Findable and reviewable |
| No spaces, `&`, or parentheses in new file names | `zatca_phase2_setup.md` not `ZATCA (Phase 2) setup.md` | The old archive has 127 names with `(1)`, `_1`, or copy-style suffixes that signal duplicates |
| Images: kebab-case, descriptive, PNG | `create-invoice-step-3.png` | Matches the docs style guide in theme 15 |
| Bilingual pairs share a stem with a language suffix | `01_login.en.md`, `01_login.ar.md` | Keeps pairs adjacent |
| Dates in ISO form | `2026-09-05` | Sorts correctly |
| No version numbers in the name | Use front matter `version:` | Prevents `_v2_final` sprawl |

## Bilingual naming

- Arabic titles are allowed inside documents and in front matter (`title_ar`).
- Arabic in file or folder names is avoided for new files because several tools mis-handle right-to-left names in listings. The old archive contains Arabic-named `.docx` and `.xlsx` files (module specifications, feature guide, study guide, digital transformation guide); they are renamed on migration with the Arabic title preserved in front matter.
- Regulatory terms keep their Arabic-market form in titles: ZATCA, Fatoorah, Nitaqat, GOSI, Mada, Qiwa, Mudad, Absher, PDPL, NCA-ECC.

## Prefix reservations

| Prefix | Reserved for |
|---|---|
| `00_` | Index, overview, or getting-started documents |
| `01_` to `89_` | Ordinary documents in reading order |
| `90_` to `98_` | Appendices, glossaries, references |
| `99_` | Archive or superseded material |

## Checklist for a new file

1. Correct folder per taxonomy and migration map.
2. Name follows `NN_snake_case.md`.
3. Front matter present (see `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`).
4. No secrets; environment variables by name only.
5. Under 480 lines; split if longer.

## Open items

- `[to confirm]` Whether `b`, `f`, `g`, and `h` are retained long term or folded into `d` after Phase 1.
- `[to confirm]` Language suffix convention (`.ar.md`) versus parallel folders for Arabic content.
