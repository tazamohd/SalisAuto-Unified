# Archive Setup Plan

| | |
|---|---|
| **Audience** | Documentation lead, IT/office admin, anyone creating shared folders or repositories for docs |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_folder_taxonomy_and_naming.md`, `../File Analysis/02_inventory_findings.md`, `../File Organization/02_migration_map_old_to_new.md` |

## Summary

SALIS AUTO documentation currently lives in at least five places: the older `_ORGANIZED` archive (recorded in `PROJECT/full_tree.txt`), the `_WRITING` library of briefs, deep dives and 100 project plans, the `DOCWRITR` engineering and user docs generated from the codebase, the `PROJECT/2` set of product and business documents, and the new lettered PROJECT folders. This plan defines a single archive with clear tiers, owners, and retention so that Phase 2 can build the knowledge base on a stable foundation.

## Objectives

1. One authoritative location per document; every other copy is a link or a dated archive copy.
2. Every folder has a named owner and a review date.
3. Raw sources are preserved unchanged; the KB is built from them, not by editing them in place.
4. Nothing containing credentials, connection strings, or personal data is copied into shared or public tiers.
5. The archive is navigable without a search tool: a reader can find the right folder from the taxonomy alone.

## Source locations

| Source | Path (Git-Bash) | Content | Handling |
|---|---|---|---|
| Old archive inventory | `PROJECT/full_tree.txt` | Listing of `_ORGANIZED` (17 sections, 52 directories, 1,766 file entries) | Read-only reference; files migrate per the migration map |
| Writing library | `/c/docs/_WRITING/` | 1,250 files (1,216 Markdown): briefs, full topics, wave 1 and wave 2 deep dives, `_PROJECT_PLANS` | Tier 2 source; never edited in place |
| Engineering docs | `/c/DOCWRITR/` | 55 Markdown files: deployment, database, frontend, endpoints, manual, training, knowledge base, marketing | Tier 2 source; canonical for product behaviour |
| Project docs | `PROJECT/2/` | 19 Markdown documents plus 7 PDFs, 2 videos, spreadsheets, images | Tier 2 source; Markdown is canonical, PDFs are renders |
| New structure | `PROJECT/a` to `PROJECT/h`, `Stages/`, bundles, KB folders | Curated, synthesised documents | Tier 1 working archive |

## Archive tiers

| Tier | Name | Purpose | Who writes | Retention |
|---|---|---|---|---|
| 0 | Raw capture | Original exports, transcripts, chat logs, screenshots as captured | Nobody after capture | Keep 24 months, then review |
| 1 | Working archive | Curated Markdown under the PROJECT taxonomy | Assigned writers | Indefinite; versioned |
| 2 | Source library | `_WRITING`, `DOCWRITR`, `PROJECT/2` | Their original authors only | Indefinite; read-only for KB work |
| 3 | Published | Help centre, learning centre, exported bundles in `PROJECT/zip` | Publishing pipeline only | Superseded versions kept 5 years |

The 5-year figure mirrors the product's 5-year invoice archival commitment; whether documentation needs the same period is an open item.

## Ownership by area

| Area | Owner role | Backup |
|---|---|---|
| Programme and taxonomy | Documentation lead | Head of Customer Success |
| Product and module reference | Product manager per navigation group | Documentation lead |
| Engineering docs (`DOCWRITR`) | Engineering lead | Senior backend engineer |
| Help centre articles | Senior support agent | Customer success manager |
| Learning centre content | Instructional designer | Support lead |
| Compliance content (ZATCA, PDPL, NCA-ECC) | Compliance officer | Finance manager |

Plan 25 (Knowledge Management and SOP Library) sets the rule that owners are named and orphan documents are deleted; ownership is recorded in each folder README and in the metadata front matter defined in Phase 2.

## Setup checklist

1. Confirm the OneDrive PROJECT folder is the working archive and that it syncs for every writer. `[to confirm]` whether a Git repository mirrors it (recommended in Phase 3).
2. Create no new top-level folders; use the taxonomy in `02_folder_taxonomy_and_naming.md`.
3. Mark `_WRITING`, `DOCWRITR`, and `PROJECT/2` as read-only for KB writers (file-system permission or convention).
4. Run the inventory in `../File Analysis/01_file_inventory_method.md` and file the results.
5. Scan Tier 0 and Tier 2 sources for secrets before anything is copied to Tier 1. Reference environment variables by name only (for example `DATABASE_URL`, `ZATCA_CSID`).
6. Record every folder owner in the folder README.
7. Agree the retention periods above with the compliance officer.
8. Schedule the Phase 1 close review.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| OneDrive sync conflicts between writers | Duplicate "conflict" files | One writer per folder; no shared editing of the same file |
| Secrets in old exports (`17_Installers_Logs`, chat transcripts, seeded demo passwords in briefs) | Leak into published tiers | Secret scan before migration; logs stay in Tier 0 |
| Arabic file names with spaces and `&` | Scripts fail or skip files | Always quote paths; taxonomy allows spaces in folder names but not in new file names |
| Large media (134 mp4 files listed in the old archive, two videos in `PROJECT/2`) | Sync slowness | Media stays in Tier 0 or an asset store; KB links to it |
| Three or more "complete documentation" variants in `01_Overview` | Readers pick the wrong one | Migration map designates one canonical file and archives the rest |

## Open items

- `[to confirm]` Whether a Git repository is created for Tier 1 in Phase 3, and whether OneDrive remains the master.
- `[to confirm]` Retention period for superseded published documentation (5 years proposed).
- `[to confirm]` Owner names (roles are listed; people are not).
