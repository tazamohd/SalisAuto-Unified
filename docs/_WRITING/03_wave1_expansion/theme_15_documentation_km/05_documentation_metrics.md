# Documentation Metrics — Page Views, Search, Helpfulness, NPS, ROI

**Document type:** Measurement / instrumentation reference
**Audience:** Head of Customer Success, technical writers, knowledge engineers, support leadership, CTO, VP Product, growth engineers, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `00_theme_overview.md`, `01_documentation_as_code.md`, `07_ai_assisted_docs.md`

---

## Executive Summary

Documentation is the cheapest deflection mechanism in customer support, the fastest acceleration mechanism in partner onboarding, the strongest signal for product gaps, and the most under-measured asset in most software companies. SalisAuto treats documentation as a measurable system. This document specifies what we measure, how we instrument, what dashboards we build, and how we use the data to prioritise editorial work and prove return on investment.

The metrics span four layers. The **engagement layer** — page views, unique visitors, time-on-page, scroll depth, search queries — tells us what content is consumed. The **outcome layer** — "was this helpful" votes, exit rate, related-link clicks, support-ticket creation after page view — tells us what content is useful. The **support-deflection layer** — searches resolved without ticket, tickets where docs URL was sent, time-to-first-byte on ticket resolution, ticket-volume-per-documented-feature ratio — tells us the operational return. The **strategic layer** — documentation NPS, time-to-first-success for new integrators, new-hire ramp time, acquirer diligence scores — tells us long-term value. We close with a Return-on-Documentation-Investment (RODI) model and a prioritisation framework that turns these signals into editorial backlog.

---

## Table of Contents

1. Why Measure Documentation
2. The Four Measurement Layers
3. Engagement Metrics — Page Views, Search, Time-on-Page
4. Outcome Metrics — Helpfulness, Exit, Related Clicks
5. Support-Deflection Metrics
6. Strategic Metrics — NPS, Ramp Time, Diligence Signals
7. The RODI Model
8. Instrumentation Stack
9. Dashboards and Reporting Cadence
10. The Editorial-Backlog Prioritisation Framework
11. Common Failure Modes
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Why Measure Documentation

Editorial intuition is a real thing. Experienced technical writers know which pages need attention, which gaps exist, which audiences are under-served. But intuition does not scale. As the documentation surface grows from one hundred pages to one thousand to ten thousand, the writer can no longer hold the entire system in their head. They must rely on signals — what is consumed, what is helpful, what generates downstream tickets — to direct effort.

Measurement also makes the case for investment. A CFO will fund a documentation team if the documentation team can demonstrate that every dollar spent on a KB article returns ten dollars in deflected support cost. They will not fund a documentation team that produces beautiful prose with no measurable outcome. The metrics in this document are the evidence base for documentation as a profit centre rather than a cost centre.

A specific SalisAuto datapoint: support tickets average SAR 80 in fully-loaded cost (agent time, opportunity cost, escalation overhead). A well-written KB article that deflects ten tickets per month for two years pays for itself within the first quarter, returns 25x by year two. Multiply across the KB corpus and the ROI compounds. Measurement is how we prove this, prioritise the next article, and identify the lemons.

## 2. The Four Measurement Layers

```
+--------------------------------------------------------+
| ENGAGEMENT — What is consumed?                         |
| Page views, unique visitors, search queries, dwell     |
+--------------------------------------------------------+
| OUTCOME — Is consumption useful?                       |
| Helpful votes, exit rate, related-link clicks, scroll  |
+--------------------------------------------------------+
| DEFLECTION — Does it replace support?                  |
| Search-to-no-ticket ratio, ticket TTR with docs URL    |
+--------------------------------------------------------+
| STRATEGIC — Does it drive business outcomes?           |
| NPS, ramp time, diligence signals, partner activation  |
+--------------------------------------------------------+
```

Each layer is necessary. A page can have high engagement (lots of views) but low outcome (low helpful votes). A page can have high outcome (high helpful votes) but low deflection (the visitor still files a ticket because the docs answer their immediate question but the underlying product is confusing). A page can deflect tickets but rate poorly on strategic measures if it solves a symptom rather than the root cause.

## 3. Engagement Metrics — Page Views, Search, Time-on-Page

### 3.1 Page views

The baseline measure. Tracked per page, per day, per locale.

- **Total page views.** Aggregate consumption.
- **Unique visitors.** Distinct readers (cookie-keyed for cookie-bearing analytics; session-keyed for privacy-respecting analytics).
- **Page-view trend.** Week-over-week, month-over-month.
- **Top-N pages.** The pages that drive the consumption tail.
- **Long-tail share.** Percentage of views accounted for by pages outside top fifty — a healthy docs site has a high long-tail share.

