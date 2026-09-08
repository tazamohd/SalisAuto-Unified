# Search and Findability

| | |
|---|---|
| **Audience** | Knowledge base owners, writers, support leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_writing_best_practices.md`, `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`, `../Help Center/` |

## Summary

An article nobody finds does not exist. Findability is a writing problem before it is a search-engine problem: most failed searches fail because the article uses our vocabulary rather than the reader's.

## Write the title the reader would search

| Weak title | Better title |
|---|---|
| Invoice module overview | How to issue a ZATCA-compliant invoice |
| Working with job cards | How to create a job card |
| Inventory management | How to add stock and set a reorder point |
| Authentication | How to reset a user's password |
| Notification configuration | How to switch on customer WhatsApp updates |

The pattern is a task phrased as the reader would phrase it, starting with "how to" where it is a procedure. Nobody searches for "module overview".

## Use the reader's words, then ours

A service advisor searches for "card", not "job card"; for "bill", not "invoice"; for "fatoora", not "e-invoicing". The article should use the correct term as its primary vocabulary but must contain the colloquial ones somewhere, in a synonyms field or naturally in the first paragraph, or search will never reach it.

Arabic makes this sharper. The formal Arabic term and the term used on the workshop floor are frequently different, and the floor term is what gets typed.

## Synonyms worth carrying

| Correct term | Also searched as |
|---|---|
| Job card | Card, work order, repair order, ticket |
| Estimate | Quote, quotation, price |
| Invoice | Bill, fatoora, tax invoice |
| Clearance | ZATCA, submission, tax authority, fatoorah |
| Customer portal | Link, tracking page, customer app |
| Technician portal | Phone app, mobile |
| Reorder point | Minimum stock, alert level |
| Service template | Package, standard job |

## Structure for scanning

Readers do not read help articles; they scan them looking for the step they are stuck on. Structure accordingly:

- One task per article. An article covering three tasks is found for none of them.
- Numbered steps for procedures, never prose paragraphs describing a sequence.
- A short "before you start" list, so a reader missing a prerequisite finds out immediately rather than at step four.
- Bold the interface labels exactly as the interface shows them.
- A related-articles list at the end, which is how readers navigate when the first article was not quite right.

## Metadata that drives search

| Field | Use |
|---|---|
| Title | The primary search target |
| Summary | Shown in results; must say what the article does, not what it covers |
| Role | Filters results for the reader's job |
| Module or area | Matches the sidebar the reader came from |
| Synonyms | Catches the vocabulary the title cannot carry |
| Language | Arabic and English variants linked, not duplicated |
| Last reviewed | Signals currency to both readers and reviewers |

## Search behaviour to design for

| Behaviour | Design response |
|---|---|
| Readers search from where they are stuck | Contextual help linking from the module to its articles |
| Readers use two or three words | Titles must work as fragments, not only as full phrases |
| Readers misspell, in both languages | Tolerant matching, and synonyms covering common misspellings |
| Readers give up after one bad result | The first result matters far more than the tenth |
| Support agents search the same base | An agent-facing view with the internal notes readers do not need |

## Measuring findability

| Signal | What it means |
|---|---|
| Searches with no result clicked | The top results were wrong. The most valuable list to read weekly |
| Searches with no results at all | A content gap, or a vocabulary gap |
| Articles never opened | Either unnecessary or unfindable; check the title first |
| Tickets raised on topics that have articles | The article exists but is not being found or not being trusted |
| Search terms that lead to a ticket anyway | The strongest signal of an inadequate article |

The list of searches that returned nothing is the single most useful piece of feedback the knowledge base produces. Review it weekly and write against it.

## Maintenance

Findability decays. Interface labels change, features are renamed, regulations shift, and articles that were accurate become subtly wrong. Every article carries a review date, and anything past its cycle is either reviewed or archived. A knowledge base full of stale articles trains people to stop searching, which is the worst outcome available.

## Open items

- Confirm the search implementation and whether synonym fields are supported `[to confirm]`.
- Confirm whether Arabic and English variants are linked or maintained as separate articles `[to confirm]`.
