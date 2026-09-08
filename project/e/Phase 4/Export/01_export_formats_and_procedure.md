# Export Formats and Procedure

| | |
|---|---|
| **Audience** | Knowledge base owners, customer success, sales engineers preparing customer material |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_bundle_packaging.md`, `../Admin & Maintenance/`, `../../../zip/01_packaging_procedure.md` |

## Summary

Content leaves the knowledge base for four reasons: a customer wants an offline copy, a partner needs a set to work from, a document must be printed, or an archive snapshot is being taken. Each has a format that fits, and all of them share one non-negotiable check before release.

## Formats

| Format | Use it for | Cautions |
|---|---|---|
| Markdown | The source of truth, and anything a technical reader will edit or version | Renders differently across tools; links between files break if the structure is not kept |
| Portable document format | Anything printed, signed, or sent to a customer as a fixed artefact | Not editable; goes stale invisibly, so date it prominently |
| Web bundle | An offline browsable copy for a customer or partner | Larger; check that internal links resolve without a server |
| Plain text | Import into another system | Loses all structure; last resort |
| Spreadsheet | Tables intended for calculation, such as import templates and checklists | Do not use for narrative content |

The source stays Markdown. Every other format is generated from it rather than maintained separately, because two maintained copies means one wrong copy.

## The one non-negotiable check

**No secrets leave the system.** Before any export, scan for credentials, keys, tokens, connection strings, passwords, and personal data. Environment variables must appear by name only. This applies even to internal exports, because an internal bundle becomes an external one the moment someone forwards it.

Also scan for customer names and identifying details. Nothing identifying a customer leaves without written permission for that specific use.

## Procedure

1. **Define the scope.** Which documents, for whom, and for what use. Exporting everything is almost never the right answer and produces a bundle nobody reads.
2. **Check currency.** Every document in scope is within its review cycle. An export freezes content, so exporting a stale document propagates it.
3. **Run the secrets and personal data scan.** Every file, not a sample.
4. **Resolve links.** Internal links must either resolve inside the bundle or be removed. A broken link in a customer-facing bundle undermines the whole set.
5. **Generate the target format** from the Markdown source.
6. **Add a cover and index.** What this bundle is, who it is for, when it was produced, and what it contains.
7. **Date it prominently.** An undated export will be quoted back to us in two years.
8. **Review.** Someone other than the producer opens the bundle and reads it as the recipient would.
9. **Record the release.** What was sent, to whom, when, and which version.

## What to include with any external export

| Item | Why |
|---|---|
| Cover page with date and version | Prevents a stale bundle being treated as current |
| Index of contents | Readers navigate by index, not by folder listing |
| Statement of currency | "Accurate as at" with the date |
| Contact route | Where to ask a question about the content |
| Usage statement | Whether the recipient may redistribute it |

## Recurring exports

Where an export repeats, such as a quarterly customer documentation pack, automate the generation but never the release. The scan and the human review stay manual, because an automated pipeline that has never leaked will eventually leak the one time nobody looked.

## Archive snapshots

An archive export is different: it captures the estate at a point in time, keeps its structure, and is not tidied. Its purpose is fidelity rather than readability. Date it, note why it was taken, and store it per the retention policy.

## Open items

- Confirm the tooling used to generate portable document format and web bundles from Markdown `[to confirm]`.
- Confirm whether a scripted secrets scan exists or whether the check is manual `[to confirm]`.
