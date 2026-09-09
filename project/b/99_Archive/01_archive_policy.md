# Archive Policy

| | |
|---|---|
| **Audience** | Documentation owner, operations, anyone retiring or looking for an old document |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_archived_document_inventory.md](./02_archived_document_inventory.md), `../13_Project Closure & Lessons Learned/03_retrospective_actions.md`, `../09_Security & Compliance/02_saudi_compliance_matrix.md` |

## Summary

This policy says when a SALIS AUTO document is archived, how it is named and stored, who may delete, and how retention rules from Saudi regulation override convenience. It applies the knowledge-management plan's lifecycle rules to the documentation set and to the older `_ORGANIZED` archive inventoried in the companion document. The guiding principle from the April 2026 folder review stands: nothing is deleted until a diff proves it is redundant.

## Principles

1. Write it down once, link to it forever. Archiving moves a document; it does not break links to it.
2. Owners are named; orphan documents are archived, not silently dropped.
3. Searchability over taxonomy purity. A flat, well-tagged archive beats a deep one.
4. Retention law wins. Financial and ZATCA records follow the 10-year rule regardless of document status.
5. Delete only with evidence. A file is a duplicate only after a full diff says so.

## Document lifecycle

| State | Meaning | Trigger |
|---|---|---|
| Active | Current, owned, within review date | Creation or review |
| Review due | Past its review date | Review date reached; owner notified |
| Soft-archived | Flagged for archive, still in place | 90 days past review with no action |
| Archived | Moved to `99_Archive`, read-only | 30 days after soft-archive, or superseded by a newer version |
| Retained | Archived but under a legal retention rule | Any financial, invoice, HR, or audit record |
| Disposed | Deleted with a record | Retention period expired and disposal approved |

## Archive triggers

- A newer version supersedes the document (keep the old one, label it superseded, link forward).
- The owning project or plan is closed.
- The document has passed review by 90 days with no owner action.
- A folder-health review identifies build artefacts, exports, or working files that are regenerable.

## Naming and placement

| Rule | Example |
|---|---|
| Keep the original filename; prefix the archive date | `2026-04-08_SalisAuto_Folder_Restructure_Plan.html` |
| Keep the original folder path as a subfolder name where it aids search | `99_Archive/from_01_Overview/` (create only when volume warrants; this documentation set does not add sub-folders) |
| Record superseding document in the inventory | Inventory row links old to new |
| Markdown archives carry a one-line header: "Archived YYYY-MM-DD, superseded by <link>" | Top of file |

## Retention schedule

| Record class | Retention | Source |
|---|---|---|
| Invoices, signed ZATCA XML, VAT and Zakat workings | 10 years | ZATCA and Saudi VAT law |
| Invoice archive product commitment | 5 years minimum | Product fact sheet |
| HR and payroll records | Per Saudi labour law and GOSI requirements `[to confirm]` | HR plan |
| Audit logs (system) | 1 year system events; 2 years login history | Security plan |
| Customer personal data after inactivity | 5 years, then erase under PDPL | Security and compliance plans |
| Contracts | Term plus 10 years `[to confirm]` | Legal |
| Plans, specs, ADRs, runbooks | Indefinite; archived when superseded | Knowledge-management plan |
| Build artefacts and exports | Regenerable; may be disposed after a diff record | Folder-health review |
| Media (video, audio, images) | Indefinite for brand assets; working files 1 year | Content production plan |

## Deletion procedure

1. Identify candidate files (duplicates, artefacts, oversized exports).
2. Run a full diff or checksum comparison; record the result.
3. Confirm no retention class applies.
4. Confirm the file is not referenced from any active document (search).
5. Obtain approval from the documentation owner; for financial or HR material, also from Finance or HR.
6. Delete and record the disposal (path, size, reason, approver, date) in the inventory.

The April 2026 review is the reference case: six 379 MB draft exports looked identical but differed on full diff, and "New folder" directories held real files. None were deleted.

## Access and permissions

- Archive is read-only for everyone except the documentation owner.
- Restricted classes (HR compensation, legal matters, security incident detail, banking) keep their restrictions in the archive.
- Anything containing customer personal data follows PDPL access rules.
- Secrets never enter the archive; any file found to contain credentials is redacted before archiving and the credential is rotated.

## Findability

- Required tags on every archived item: type, owner, status, archived date, superseded-by.
- The inventory document in this folder is the index; update it in the same change that archives a file.
- Workspace-wide search must include the archive by default.

## Open items

- Confirm the HR record retention period under Saudi labour law and GOSI.
- Confirm the contract retention period with Legal.
- Confirm who holds the documentation-owner role for this documentation set.