Distribution patterns matter. A docs site where 80% of views go to ten pages is one where the long tail is dying or where search is failing to surface deep content. A healthy docs site has a long, fat tail.

### 3.2 Search queries

The single most valuable metric in any documentation system. Search queries tell you what readers are looking for, in their own words, before they have any answer to bias them.

We track:

- **Top queries.** What people are looking for.
- **Zero-result queries.** Searches that return no results — direct evidence of content gaps.
- **Click-through-from-search.** Of searches with results, which result the user clicked.
- **Search-then-exit.** Users who searched, saw results, did not click — evidence that results are inadequate even when they exist.
- **Search refinement.** Users who searched, refined, searched again — evidence of difficulty.
- **Query language.** Arabic vs English queries — informs translation prioritisation.

The zero-result queries are the editorial backlog's gold mine. Every zero-result query is a reader who wanted something we did not have. The top zero-result query each week is reviewed and either written, redirected (if content exists but does not match the query terms), or noted as out-of-scope.

### 3.3 Time-on-page and scroll depth

Softer signals.

- **Time-on-page.** Median time the page is open.
- **Scroll depth.** What percentage of pages have readers scrolling to the bottom.

These are noisy (a reader could leave the tab open while doing something else). They are interpretable in aggregate: a long, scrolly page with low scroll-depth is failing to hold attention. A short page with low scroll-depth might just be answering the question quickly. Patterns matter more than individual measurements.

### 3.4 Referrer source

- **Internal search.** From the docs site's own search.
- **External search.** From Google, Bing — and what query brought them.
- **Direct.** Bookmarked or typed.
- **Link from support.** From a support agent's link in a ticket.
- **Link from product.** From in-product help.
- **Link from social or external blog.**

Referrer distribution tells us where readers come from and informs SEO and content distribution priorities.

## 4. Outcome Metrics — Helpfulness, Exit, Related Clicks

### 4.1 "Was this helpful?" voting

Every page has a small widget at the bottom: "Was this helpful? Yes / No". Voters who say No are prompted with an optional free-text "What could be better?".

We track:

- **Helpful ratio per page.** Yes ÷ (Yes + No).
- **Voting rate.** Votes ÷ page views — a low voting rate is itself a signal.
- **No-vote comments.** Free-text feedback, themed and routed.

Targets: helpful ratio above 70% is acceptable, above 85% is good, below 50% is a problem. A page with a low helpful ratio gets prioritised for revision; comments inform the revision direction.

### 4.2 Exit rate and onward navigation

- **Exit rate.** Percentage of sessions that end on this page.
- **Onward click.** What link the user clicks next (related topics, a how-to, the API reference, the support contact).

A page with high exit rate and no onward-click data may be a dead end. A page with high exit rate but where users follow into "contact support" indicates the page failed to resolve the issue.

### 4.3 Inline feedback

- Comments (where enabled) on specific sections — typically on internal docs only.
- Inline "this section is unclear" flags — a feature available to authenticated users.
- Highlight-and-comment via Hypothes.is or similar — used on the documentation governance team's internal review.

### 4.4 Page-specific events

For interactive content:

- **Code-sample copy events.** When the user copies a code sample.
- **Tab switches.** When the user switches between language tabs.
- **Try-it-out invocations.** When the user runs an API call in the embedded explorer.

These reveal which language samples are consumed most (informs the four-language policy from `03_api_documentation_philosophy.md`) and which endpoints attract the most experimentation (informs which need richer guidance).

## 5. Support-Deflection Metrics

### 5.1 Search-to-no-ticket ratio

Of users who arrived at the docs site, performed a search, viewed a result, what fraction *did not* subsequently file a support ticket within twenty-four hours?

Calculation requires joining docs analytics with the support system (Zendesk, Intercom, or our internal support platform). A common-identity layer (authenticated user ID or fingerprint cookie) links the two.

A high ratio (90%+) suggests the docs are deflecting. A low ratio suggests the docs are read but not effective.

### 5.2 Tickets where docs URL was sent

A specific support pattern: an agent answers a ticket with a link to the docs. We track:

- Frequency. How often agents link to docs.
- Top linked pages.
- Subsequent customer behaviour. Did they reply "thanks" (resolution) or escalate ("the docs didn't help")?

The top-linked pages are candidates for in-product help embeds and for elevation to the public landing page.

### 5.3 Ticket-volume-per-documented-feature

For each feature with a documented page, the ratio of tickets-about-that-feature to page-views-of-that-doc.

A feature with high tickets despite high docs views indicates a docs quality problem (docs are consumed but not adequate). A feature with high tickets and low docs views indicates a discoverability problem (docs exist but are not found). A feature with low tickets and high docs views is the success case.

### 5.4 Time-to-first-byte for ticket resolution

