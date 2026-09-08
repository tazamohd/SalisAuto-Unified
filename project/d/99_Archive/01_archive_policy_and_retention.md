# Archive Policy and Retention

| | |
|---|---|
| **Audience** | Documentation owners, operations, compliance, finance |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_legacy_document_map.md`, `../14_Knowledge_Base_and_Documentation/02_documentation_standards.md`, `../../c/Archive Setup/` |

## Summary

Documents accumulate faster than anyone retires them, and an unmanaged estate becomes actively harmful: readers find a superseded procedure and follow it. This policy sets out when material is archived, what must be kept regardless, and how archived material stays findable.

## Principles

1. **Superseded is worse than missing.** A stale procedure that reads as current causes more harm than an absent one, because nobody doubts it.
2. **Archive, do not delete.** Retention obligations and institutional memory both argue against deletion. Removal from the working set is the goal, not destruction.
3. **One current version.** If two documents describe the same thing, one of them is wrong and both should be treated as unreliable until resolved.
4. **Retention is decided by category**, not by whoever last touched the file.
5. **Findable after archiving.** An archive nobody can search is a deletion with extra storage cost.

## When to archive

| Trigger | Action |
|---|---|
| A document is replaced by a newer one | Archive the old on the day the new one is published, not later |
| A project closes | Archive its working material; keep the closure report and lessons in the live set |
| A plan's period ends | Archive the plan; carry forward what is still true |
| A product capability is retired | Archive its documentation with a note of what replaced it |
| Annual review finds a document unread and unowned | Propose for archiving; the owner has one cycle to object |

## Retention by category

| Category | Retain | Why |
|---|---|---|
| Financial records and invoices | 5 years minimum | Tax record obligations |
| Contracts and agreements | Term plus the limitation period | Legal exposure survives the contract |
| Corporate and governance records | Permanently | Company history and statutory requirement |
| Employment records | Per labour law requirement | Statutory |
| Personal data | Only as long as the stated purpose requires | Data protection law requires deletion, not retention |
| Security and audit logs | Per the security programme's defined period | Investigation and audit |
| Product documentation | Current plus prior major version | Support for tenants who have not upgraded |
| Project material | Duration plus 2 years | Institutional memory |
| Marketing material | Until superseded | Brand consistency |

Personal data is the category that runs the other way: keeping it too long is the violation, not deleting it. When a document contains personal data, the retention limit on the data governs the document.

## What is never archived away

- The audit trail, which is immutable by design.
- Invoices within their five-year window.
- Anything under legal hold, which suspends all normal retention rules until released.
- Records of decisions that still bind the company.

## Archive structure

Archived material keeps the shape it had, with a dated top level, so that a reader can reconstruct what the estate looked like at a point in time rather than facing an undifferentiated pile. Each archived set carries a short note: what it was, when it was archived, why, and what replaced it.

## Finding archived material

Every archive set is indexed with the same fields: title, original location, archived date, reason, and successor document. The index is the entry point; browsing the archive directly is a last resort. When a live document supersedes an archived one, the live document should say so, so the reader who arrives at the old one by search knows immediately.

## Roles

| Role | Responsibility |
|---|---|
| Document owner | Proposes archiving, identifies the successor |
| Documentation owner | Runs the annual review, maintains the index |
| Compliance | Confirms retention categories and legal holds |
| Finance | Confirms financial record retention |

## Annual review

Once a year, the whole estate is reviewed: what is unowned, what is unread, what contradicts something else, and what has passed its retention period and should be disposed of properly. The review produces a list of proposed archivals and a list of contradictions to resolve, and the second list is usually the more valuable of the two.

## Open items

- Confirm the retention period defined by the security programme for audit and access logs `[to confirm]`.
- Confirm who currently owns the annual review `[to confirm]`.
- Confirm the process for placing and releasing a legal hold `[to confirm]`.
