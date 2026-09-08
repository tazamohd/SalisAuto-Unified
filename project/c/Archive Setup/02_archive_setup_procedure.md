# Archive Setup Procedure

| | |
|---|---|
| **Audience** | Operations and documentation owners performing the migration of legacy material into the archive |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_archive_structure_and_naming.md](01_archive_structure_and_naming.md) · [../File Analysis/02_content_gap_analysis.md](../File%20Analysis/02_content_gap_analysis.md) · [../Admin & Maintenance/03_maintenance_and_backup_procedures.md](../Admin%20%26%20Maintenance/03_maintenance_and_backup_procedures.md) |

## Summary
This procedure moves the legacy `_ORGANIZED` material and any other historical files into a governed archive without losing anything and without carrying secrets forward. It follows the knowledge-management plan's lifecycle rules and produces an inventory, a promotion list and a deletion log as evidence.

## Prerequisites

- [ ] Read access to the legacy tree and write access to the archive location
- [ ] The current inventory (`full_tree.txt` or a fresh listing)
- [ ] An owner named for each of the eleven live workspace sections
- [ ] Agreement on retention periods for logs and installers
- [ ] A scratch location for working copies; never work directly on the only copy

## Step 1: freeze and inventory

1. Take a full backup of the legacy tree before touching it (see the maintenance procedures for the backup pattern).
2. Generate a fresh inventory with path, size, modified date and file type. Compare against the existing tree file and note additions and removals.
3. Record the totals: the previous inventory shows about 1,730 files across 17 folders, dominated by PNG (521), Markdown (512), pptx (183), doc (168) and mp4 (134).

## Step 2: scan for secrets and personal data

1. Search every text-bearing file (md, txt, html, doc, docx, xlsx, log) for credentials, tokens, connection strings, API keys and seeded passwords.
2. Search for personal data: national ID or Iqama numbers, phone numbers, plate numbers tied to names, customer financials.
3. Anything found is logged (path, type, action), removed or redacted, and the secret is rotated by its owner. The file is archived only after cleaning.
4. Files whose entire purpose is credentials (for example a saved page of API keys) are deleted, not archived.

This step is mandatory. The knowledge-management plan restricts credential material to Finance and Security spaces and PDPL governs customer data.

## Step 3: classify each file

Use this decision table for every file or folder:

| Condition | Action |
|---|---|
| Duplicate of a file already in the live workspace or the writing library | Archive one copy; delete the rest; note in the log |
| Superseded by a newer canonical document (for example an old API reference replaced by the endpoint catalogue) | Archive under `99_Archive/<year>/<origin>/` |
| Still accurate and actively useful (for example a role guide with no newer equivalent) | Promote: copy into the matching live section with a new name and owner; archive the original |
| Screenshot or media of a current screen | Move to the media asset store with date-first naming |
| Screenshot or media of an obsolete screen | Archive |
| Installer, binary or log | Archive for the agreed retention period, then delete |
| Working notes, conversation dumps, health reports | Archive; do not promote |

## Step 4: build the archive tree

```
99_Archive/
  2024/
  2025/
  2026/
    01_Overview/
    02_Business/
    ...
    17_Installers_Logs/
  _INVENTORY/
    inventory_YYYYMMDD.csv
    promotion_list_YYYYMMDD.md
    deletion_log_YYYYMMDD.md
```

Year is the last-modified year of the file where known, otherwise the migration year. Original folder names are preserved inside the year so that old references still resolve.

## Step 5: move and verify

1. Copy, do not move, in the first pass. Verify counts and checksums per folder.
2. Set the archive location read-only for everyone except the archive owner.
3. Delete the source only after verification and after the deletion log is signed by the owner.
4. Update any live document that linked to a moved file.

## Step 6: promote the survivors

For each file on the promotion list:

1. Rename to the two-digit-prefix snake_case convention.
2. Add the standard header (audience, status, last updated, related).
3. Assign an owner and a review date.
4. File it in the correct live section.
5. Add it to that section's README index.

Candidates from the legacy `01_Overview` and `08_User_Guides` folders that typically merit review: backup and recovery procedures, monitoring and logging guide, security audit checklist, keyboard-shortcuts guide, troubleshooting guide, user-roles guide and the role-based user guides. Check each against the current manual and endpoint catalogue before promoting; where the new material is more accurate, archive the old file instead.

## Step 7: record and communicate

- Publish the inventory, promotion list and deletion log under `_INVENTORY`.
- Post a summary in the all-hands notes: what moved, what was promoted, what was deleted, where to find things now.
- Add a decision-log entry for the archive policy (retention periods, read-only rule, owner).

## Ongoing lifecycle

| Trigger | Action |
|---|---|
| Document 90 days past its review date | Owner receives a soft-archive prompt |
| Soft-archived for 30 days | Moves to `99_Archive` |
| Annual report or letter replaced | Previous version moves to `99_Archive` |
| Quarterly | Archive owner samples 20 files for naming and secret-scan compliance |

## Acceptance checklist

- [ ] Backup of the legacy tree exists and was test-restored
- [ ] Secret and PII scan completed; log signed; secrets rotated
- [ ] Every legacy file has a classification and an outcome
- [ ] Archive tree built with year and origin folders; read-only enforced
- [ ] Promotion list executed; READMEs updated
- [ ] Deletion log signed; sources removed
- [ ] Summary communicated; decision-log entry filed

## Open items
- Name the archive owner.
- Agree retention periods for `17_Installers_Logs` content.
- Decide whether the archive lives in the workspace tool, in object storage, or both.
