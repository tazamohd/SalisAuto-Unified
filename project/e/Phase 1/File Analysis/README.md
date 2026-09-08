# Phase 1 / File Analysis — Index

This folder records how the documentation estate was inventoried and what the inventory found. The method is repeatable (plain shell commands over the four source locations) so the scan can be re-run whenever a source changes. Readers: the documentation lead, whoever re-runs the scan, and reviewers deciding what to migrate, merge, or archive.

| File | What it covers |
|---|---|
| `01_file_inventory_method.md` | Scope, fields captured, the exact commands used, duplicate detection, secrets scan, and how to record results |
| `02_inventory_findings.md` | Findings from the 2026-09-05 scan: counts, sizes, formats, section breakdown of the old archive, duplicates observed, and recommendations |

## Sources scanned

- `/c/docs/_WRITING` (writing library)
- `/c/DOCWRITR` (engineering and user docs)
- `PROJECT/2` (existing project documents)
- `PROJECT/full_tree.txt` (listing of the old `_ORGANIZED` archive)
- `PROJECT/screens`, `PROJECT/visuals`, `PROJECT/app pages` (asset stores)

See also: `../Archive Setup/` (tiers and naming), `../File Organization/02_migration_map_old_to_new.md` (what happens to each section found here).
