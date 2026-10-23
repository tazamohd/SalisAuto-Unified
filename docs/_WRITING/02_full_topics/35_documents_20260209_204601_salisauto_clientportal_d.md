# SalisAuto Client-Portal Document Batch (2026-02-09 Intake) - Full Topic

## Executive Summary

On 2026-02-09, a single automated export or backup operation delivered roughly 327 PDF files into the SalisAuto document pipeline within a three-minute window (20:46:01-20:48:54 UTC). The files share a machine-generated timestamp naming pattern rather than the platform's usual content schema, so the DocWatcher pipeline could not match them to any of its ~21 established documentation themes and instead spun up a standalone catch-all bucket to hold them. The batch is a grab-bag: client-portal customer records, fleet vehicle inspection reports, HR employment contracts spanning several trades, multi-brand vehicle diagnostic printouts, multilingual wiring diagrams, fragments of an apparently unrelated feasibility study, and assorted operational datasets. This topic documents what the batch contains, why it ended up isolated from the rest of the knowledge base, the risk of leaving it that way, and a concrete plan for folding it back into SalisAuto's canonical documentation.

## Table of Contents

1. Batch Origin and Provenance
2. Filename Convention Decoder
3. Content Classes Catalogued
4. Recommended Canonical-Topic Merges
5. Why a New Catch-All Theme Was Created
6. Risks of Leaving the Batch As-Is
7. Proposed Remediation and Triage Plan
8. Governance Recommendations for Future Irregular Imports
9. Practical Use Cases
10. Related Topics

## 1. Batch Origin and Provenance

All 327 files in this batch share the filename prefix `documents_20260209_HHMMSS_salisauto_*`, with timestamps clustered inside a three-minute window. That clustering is the strongest signal available about the batch's origin: it was not produced by day-to-day authoring activity (which would spread file creation times out over hours, days, or weeks) but by a single bulk operation -- most plausibly a client-portal administrative export, a database-to-file dump, or a backup/restore round-trip that happened to land its output directly inside the watched `C:\docs` tree.

Each file additionally carries a `v001_<YYYYMMDD>` version suffix with a date distinct from the intake timestamp, which is consistent with an export tool stamping its own "source record last modified" date onto each generated file rather than the date of the export itself. In other words, the batch is best read as a snapshot of records that existed elsewhere as of an earlier date, captured and dropped into the pipeline on 2026-02-09.

## 2. Filename Convention Decoder

The filenames follow a decodable pattern:

```
documents_<YYYYMMDD>_<HHMMSS>_salisauto_<surface>_<docclass>_<topic-or-id>_v001_<YYYYMMDD>.pdf
```

- **`YYYYMMDD_HHMMSS`** -- the intake timestamp (all 327 files fall within the same three-minute span on 2026-02-09).
- **`surface`** -- the originating system surface: `clientportal`, `fleetco`, or `general`.
- **`docclass`** -- the record type: `document`, `contract`, `dataset`, `diagram`, or `code`.
- **`topic-or-id`** -- a human-readable subject label or an internal record identifier, e.g. a customer name or a vehicle model.
- **`v001_<YYYYMMDD>`** -- a version marker plus what appears to be the source record's own last-modified date.

Recognizing this pattern is useful beyond this one batch: any future export that reuses the same upstream tooling will likely produce filenames in the same shape, so the decoder above can be reused to auto-classify it without manual review.

## 3. Content Classes Catalogued

Grouping the 327 files by their `docclass` and subject fields yields six practical content classes:

