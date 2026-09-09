# Bundle Packaging

| | |
|---|---|
| **Audience** | Knowledge base owners, customer success, sales engineers, partner managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_export_formats_and_procedure.md`, `../../../zip/01_packaging_procedure.md`, `../../../salisauto_Full_20_Bundles_MasterPack/` |

## Summary

A bundle is a curated set of documents assembled for one audience and one purpose. This document covers how to decide what goes in, how to name it, and what must be true before it is released. Assembled bundles land in the workspace staging folder.

## What makes a bundle rather than a pile

A bundle has a stated audience, a stated purpose, and a deliberate exclusion list. If the answer to "what did you leave out and why" is "nothing", it is not a bundle.

| Property | Requirement |
|---|---|
| One audience | A bundle serving both a technical evaluator and a garage owner serves neither |
| One purpose | Evaluation, onboarding, enablement, compliance response, or archive |
| Deliberate exclusion | What was left out, and why, recorded with the bundle |
| An index | The first document a recipient opens |
| A version and a date | Both visible on the cover |

## The existing bundle families

The workspace already carries several assembled packs, and a new bundle should check whether one of these covers the need before creating another:

| Bundle | Audience | Purpose |
|---|---|---|
| Proof of concept and commercial | Prospect evaluation committee | Running a pilot and pricing it |
| Help centre tutorials | New customer staff | Day-one tutorials by role |
| Training academy | Customers and partners | Curriculum and certification |
| Legal and compliance | Compliance officers, procurement | Regulatory position |
| Integration suite | Integration partners | Technical onboarding |
| Partner enablement | Resellers and integrators | Selling and delivering |

## Naming

`salisauto_<Bundle>_<YYYYMMDD>`, where the bundle name is the purpose rather than the contents. Dates are the release date, not the date the content was written. A revision to an existing bundle takes a new date rather than overwriting, so recipients can tell which copy they hold.

## Assembly procedure

1. **State the audience and purpose in one sentence.** If this is hard, the bundle is not ready to assemble.
2. **Select documents** against that sentence. Include what serves it; exclude the rest explicitly.
3. **Check currency.** Every document within its review cycle.
4. **Run the secrets and personal data scan** across every file.
5. **Resolve internal links** so they work inside the bundle or are removed.
6. **Write the index** as the first document: what this is, who it is for, what is in it, and where to start.
7. **Add the cover** with version, date, and a statement of currency.
8. **Package** into the staging folder using the naming convention.
9. **Have someone else open it cold** and try to use it for its stated purpose.
10. **Record the release** and who received it.

## Pre-release checklist

| Check | Requirement |
|---|---|
| Audience and purpose stated | On the cover |
| No credentials, keys, tokens, or connection strings | Scanned, every file |
| No customer-identifying content without written permission | Scanned, every file |
| Every document within its review cycle | Verified |
| Internal links resolve or are removed | Verified by opening the bundle |
| Index present and accurate | First document |
| Version and date visible | On the cover |
| Reviewed by someone other than the assembler | Recorded |

## Sizes and formats

Keep a bundle small enough to be read. A recipient who receives sixty documents reads none of them. Where a bundle genuinely needs depth, structure it as a short core set plus an appendix, and say in the index which is which.

Prefer a web bundle or portable document format for external recipients, and Markdown for partners who will work from the content. Never send a bundle whose only navigation is a folder listing.

## After release

Bundles go stale. Record what was released and to whom, so that when a document in it changes materially, the recipients can be told. A compliance bundle sent to a procurement team is the case that matters most: an outdated regulatory statement in a customer's hands is worse than no statement.

## Open items

- Confirm which of the twenty planned bundles beyond the six assembled are intended `[to confirm]`.
- Confirm whether bundle releases are currently recorded anywhere `[to confirm]`.
