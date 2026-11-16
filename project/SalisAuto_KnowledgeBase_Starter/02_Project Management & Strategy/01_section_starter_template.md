# Section Starter Template — Project Management & Strategy

| | |
|---|---|
| **Audience** | Writers and section owners producing process, roadmap, and governance articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_seed_article.md`, `../README.md`, `../../SalisAuto Knowledge Base/02_Project Management & Strategy/01_how_we_plan_and_ship.md` |

## Summary

This template is the skeleton for articles that explain how SALIS AUTO is planned and shipped. These articles are read by people who need to trust a date or a process: a sponsor planning a rollout, a partner planning an integration, a new engineer learning the rules. The template therefore forces every article to state its horizon, its review date, and the difference between a plan and a commitment.

## Article skeleton (copy from here)

```markdown
# <Title: a process or artefact, for example "How We Plan and Ship" or "Release Notes Explained">

| | |
|---|---|
| **Audience** | <sponsors, customer IT leads, partners, product or engineering staff> |
| **Status** | Draft v1.0 |
| **Last updated** | <YYYY-MM-DD> |
| **Related** | <links to the roadmap article, the delivery article, and one outside this section> |

## Summary
<2 to 4 sentences. Say whether this describes current practice, a plan, or both.>

## <At a glance>
<A table of the key parameters: cadence, roles, horizons, targets.>

## <The process, step by step>
<Numbered steps or ceremonies with when, how long, and purpose.>

## <Rules or criteria>
<Checklists: definition of ready, definition of done, decision rubric.>

## <What changes for the reader>
<What a customer, partner, or new hire must do with this information.>

## <Risks or exceptions>
<What could move a date; how hot fixes or exceptions are handled.>

## Review rhythm
<When this article is re-checked and by whom.>

## Open items
<Bullets, or "None".>
```

## Writing guidance

1. **Separate plan from commitment.** Roadmap months (M1, M12) are planning instruments. Say so in the first section, and never convert them to calendar dates unless a signed contract or release announcement has done so.
2. **Show the horizon.** Every roadmap item belongs to Now, Next, Later, or Exploratory. Items already shipped should be marked shipped rather than deleted, so readers can see progress.
3. **Use the real cadence.** Two-week sprints, four-week release train, hot fixes from the release tag, two reviewers for billing, ZATCA, auth, and row-level security changes. Do not paraphrase into "regular releases".
4. **Reproduce checklists as checklists.** Definition of Ready and Definition of Done lose meaning as prose.
5. **Put engineering KPIs in a table** with metric and target. Quote targets as stated (for example, PR merge time median under 24 hours).
6. **Tell the reader what to do.** A process article that does not end with "what changes for you" is an internal memo, not a knowledge-base article.
7. **Name the review rhythm.** Quarterly re-scoring, six-monthly positioning checks, annual reset. State who owns the review.
8. **Keep code and repository names out** unless the reader must go there. Branch policy can be described in words.
9. **Record programme history sparingly.** One paragraph on how the programme got here is enough; the closure report and handoffs are sources, not content to reproduce.
10. **Flag discrepancies once.** If two sources give different numbers (plan revenue versus closure-report revenue), say which one the article uses and why in a single line.

## Required metadata

| Field | Rule |
|---|---|
| Audience | Name the decision the reader is making (planning a rollout, integrating, joining the team) |
| Status | `Draft v1.0` until the product manager has reviewed; then `Published` |
| Last updated | ISO date; must be refreshed at every quarterly roadmap review |
| Related | The delivery article and the roadmap article must link to each other |

## Pre-publish checklist

- [ ] First section states whether the content is current practice, plan, or both
- [ ] Every roadmap item has a horizon; shipped items are marked shipped
- [ ] No month-based date has been silently converted to a calendar date
- [ ] Cadence, reviewer rules, and environments match the delivery plan
- [ ] Checklists are formatted as checklists; KPIs as a table
- [ ] "What changes for the reader" section present
- [ ] Review rhythm and owner named
- [ ] Discrepancies between sources noted in one line each
- [ ] No repository URLs, tokens, or internal credentials
- [ ] Under 250 lines
- [ ] Folder README updated

## Open items

- Confirm the section owner and the quarterly review date for this folder `[to confirm]`.
