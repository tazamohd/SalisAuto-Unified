# Review and Update Cadence

| | |
|---|---|
| **Audience** | Documentation lead, category owners, editor, release manager, support lead, translator |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_kb_admin_roles.md`, `../Feedback System/02_feedback_triage_and_metrics.md`, `../../Phase 3/Platforms/02_publishing_pipeline.md`, `../../Admin & Maintenance/02_maintenance_checklist.md` |

## Summary

This document fixes when knowledge base content is reviewed, updated, and retired. It turns the lifecycle rule in the knowledge management plan (every document has an owner, a review date, and a soft-archive path) into a calendar that the KB roles can run without further decisions. Cadence is driven by three clocks: product releases, the fixed weekly-to-annual rhythm, and the Saudi calendar peaks that change what customers need to read.

## Freshness rules

| Rule | Value | Source |
|---|---|---|
| Every article carries an owner role and a `last-reviewed` date | Mandatory metadata | Plan 25 §7 and §8 |
| Default review interval | 90 days after the last review | Plan 25 §7 |
| Stale warning | 90 days past the review date: owner notified and the article shows a stale banner on internal builds | Plan 25 §7 |
| Soft-archive | Stale warning unanswered for 30 days: article is unpublished from public and tenant builds and moved to the archive branch | Plan 25 §7 |
| Ownerless article | Archived immediately, no grace period | `01_kb_admin_roles.md` |
| Regulatory articles (`reg:` tag) | Review interval shortened to 60 days and re-approval by the compliance reviewer at every ZATCA, VAT, or PDPL change `[to confirm]` | Programme decision |
| Arabic pair drift | An English change without an Arabic update within 10 working days flags the pair as drifted; drifted pairs are listed in the weekly report | Theme 15 translation doc §11 |

The 90-day interval is the default, not a maximum. Category owners may set a shorter interval per article (for example 30 days for pricing pages) but never a longer one.

## Release-driven updates

Product releases are the most frequent trigger. The sequence below runs for every release that changes a screen, route, role permission, or plan gate.

1. **Release scoping (T-10 working days).** The release manager sends the change list to the programme owner. Category owners tag affected articles in the node registry.
2. **Draft updates (T-5).** Contributors update the English article on a release branch; changed screens are re-captured following the Phase 2 screenshot workflow.
3. **Arabic pairs (T-3).** The translator updates the Arabic pair from the English diff.
4. **Review (T-2).** Engineering reviewer checks product behaviour statements; compliance reviewer signs any `reg:` article.
5. **Publish with the release (T-0).** The docs build merges before the product release note is published, so no release note links to an outdated article.
6. **Post-release check (T+2).** The feedback triager reviews helpfulness votes and search queries on the changed articles.

Release notes follow the Phase 2 release-note template. The docs repository publishes its own release notes generated from merged pull-request titles, as the publishing pipeline describes.

## Fixed rhythm

| Cadence | Activity | Owner | Output |
|---|---|---|---|
| Weekly | Feedback triage: helpfulness votes, comments, zero-result searches, article requests from tickets | Feedback triager | Triage log; tickets opened |
| Weekly | Drifted Arabic pairs list | Translator | Drift list cleared or scheduled |
| Monthly | Top-20 article review by traffic and by ticket links | Editor | Review notes; updates merged |
| Monthly | Classification sample: 20 random articles checked against the confidentiality table | Programme owner | Sample result recorded |
| Monthly | Metrics report (see the feedback metrics document) | Editor, platform admin | Report to programme owner and support lead |
| Quarterly | Freshness audit: every article past its review date is reviewed, updated, or archived | Category owners | Audit table; archive purity 100% |
| Quarterly | Taxonomy and tag vocabulary review | Programme owner | Vocabulary changes merged |
| Quarterly | Asset sample: 10 percent of screenshots compared against live screens | Editor, translator | Re-capture list |
| Quarterly | Access grants review for `restricted` and `internal` content | Programme owner, compliance reviewer | Grants confirmed or revoked |
| Annually | Full taxonomy refresh; classification table re-validation | Programme owner, compliance reviewer | Updated Phase 2 and Phase 3 documents |
| Annually | Learning catalogue refresh against the released product | Learning owner | Updated course catalogue |
| Annually | Meeting and decision-log cull (any recurring review without decisions for 6 weeks is questioned) | Programme owner | Cull list |

The support team runs a parallel rhythm from plan 81: monthly review of the top-20 articles by support, quarterly KB freshness audit, and an annual full taxonomy refresh. Where the two rhythms overlap, the KB editor and the support lead hold one joint session rather than two.

## Saudi calendar peaks

Customer questions cluster around the Saudi calendar. Articles serving those peaks are reviewed ahead of them rather than on the default 90-day clock.

| Peak | When | Articles to refresh before the peak | Lead time |
|---|---|---|---|
| Monthly VAT return | VAT return prepared around the 25th of each month | VAT summary, ZATCA submission, invoice status corrections | Reviewed monthly before the 20th |
| Ramadan | Hijri month, moves about 11 days earlier each Gregorian year | Reduced-hours notices, appointment availability, support hours, customer portal booking windows | 4 weeks before |
| Hajj season | Dhu al-Hijjah | Fleet and transit customer guidance, multi-branch scheduling in Makkah, Madinah, Jeddah | 4 weeks before |
| Saudi National Day | 23 September | Holiday hours, brand acknowledgement banner | 2 weeks before |
| Year-end ZATCA and VAT crunch | December to January | ZATCA Phase 2 articles, VAT summary, e-invoice archival, annual Zakat preparation pointers | 6 weeks before |
| Annual Zakat filing | Calculation begins December; filing in February (external advisor) | Zakat 2.5% explanation, year-end reports, income statement and balance sheet how-tos | 6 weeks before |

Plan 81 pre-positions macros and links pre-recorded webinars from the KB for the year-end crunch; the review above supplies those links.

## Stale, deprecated, and retired content

| State | Trigger | What happens | Visible to |
|---|---|---|---|
| Current | Reviewed within interval | Published in all builds it is classed for | Per class |
| Stale | Past review date by 90 days | Banner on internal build; owner notified weekly; excluded from featured lists | Per class, with banner internally |
| Soft-archived | Stale for a further 30 days, or owner marks it | Removed from public, partner, and tenant builds; kept in internal build under an archived facet; search de-indexed | Internal only |
| Deprecated | Feature removed or replaced | Article rewritten as a short redirect to the replacement for one release, then soft-archived | Per class for one release |
| Retired | Soft-archived for 12 months | Moved to the versioned, time-stamped archive folder; URL redirects to the category page | Nobody (archive store) |

Rules:

- Never delete an article; retire it. The archive is versioned and time-stamped, and a retired article can be restored by the category owner.
- A deprecation article keeps the old slug so support tickets and bookmarks still land.
- Redirect maps are part of the publishing pipeline and are checked by CI for loops.

## Decision and change records

- Any change to interval, peak list, or state machine above is recorded as a decision log entry (title, date, decider, options, decision, consequences) per plan 25 §5.
- Article-level changes are recorded in the change log section of the SOP template.
- The quarterly freshness audit writes one line per category: articles due, reviewed, updated, archived.

## Cadence KPIs

| KPI | Target | Where measured |
|---|---|---|
| Articles with named owner and review date | 100% | Node registry |
| Articles reviewed within cadence | 90% or better | Quarterly audit |
| Archive purity (soft-archived content cleaned each quarter) | 100% quarterly | Quarterly audit |
| Release-affected articles updated before release note | 100% | Release checklist |
| Drifted Arabic pairs older than 10 working days | 0 at month end | Weekly drift list |
| Peak-season articles refreshed on time | 100% | Calendar checklist |

## Open items

- `[to confirm]` Shortened 60-day interval for `reg:` articles and who approves exceptions.
- `[to confirm]` Whether the tenant build removes soft-archived articles immediately or at the next tenant package version.
- `[to confirm]` Exact Ramadan and Hajj dates each year come from the Saudi compliance calendar (plan 95) once it is republished for the year.
