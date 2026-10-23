# SalisAuto Client-Portal Document Batch (2026-02-09 Intake) - Brief

## Executive Summary

On 2026-02-09, a single automated export or backup operation delivered roughly 327 PDF files into the SalisAuto document pipeline within a three-minute window (20:46-20:49 UTC). The batch mixes client-portal customer records, fleet vehicle inspection reports, HR employment contracts across several trades, multi-brand vehicle diagnostic printouts, multilingual wiring diagrams, and fragments of an unrelated feasibility study. Because the files share a machine-generated timestamp naming pattern rather than the platform's usual content schema, the watcher routed them into a standalone catch-all bucket instead of merging them into existing SalisAuto documentation. This brief summarizes what the batch contains and recommends how to fold it back into the canonical knowledge base.

## Key Points

- **Single-source dump.** All ~327 files share the filename prefix `documents_20260209_HHMMSS_salisauto_<surface>_<docclass>_...`, indicating one upstream export (most likely a client-portal admin backup or a restore round-trip) rather than ongoing day-to-day content creation.
- **Six identifiable content classes.** Customer records, vehicle inspection reports, employment contracts (electrician, plumber, helper, nurse, physiotherapist, speech therapist, and Qiwa-related operations contracts), vehicle diagnostic reports (Mercedes-Benz, Honda, Hyundai, Lexus), multilingual wiring diagrams (Danish, English, Norwegian, Swedish), and scattered feasibility-study sections that appear unrelated to the rest of the batch.
- **The naming convention is decodable.** Pattern: `documents_<YYYYMMDD>_<HHMMSS>_salisauto_<surface>_<docclass>_<topic-or-id>_v001_<version-date>.pdf`, where `surface` is one of `clientportal`, `fleetco`, or `general`, and `docclass` is one of `document`, `contract`, `dataset`, `diagram`, or `code`.
- **No natural home in the existing schema.** The timestamp-based names did not match any of the platform's roughly 21 established documentation themes, so the watcher created a new catch-all theme rather than force-fitting the content into an unrelated bucket.
- **High duplication risk.** Because each of the 327 files was queued as its own downstream task, a large number of near-identical entries were generated for what is really a single intake event, inflating the writing backlog.
- **Clear merge targets already exist.** Each content class maps cleanly onto an existing canonical topic, so most of this batch does not need a permanent home of its own.

## Recommended Merge Targets

| Content class | Where it belongs |
|---|---|
| Customer records | Core roles / governance documentation |
| Vehicle inspection reports | Core service operations |
| Employment contracts | HR management |
| Vehicle diagnostic reports | Modules catalogue |
| Wiring diagrams | Platform architecture |
| Feasibility-study fragments | Project history / governance (or archive) |

## Implications

Left as-is, this batch inflates the writing queue with hundreds of near-duplicate, low-context tasks and creates a parallel catch-all area that most readers will never think to check. The practical fix is a one-time triage pass: reclassify the batch by document class, merge each class's genuinely useful content into the relevant canonical brief listed above, and archive or discard the remainder, particularly the unrelated feasibility-study fragments and anything that looks like a personal record rather than platform documentation. Doing this now, while the batch is still identifiable as a single intake event, is considerably cheaper than untangling it later once the files have already been split across dozens of separately edited documents. It is also worth tightening the watcher's classification rules so that a future irregular export routes directly into the matching canonical topic instead of spawning a new one-off theme.

## Audiences

1. **Knowledge base owners** deciding whether to merge, archive, or discard this batch.
2. **Implementation and customer-success teams** who may need to locate a specific historical customer or vehicle record from this intake window.
3. **Pipeline and automation maintainers** tuning the watcher's classification rules so future irregular batches route more gracefully.

## Sources

- `_ORGANIZED\overview\35_documents_20260209_204601_salisauto_clientportal_d.md` (batch provenance and content-class analysis)