- **Customer records** (`clientportal` / `document`): individual customer profile documents, including entries such as a nine-customer batch export, and named single-customer records (for example customer files referencing individuals such as Chaima Mouelhi, a customer referenced by the shorthand "qout", Rami Ben Mbarek, and a customer-service record for Hamza Ala). These are the closest thing in the batch to primary CRM data.
- **Vehicle inspection reports** (`fleetco` / `document`): fleet inspection records, including a named inspection report and a vehicle-classification reference document.
- **Employment contracts** (`general` / `contract`): a set of HR contracts spanning several trades and roles -- electrician, plumber, general helper, nurse, physiotherapist, speech therapist, and male-nurse contracts, plus Qiwa-related operations contracts (Qiwa being the Saudi labor-platform context these contracts appear to reference).
- **Vehicle diagnostic reports** (`general` / `dataset` or `document`): make-specific diagnostic printouts for several brands, including Mercedes-Benz (WDC/WDD chassis-code prefixed files), Honda (Civic, Jazz, Accord), Hyundai (i10, Elantra), and a Lexus maintenance-calendar document.
- **Wiring diagrams** (`general` / `diagram`): multilingual electrical wiring diagrams labeled for Danish (DK), English (GB), Norwegian (N), and Swedish (S) markets, covering several vehicle marques.
- **Feasibility study fragments and datasets**: a set of files that read as sections of an unrelated feasibility study (market overview, target-market analysis, competitive landscape, technical feasibility, financial feasibility, risk analysis, and conclusion/recommendation sections), plus miscellaneous datasets such as a "data news" export, a technical-data export, an executive-summary-of-data-science file, a licensing datasheet, and a data-flow reference attributed to a "Yasmeena" data-flow document.

The feasibility-study fragments and some of the datasets stand out as the weakest fit for this batch: their subject matter does not obviously connect to client-portal customer records, fleet inspections, or the other automotive content classes, and they may in fact belong to a different project entirely rather than to SalisAuto's own documentation.

## 4. Recommended Canonical-Topic Merges

Rather than maintaining this batch as a permanent parallel hierarchy, each content class maps reasonably cleanly onto an existing (or planned) canonical SalisAuto topic:

| Content class | Recommended canonical topic | Rationale |
|---|---|---|
| Customer records | Core roles / customer-portal documentation, plus governance topic | Primary CRM-adjacent data; belongs with other customer-facing process documentation |
| Vehicle inspection reports | Core service operations | Inspections are part of the service-operations workflow the GMS module supports |
| Employment contracts | HR management | Pure HR content; unrelated to the product itself but relevant to internal operations documentation |
| Vehicle diagnostic reports | Modules catalogue (or mobile apps, if diagnostics feed a customer-facing app) | Ties to diagnostic/service-history features described elsewhere in the modules catalogue |
| Wiring diagrams | Platform architecture (as a reference appendix) or a dedicated technical-reference topic | Highly technical, low-narrative content better suited to a reference appendix than prose documentation |
| Feasibility study fragments | Project history / governance, pending confirmation of relevance -- otherwise archive | Content does not clearly connect to the rest of the batch or to SalisAuto's known scope documents |
| Miscellaneous datasets | Reporting and BI, or data-model documentation | Dataset exports are natural inputs to reporting/analytics documentation |

## 5. Why a New Catch-All Theme Was Created

The DocWatcher planner classifies incoming files against a fixed list of roughly 21 established themes (spanning areas such as Saudi regulatory compliance, vertical plays, DevOps and engineering, AI/ML operations and governance, customer lifecycle, brand and marketing assets, partner and channel programs, multi-country operations, disaster-recovery/business-continuity tabletop exercises, audit and compliance playbooks, and founder/executive material). None of those themes match a timestamp-prefixed, multi-surface export dump, so the planner fell back to creating a fresh catch-all theme rather than force-fitting 327 unrelated-looking filenames into an existing bucket. Because most of the batch shares the same timestamp prefix, the individual per-file tasks that were queued as a result collapse down to a small number of genuinely distinct topics once duplicates and near-duplicates are accounted for -- which is exactly what happened during the writing-queue cleanup that produced the current 1,655-task queue from an original 8,698-task version.

