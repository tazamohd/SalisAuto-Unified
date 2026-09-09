# Documentation Standards and Naming

| | |
|---|---|
| **Audience** | Documentation writers, PMO, engineering, anyone adding files to PROJECT |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_master_documentation_index.md](01_master_documentation_index.md) · `/c/docs/_WRITING/_PROJECT_PLANS/25_knowledge_management_sop_library.md` · `/c/docs/_WRITING/03_wave1_expansion/theme_15_documentation_km/` |

## Summary

These standards define how SALIS AUTO documentation is written, named, owned and retired so that the library stays findable and trustworthy as it grows. They apply the Knowledge Management and SOP Library plan (plan 25) and the documentation-as-code practices from the Theme 15 deep dives to the PROJECT folder and its Markdown libraries.

## Principles

1. Write it down once, link to it forever.
2. Every document has a named owner; orphan documents are deleted.
3. Searchability over taxonomy purity.
4. Decisions are documented as decisions, not as notes.
5. Process exists to enable; if a process slows the right answer, the process changes.
6. Documentation is code: versioned, reviewed, linted and link-checked, and updated in the same change as the feature it describes.

## Document types

| Type | Purpose | Where it lives |
|---|---|---|
| Plan | Strategic intent, tactics, KPIs | `/c/docs/_WRITING/_PROJECT_PLANS/`, summarised in `g/` |
| Spec / PRD / SRS | Product features with acceptance criteria | `2/` |
| ADR | Architecture decision: chosen option, alternatives, rationale, status | Code repository; summarised in `g/2` |
| SOP | Repeatable task with purpose, trigger, owner, inputs, numbered steps, outputs, references, review dates, change log | `d/` operations sections; `g/9` for documentation SOPs |
| Runbook | On-call action for a specific alert or scenario | Engineering docs |
| Playbook | Sales, customer success or marketing motion with sequenced steps | `g/5`, `g/6` |
| Policy | Rule, scope, owner, review cadence | Legal and compliance bundle |
| Reference | Taxonomies, glossaries, data dictionaries | `vehicle_data_templates/`, `g/2` |
| Note | Meeting or decision capture; promoted to a higher type if it survives 30 days of use | Working folders (`b/`) |

## File and folder naming

| Rule | Example |
|---|---|
| Markdown only for documentation; assets in their own folders | `01_project_charter.md` |
| Two-digit numeric prefix, lowercase, snake_case | `03_deployment_guide.md` |
| Every folder has a `README.md` index (20 to 60 lines) | `g/2-Technical Documentation_/README.md` |
| Do not rename existing folders; several contain spaces and `&`, so always quote paths in shell commands | `"g/5-Partnership and Business Development"` |
| One topic per file; 80 to 350 lines, hard maximum 480; split rather than grow | |
| Packaged bundles | `salisauto_<Bundle>_<YYYYMMDD>.zip` (see `zip/01_packaging_procedure.md`) |
| Screen exports | `<ScreenName>.dc.html` and `<ScreenName>.Mobile.dc.html` |
| Data templates | `NN_<entity>_template.md` with a fenced CSV block |

## Document template

Every non-README document uses the same skeleton so readers know where to look.

```
# <Title>

| | |
|---|---|
| **Audience** | who reads this |
| **Status** | Draft v1.0 |
| **Last updated** | YYYY-MM-DD |
| **Related** | relative links |

## Summary
Two to four sentences.

## Three to six substantive sections
Tables, numbered procedures, checklists, short examples.

## Open items
Things still to confirm; write "None" if empty.
```

Status values: Draft, In review, Approved, Superseded. Approved PMO documents in `2/` additionally carry a document ID (for example SA-REQ-PRD-001, SA-MKT-009), version, date, author and classification table.

## Writing rules

1. **Synthesise, do not paste.** Restate source facts; keep every number and name accurate; if sources disagree, use the most recent or most specific and note the discrepancy in one line.
2. **Never invent product facts.** Module counts, prices, dates and customer names come from a source or are marked `[to confirm]`.
3. **No secrets.** Never copy environment values, keys, passwords, tokens or connection strings. Refer to environment variables by name only.
4. **English body, Arabic terms where they matter.** Use the Saudi terms ZATCA, Fatoorah, Nitaqat, GOSI, Mada, STC Pay, Absher, Tamm, Elm/Yakeen, Wathq, Mudad, Qiwa, SDAIA, PDPL, NCA-ECC as written.
5. **Menu paths and routes are exact.** `Sidebar group → Item` notation and routes in backticks, so users can search for them.
6. **Bilingual target.** The April 2026 bilingual report found 98% of files English-only; front-line documents (orientation, advisor and technician tracks, quick reference cards, customer-facing collateral) are prioritised for Arabic versions.
7. **Flag gated features.** Say when a feature depends on an integration key, plan tier or pilot status rather than implying it is live.

## Ownership and lifecycle

- Every document carries an owner (in the README index or the document header once the field is adopted `[to confirm field]`).
- Owners are notified at the review date; 90 days past review triggers a soft-archive prompt; 30 days soft-archived moves the file to the archive folder (`b/99_Archive` or `99_Archive` in the target library).
- Approved documents are superseded, never edited in place; the new version links to the old.
- Change log: for SOPs and policies, keep a dated change log at the end of the file.

## Decision logs

One page per decision with a verb-first title, date, decider, one-paragraph context, options considered, decision, consequences (intended and risks) and status (proposed, decided, superseded), cross-linked from any plan or spec that depends on it.

## Search, permissions and AI use

- Required tags where the workspace supports them: type, owner, status, last-reviewed. Each team has a front-door page; in PROJECT that role is played by the folder README.
- Default open within the company; restricted for HR compensation and performance, active legal matters, security incident detail, finance credentials and banking. Anything touching customer data follows PDPL. External sharing uses expiring, watermarked links.
- LLM-assisted drafting is permitted with disclosure; a human reviews before publishing; no customer PII or code containing secrets is pasted into external LLMs; logs are retained for audit.

## Quality checklist before publishing

- [ ] Header table complete with audience, status, date and related links
- [ ] Summary present; three to six sections; open items listed
- [ ] File is 80 to 480 lines; folder README updated
- [ ] No secrets, no invented facts, discrepancies noted
- [ ] Links resolve; paths with spaces quoted in any command
- [ ] Menu paths and routes match the application
- [ ] Arabic version scheduled if the document is front-line

## Metrics

Documentation KPIs from plan 25 and Theme 15: coverage of SOPs with a named owner (target 100%), documents past review date (target under 5%), search success and "was this helpful" votes on public docs, support tickets deflected by the help centre, time-to-first-contribution for new engineers.

## Open items

- Adopt an owner field in the document header table and backfill owners for the `g/` library.
- Choose the workspace tool (Notion or Confluence per plan 25) that will mirror the PROJECT Markdown tree.
- Set up link checking and Markdown linting for the PROJECT tree.
