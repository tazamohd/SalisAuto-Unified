# File Inventory Method

| | |
|---|---|
| **Audience** | Documentation lead, the person re-running the scan, reviewers of the findings |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_inventory_findings.md`, `../Archive Setup/01_archive_setup_plan.md`, `../File Organization/02_migration_map_old_to_new.md` |

## Summary

The inventory answers four questions for every source location: how many files, how large, in what formats, and which are duplicates or near-duplicates. The method uses only `find`, `wc`, `du`, `sed`, `sort`, and `uniq` in Git Bash so that anyone can re-run it without installing tools. Results are recorded in `02_inventory_findings.md` with the scan date; the findings drive the migration map.

## Scope

| Source | Type | Why it is in scope |
|---|---|---|
| `/c/docs/_WRITING/` | Live directory | Largest body of synthesised writing (briefs, deep dives, project plans) |
| `/c/DOCWRITR/` | Live directory | Engineering-grounded docs: deployment, database, API catalog, user manual, training, KB seed |
| `PROJECT/2/` | Live directory | Existing product and business documents, several in both Markdown and PDF |
| `PROJECT/full_tree.txt` | Text listing | The only record of the older `_ORGANIZED` archive; the files themselves are not all present locally |
| `PROJECT/screens`, `PROJECT/visuals`, `PROJECT/app pages` | Live directories | Asset stores the KB will link to |

Out of scope: application source code, `node_modules`, OneDrive conflict copies, and personal folders.

## Fields captured

| Field | How obtained | Used for |
|---|---|---|
| File count per source and per sub-folder | `find <dir> -type f \| wc -l` | Sizing the migration effort |
| Total size | `du -sh <dir>` | Deciding what stays in an asset store |
| Format distribution | Extension extraction with `sed` and `uniq -c` | Conversion planning (Office and PDF to Markdown) |
| Section breakdown of `_ORGANIZED` | `awk` over indentation in `full_tree.txt` | Migration map |
| Duplicate basenames | `sort \| uniq -d` on basenames | Merge candidates |
| Suffix-style duplicates | `grep -ciE "(copy\|\(1\)\|_1\.\|_v2\|final\|old)"` | Near-duplicate candidates |
| Line counts of Markdown | `wc -l *.md` | Splitting oversized documents |
| Secrets indicators | `grep -rniE "password\|secret\|api[_-]?key\|token\|postgres://"` | Exclusion from shared tiers |

## Commands used

All paths are Git-Bash paths; quote anything with spaces or `&`.

```bash
# Counts and sizes
find /c/docs/_WRITING -type f | wc -l
find /c/docs/_WRITING -type f -name "*.md" | wc -l
du -sh /c/docs/_WRITING
for d in /c/docs/_WRITING/*/; do echo "$d: $(find "$d" -type f | wc -l)"; done
find /c/DOCWRITR -type f | wc -l
du -sh /c/DOCWRITR
cd "/c/Users/Salisco/OneDrive/Desktop/PROJECT/2" && find . -type f | wc -l && du -sh .

# Format distribution (any directory)
find <dir> -type f | sed -E 's/.*\.([A-Za-z0-9]+)$/\1/' | sort | uniq -c | sort -rn

# Old archive: sections, per-section counts, extensions
grep -E "^  [0-9]{2}_[A-Za-z_]+/$" full_tree.txt
awk '/^  [0-9][0-9]_[A-Za-z_]+\/$/{sec=$1} /^    /{cnt[sec]++} END{for(s in cnt) print cnt[s], s}' full_tree.txt
grep -oE "\.[A-Za-z0-9]+$" full_tree.txt | sort | uniq -c | sort -rn
grep -cE "/$" full_tree.txt

# Duplicates
grep -E "^ +" full_tree.txt | sed -E 's/^ +//' | grep -v "/$" | sort | uniq -d
grep -ciE "(copy|\(1\)|_1\.|_v2|final|old)" full_tree.txt

# Asset stores
ls "/c/Users/Salisco/OneDrive/Desktop/PROJECT/screens" | wc -l
ls "/c/Users/Salisco/OneDrive/Desktop/PROJECT/visuals" | wc -l
find "/c/Users/Salisco/OneDrive/Desktop/PROJECT/app pages" -type f | sed -E 's/.*\.//' | sort | uniq -c
```

## Duplicate detection

Duplicates are judged in three passes, each stricter than the last:

1. Exact basename match across the listing (cheap, catches copies placed in two sections).
2. Suffix patterns: `(1)`, `_1`, `_1_1`, `copy`, `final`, `old`, `v2`. These are near-duplicate candidates that need a human look.
3. Title-level review: files whose names differ only in wording (for example three "complete documentation" variants in `01_Overview`, or three `.odt` files whose names differ by a typo or random suffix).

For live directories, a content hash (`md5sum`) is the fourth pass; it was not run on `full_tree.txt` because the listing has no file contents.

## Secrets scan

Before any file moves from a source into Tier 1, run the secrets indicator grep above on the candidate set. Known hot spots from this scan:

- `17_Installers_Logs` in the old archive (47 `.log` files).
- Brief 13 (`13_the_24_roles.md`) lists seeded demo passwords and demo account emails; the KB must reference the environment variable names or say "demo credentials are issued by the administrator", never reproduce the values.
- `PROJECT/2/WhatsApp` and `PROJECT/2/SALIS` sub-folders contain chat-derived material; treat as Tier 0.

## Recording results

1. Copy the commands into a scratch script with the scan date in its name.
2. Paste raw counts into `02_inventory_findings.md` under "Scan record" with the date.
3. Write interpretation (what it means for migration) separately from the numbers so the numbers can be replaced on the next scan.
4. File the raw command output in Tier 0 under `99_Archive/YYYY-MM-DD_inventory/` `[to confirm]` location.

## Re-run cadence

| Trigger | Action |
|---|---|
| Any source directory changes materially | Re-run counts for that source only |
| Quarterly (aligned with the Phase 4 review cadence) | Full re-run, compare with previous findings |
| Before an export bundle is built | Re-run on the folders being bundled |

## Open items

- `[to confirm]` Where raw scan output is filed (proposed `99_Archive/YYYY-MM-DD_inventory/`).
- `[to confirm]` Whether the physical `_ORGANIZED` files still exist somewhere reachable, or only the listing survives.