When a ticket is created and the agent ultimately resolves by linking to a docs page, how long did that take? The shorter, the better — both because customer wait time matters and because agent time is expensive. A docs corpus with strong findability through search and agent-aware suggestions reduces this time.

### 5.5 In-product help engagement

When the product surfaces help inline (a "?" icon next to a complex field, a contextual help panel), engagement with that surface is measured. High engagement plus low subsequent tickets-on-that-feature is a strong signal of effective embedded help.

## 6. Strategic Metrics — NPS, Ramp Time, Diligence Signals

### 6.1 Documentation NPS

A quarterly survey to active customers: "How likely are you to recommend the SalisAuto documentation to a peer integrator?" Net Promoter Score calculated on the standard scale.

Documentation NPS is reported alongside product NPS in board updates. The two diverge in informative ways: a product with high product-NPS but low documentation-NPS is a product that has succeeded despite its documentation, indicating a fragility in customer-success operations.

### 6.2 Time-to-first-success for integrators

When a new BNPL or insurance partner begins integration, the elapsed time from "credentials received" to "first successful API call in production" is measured. Documentation quality is a dominant driver of this metric. We track it per partner, average over rolling quarter, and segment by integration complexity.

Target: median time-to-first-success of under five business days for standard integrations.

### 6.3 New-hire ramp time

When a new engineer joins, the time to "first independent PR merged" is measured. Internal documentation quality is the dominant driver. A new engineer in a poorly-documented organisation spends weeks asking peers questions; in a well-documented organisation, they find their own answers and ship.

Target: first independent PR within ten business days of start.

### 6.4 Acquirer diligence signals

In acquirer diligence processes, we ask the acquirer's diligence team to score documentation as part of the technical evaluation. The score informs both the diligence outcome and our internal investment priorities.

### 6.5 Partner activation rate

Of partners who receive credentials, what percentage activate (make a first production API call) within thirty days? Documentation quality is a major driver. We track partner activation as both an operational metric and a docs strategic metric.

## 7. The RODI Model

Return on Documentation Investment (RODI) is the model that justifies docs spend. The model:

```
RODI = (deflected support cost + accelerated revenue + reduced ramp cost
        + retained customer value) ÷ (docs labour cost + tooling cost)
```

**Deflected support cost.** For each documented topic, deflected tickets × average ticket cost. SalisAuto's average ticket cost is SAR 80; a well-trafficked KB article deflecting 50 tickets/month yields SAR 4,000/month of avoided cost.

**Accelerated revenue.** Faster partner onboarding means earlier revenue recognition. For BNPL partners, a one-week reduction in time-to-first-transaction translates into roughly SAR 25,000–50,000 of accelerated GMV recognition (rough order-of-magnitude based on observed partner ramps).

**Reduced ramp cost.** A new engineer's first month at SAR 30,000–50,000 fully loaded; halving the ramp time saves SAR 15,000–25,000 per hire. Across ten hires/year, SAR 150–250k.

**Retained customer value.** Customers who can self-serve are stickier. Difficult to attribute precisely; we estimate based on the correlation between docs engagement and renewal.

**Docs labour cost.** The technical-writer salary, plus the engineering time spent on docs PRs, plus the writer-reviewer rotation.

**Tooling cost.** Algolia DocSearch, Crowdin/Lokalise, hosting, analytics.

For SalisAuto at our current scale, the RODI calculation produces a roughly 8x–12x return — meaning every SAR 1 spent on documentation returns SAR 8–12 in deflected costs, accelerated revenue, and reduced ramp. This is consistent with published benchmarks from the technical-writing industry (typical RODI is 6x–15x at SaaS companies that measure it).

## 8. Instrumentation Stack

| Layer | Tool |
|-------|------|
| Web analytics | Plausible (privacy-respecting, GDPR-compliant) |
| Search analytics | Algolia DocSearch dashboard + custom event pipeline |
| Helpful votes | Custom widget feeding a Postgres event table |
| Free-text feedback | Custom widget routing to Linear |
| Support integration | Zendesk + Intercom webhooks into the analytics warehouse |
| Warehouse | PostgreSQL (analytics replica) + Metabase for dashboards |
| Cross-system identity | Authenticated user ID where available; anonymous session ID otherwise |
| Survey (NPS) | Delighted or in-product survey embed |

The architecture: docs events flow into an event topic; a worker writes to the warehouse; Metabase dashboards query the warehouse; a weekly automation summarises the dashboards into a Slack digest for the writers' team and a monthly PDF for leadership.

Privacy considerations: we use privacy-respecting analytics (no third-party cookies, no fingerprinting beyond session ID). Helpful-vote events are stored without IP address or browser fingerprint. Authenticated user IDs are pseudonymous and the link to real identity is maintained only in the customer-data warehouse, not the analytics warehouse.

