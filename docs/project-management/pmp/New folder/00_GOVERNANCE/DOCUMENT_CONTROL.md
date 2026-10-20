# Document Control Policy

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `00_GOVERNANCE/DOCUMENT_CONTROL.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Purpose

Keeps this entire project-management library consistent, current, and auditable.

## Folder Structure

This library follows the numbered top-level structure (`00_GOVERNANCE` … `99_ARCHIVE`) rooted at `project-management/`. Do not rename top-level folders; add new documents inside the folder that matches their purpose.

## Naming Conventions

`UPPER_SNAKE_CASE.md` for standing documents; sprint/release-specific folders use `SPRINT_NNN/`, dated subfolders under `11_MEETINGS/` and `10_STATUS_REPORTING/PROGRESS_HISTORY/`.

## Versioning

Each document carries a `Version` field in its header table (starts at `0.1` for drafts, `1.0` at first approval). Increment the minor version on any substantive edit; increment the major version on a full rewrite or re-approval.

## Status Values

`Draft` → `In Review` → `Active` → `Superseded`. Superseded documents move to `99_ARCHIVE/SUPERSEDED/` rather than being deleted.

## Ownership

Every document has exactly one accountable Owner in its header, even if multiple people contribute.