This is defensible short-term behavior for the watcher (better to isolate unrecognized content than silently misfile it) but it is not a good long-term resting place for genuinely useful customer, fleet, and HR content.

## 6. Risks of Leaving the Batch As-Is

- **Discoverability.** A catch-all theme with a timestamp-based name is not something a stakeholder would think to search for when looking for a specific customer record or vehicle inspection.
- **Queue inflation.** Treating each of the 327 files as its own downstream writing task generates a large number of near-duplicate, low-context entries, most of which collapse to the same handful of real topics once merged -- wasted effort if executed literally.
- **Mixed-provenance risk.** Because the batch bundles clearly SalisAuto-relevant content (customer records, inspections, contracts, diagnostics) together with material that does not obviously belong (the feasibility-study fragments), leaving it unsorted increases the chance that unrelated content gets cited as if it were SalisAuto material in some future document.
- **Stale references.** As the underlying `_ORGANIZED` corpus continues to be reorganized by later watcher runs, files that are only reachable through this batch's original timestamped paths risk becoming orphaned if their paths change and nothing links back to them from the canonical topics above.

## 7. Proposed Remediation and Triage Plan

1. **Confirm scope.** Have a knowledge owner spot-check the feasibility-study fragments and unusual datasets to confirm whether they belong to SalisAuto at all, or were swept in from an unrelated project.
2. **Split by content class.** Use the six classes identified in Section 3 as the initial sort, rather than trying to process all 327 files individually.
3. **Merge, don't duplicate.** For each class, extract the genuinely new information and fold it into the corresponding canonical brief and full topic listed in Section 4, rather than creating new standalone pages per file.
4. **Archive the rest.** Anything that does not clearly belong (confirmed-irrelevant feasibility-study content, personal or unrelated records) should move to an archive folder rather than remaining in the active writing queue.
5. **Collapse the queue entries.** Once merged, mark the corresponding per-file writing-queue tasks as handled (or remove them) so the backlog reflects real remaining work rather than hundreds of already-resolved duplicates.
6. **Close the loop with the pipeline maintainers.** Feed the filename-decoder pattern from Section 2 back into the watcher's classification rules so a future export in the same shape routes directly to the right canonical topics instead of spawning another catch-all theme.

## 8. Governance Recommendations for Future Irregular Imports

- Treat any large, timestamp-clustered import as a single event to triage, not as hundreds of independent documents.
- Maintain a short "known export patterns" reference (starting with the decoder in Section 2) so recurring bulk-export shapes are recognized automatically.
- Require a lightweight relevance check before an import's contents are queued for writing tasks, since not every file that lands in `C:\docs` is necessarily SalisAuto material.
- Prefer merging bulk imports into existing canonical topics over creating new one-off themes, reserving new themes for content that genuinely does not fit anywhere else.

## 9. Practical Use Cases

1. **Document-archive lookup.** When a stakeholder asks whether a 2026-02-09 customer record, vehicle inspection, or employment contract exists, this topic is the entry point for locating it (via the recommended canonical-topic merges) rather than searching a large undifferentiated batch.
2. **Curation triage.** Knowledge owners use this topic as the working plan for deciding what to merge, what to archive, and what needs further confirmation before it is treated as SalisAuto content.
3. **Provenance and pipeline audit.** Auditors or pipeline maintainers use the filename decoder and timestamp analysis here to reconstruct what happened during the 2026-02-09 export and to recognize similar bulk imports in the future.

## Related Topics

- Core service operations (vehicle inspection content)
- HR management (employment contracts)
- Modules catalogue (vehicle diagnostics)
- Platform architecture (wiring diagrams as technical reference)
- Reporting and BI (miscellaneous datasets)
- DocWatcher pipeline design and writing-queue governance generally

## Sources

- `_ORGANIZED\overview\35_documents_20260209_204601_salisauto_clientportal_d.md` (batch provenance and content-class analysis, the primary source for this topic)