## 9. Dashboards and Reporting Cadence

**Weekly writers' digest.** Top-10 pages by views, top-10 zero-result queries, helpful-vote outliers (best and worst), recent feedback comments, pages with stale-content flags.

**Monthly customer-success report.** Support deflection metrics, top tickets-with-docs-link, suggested KB candidates from ticket patterns, documentation NPS trend.

**Quarterly leadership report.** RODI calculation, strategic metrics (time-to-first-success, ramp time, partner activation), big-picture trends, ask for investment.

**Annual strategic review.** Documentation maturity assessment (see `08_documentation_maturity_model.md`), roadmap for next year, investment plan.

Dashboards are role-tuned. The writers' dashboard surfaces editorial signals. The support manager's dashboard surfaces ticket-deflection signals. The leadership dashboard surfaces strategic outcomes. Each role sees the metrics that drive their decisions.

## 10. The Editorial-Backlog Prioritisation Framework

Metrics feed a prioritisation framework. Each candidate editorial work item is scored on:

| Dimension | Score |
|-----------|-------|
| Frequency (how often is this need expressed?) | 1–5 |
| Impact (what does solving it return?) | 1–5 |
| Confidence (do we know what to write?) | 1–5 |
| Effort (how long to write it?) | 1–5 (inverse) |

Score = (Frequency × Impact × Confidence) ÷ Effort.

Top items go into the writers' sprint. Low-confidence items are sent for research (interview the support team, talk to a customer) before scheduling.

The framework is borrowed from product prioritisation (RICE) but adapted for editorial work. It prevents the failure mode of writing what is fun rather than what is impactful.

## 11. Common Failure Modes

**Symptom: We measure page views but not outcomes.** Cause: easy to measure, hard to interpret. Fix: helpful votes, exit-route tracking.

**Symptom: Helpful-vote rates are too noisy because too few people vote.** Cause: widget not prominent or asks too much. Fix: lighter-weight widget; in-line micro-survey on long pages.

**Symptom: Search analytics show many queries, but the top result is wrong.** Cause: search ranking does not reflect editorial weight. Fix: tune Algolia ranking signals (helpful votes feed into the rank).

**Symptom: Documentation NPS is low but we cannot tell why.** Cause: NPS without the free-text follow-up is uninformative. Fix: always include the "what could be better?" prompt.

**Symptom: We claim RODI of 10x but cannot defend it.** Cause: assumptions not documented. Fix: publish the RODI model with explicit assumptions and update them as new data arrives.

**Symptom: Metrics tell us what to fix but nothing gets fixed.** Cause: no backlog mechanism. Fix: the editorial-backlog prioritisation framework with weekly sprint planning.

## 12. Use Cases

**Use Case 1 — Identifying a content gap.** A zero-result query for "refund webhook event" appears 14 times in a week. The writer creates a page documenting refund webhooks. The next week, the zero-result query disappears; the new page enters the top-50 viewed list.

**Use Case 2 — Killing a low-performing page.** A page on "advanced cookie configuration" has been viewed twelve times in six months, helpful ratio 33%. The writer archives the page and redirects to a more useful concept page.

**Use Case 3 — Justifying a second technical writer.** The Head of Customer Success presents the RODI calculation to the board: current writer's output delivers 10x ROI; adding a second writer reduces ramp time by 20% and adds capacity for partner integration guides. The board approves the hire.

**Use Case 4 — Diagnosing a product gap.** A KB article on "why is my ZATCA submission failing?" has high views, low helpful votes, and high subsequent support ticket creation. Investigation reveals the underlying product is too brittle. The metric becomes a product backlog item, not just an editorial one.

**Use Case 5 — Partner onboarding acceleration.** Time-to-first-success for new BNPL partners drops from twelve days to four after publishing the new BNPL integration guide. The metric is reported in the quarterly leadership update.

## 13. Related Topics

- `01_documentation_as_code.md` — the analytics integration in the CI
- `04_internal_wiki_vs_public_docs.md` — metrics per tier
- `07_ai_assisted_docs.md` — AI use of metric signals
- `08_documentation_maturity_model.md` — where metrics fit in maturity
- `theme_05_customer_lifecycle/` — support metrics

## 14. Sources

- Plausible Analytics documentation: https://plausible.io/docs
- Algolia DocSearch analytics: https://docsearch.algolia.com/docs/analytics
- "Information Architecture" (Rosenfeld, Morville, Arango) — measurement chapters.
- "Lean Documentation" — published case studies on RODI.
- Forrester "Total Economic Impact of Documentation" reports.
- Gartner — "How to Measure Self-Service Success".

## 15. Audiences

- Head of Customer Success
- Technical writers and knowledge engineers
- Support leadership
- CTO and VP Product
- Growth engineers
- Acquirer technical diligence reviewers
