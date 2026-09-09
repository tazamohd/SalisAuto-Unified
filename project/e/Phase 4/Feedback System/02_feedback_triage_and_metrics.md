# Feedback Triage and Metrics

| | |
|---|---|
| **Audience** | Knowledge base owners, support leads, product |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_feedback_capture_design.md`, `../Admin & Maintenance/02_review_and_update_cadence.md` |

## Summary

What to do with feedback once it arrives, and the small set of measures that say whether the knowledge base is doing its job. The measure that matters most is not satisfaction with articles; it is whether tickets fall.

## Triage

Feedback is reviewed weekly by a named owner. Every item is routed within that review, and nothing carries forward untouched more than once.

| Category | Meaning | Route |
|---|---|---|
| Article is wrong | Factually incorrect or out of date | Fix immediately; this is the highest priority because a wrong article causes active harm |
| Article is incomplete | Right as far as it goes | Extend, or split into two articles if it is trying to cover two tasks |
| Article is unfindable | Reader found it eventually, or by another route | Fix the title and synonyms rather than the body |
| Article missing | The task has no article | Add to the content backlog with the reader's own phrasing as the working title |
| Product problem | The documentation is fine; the product is confusing | Route to product with the feedback attached |
| Support request | The reader needs help now | Route to support immediately; do not leave it in a documentation queue |
| Not actionable | Vague or unrelated | Close, and do not agonise over it |

The routing that most often goes wrong is the sixth. Someone stuck and asking for help through a documentation feedback box must reach support the same day, not be triaged as a content item.

## Priorities

1. Wrong content, because it causes damage.
2. Missing content on a compliance-relevant task, because the reader has a deadline.
3. Unfindable content that already exists, because the fix is cheap and the gain immediate.
4. Incomplete content on a high-traffic article.
5. Everything else.

## Metrics

| Metric | What it tells us | Cadence |
|---|---|---|
| Tickets on topics that have articles | The base exists but is not working. The most important number here | Weekly |
| Searches returning nothing | Content or vocabulary gaps | Weekly |
| Searches with no result clicked | The top results are wrong | Weekly |
| Article resolution rate | Share of readers saying the article answered them | Monthly |
| Time from feedback to change | Whether the loop closes | Monthly |
| Repeat feedback on the same article | Whether changes actually fixed it | Monthly |
| Self-serve deflection | Share of would-be tickets resolved without one; target above 30 percent by year two | Monthly |
| Articles past review date | Decay | Monthly |
| Coverage of the top ticket topics | Whether the base addresses what people actually ask | Quarterly |

## The number that matters

Ticket volume on topics the knowledge base already covers. Article ratings can be high while tickets stay flat, which means readers are satisfied with articles they are not finding or not trusting. Deflection is the outcome the base exists for; everything else is an input to it.

## Weekly review

Thirty minutes, one owner, four inputs: new feedback, failed searches, ticket themes, and last week's actions. Output is a short list of changes made and a shorter list of items routed elsewhere. Anything unresolved after two weeks is escalated rather than carried a third time.

## Monthly review

An hour, with support and product present. Looks at the metrics table, the content backlog, articles past their review date, and whether last month's changes moved anything. Produces the priorities for the coming month and a short internal note on what changed because of reader feedback.

## Quarterly

Compare the top support ticket topics against the article set. Anything in the top twenty ticket topics without a good, findable article is the quarter's content priority. This is also when the review cycle itself is checked: whether review dates are being honoured, and whether the base has grown faster than it can be maintained.

## Failure modes

- Feedback collected and never triaged, which is worse than not collecting it.
- Optimising article ratings while ticket volume stays flat.
- Treating a support request in the feedback box as a content item.
- A backlog that only grows, which means the review has no teeth.
- Adding articles faster than they can be maintained, producing a large stale base.

## Open items

- Confirm the named weekly triage owner `[to confirm]`.
- Confirm current self-serve deflection against the 30 percent target `[to confirm]`.
