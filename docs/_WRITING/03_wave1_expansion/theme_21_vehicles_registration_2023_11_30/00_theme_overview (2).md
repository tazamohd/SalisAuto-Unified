# Theme 22 - Documents Batch 2026-02-09 (Client Portal + General Archive)

_Theme overview scaffolded 2026-06-23. Consolidates ~327 PDF-batch tasks the watcher tried to assign to separate theme_22 folders._

## Why this is a distinct theme

The watcher routed approximately 327 PDFs from a single timestamped export (`documents_20260209_204601 - 204854`) to new `theme_22_*` folders. Because the planner generated a near-unique folder name per timestamp suffix, the queue contained hundreds of effectively-duplicate `new_theme` tasks. This consolidated overview replaces those duplicates with one coherent theme covering the entire batch.

The batch is distinct from themes 01-21 because:

- It is an **archive snapshot** (one export, one date) rather than an evolving knowledge surface.
- It mixes content classes (customer records, contracts, diagrams, datasets, diagnostic reports) that belong to different canonical topics if curated properly.
- The filenames are machine-generated and opaque, so the watcher's filename-based classifier could not assign them to existing themes.

## Proposed sub-topics

If you keep this theme rather than dissolving it into canonical topics, the following 12 sub-topics cover the batch:

1. `01_customer_records.md` - client-portal customer profile PDFs.
2. `02_fleet_inspection_reports.md` - SalisAuto FleetCo vehicle inspection PDFs.
3. `03_employment_contracts.md` - electrician, plumber, nurse, physiotherapist, helper contracts.
4. `04_vehicle_diagnostic_reports.md` - Benz, Honda, Hyundai, Lexus per-VIN reports.
5. `05_multilang_wiring_diagrams.md` - DK / GB / N / S electrical diagrams.
6. `06_feasibility_study_sections.md` - market, technical, financial, risk sections.
7. `07_datasets.md` - technical-data and dataset PDFs.
8. `08_general_documents_and_drafts.md` - everything else.
9. `09_postman_and_insomnia_collections.md` - API tooling exports.
10. `10_invoices_and_billing.md` - invoice / billing PDFs.
11. `11_driving_licenses_and_registrations.md` - Saudi driving licenses and vehicle registrations.
12. `12_archive_provenance.md` - how this batch arrived and who exported it.

## Recommendation

Rather than build these 12 sub-topics, merge the content into the canonical topics per the table in `_WRITING/02_full_topics/35_documents_20260209_204601_salisauto_clientportal_d.md`. The watcher pipeline can be re-pointed to canonical topics by editing the relevance gate to recognise the `documents_20260209_*` prefix and route by document class rather than by timestamp.

## Sources

- ~327 PDF files under `_ORGANIZED\pdfs\documents_20260209_*`.
- Brief 35 and Full Topic 35.

## Audiences

- Knowledge owners deciding whether to merge or keep the archive.
- Implementation partners looking up historical SalisAuto artifacts.
- Watcher operators tuning the planner's filename rules.
