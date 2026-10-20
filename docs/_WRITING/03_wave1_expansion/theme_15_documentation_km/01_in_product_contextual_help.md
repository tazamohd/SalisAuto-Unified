# In-Product Contextual Help — Tooltips, Walkthroughs, Coverage Standards

**Document type:** Discovery / design specification
**Audience:** Product managers, UX writers, frontend engineers, customer success, technical writers, support content authors
**Status:** Production reference (canonical)
**Related:** `02_video_strategy_for_docs.md`, `03_interactive_sandboxes.md`, `theme_05_customer_lifecycle/onboarding.md`

---

## Executive Summary

The best documentation is the documentation the user never has to look up. In-product contextual help — tooltips, inline hints, guided walkthroughs, contextual sidebar links, and help-icon overlays — meets the user at the point of confusion rather than asking them to leave the workflow and search a docs site. SLIS-GMS embeds contextual help across every primary surface: the job-card editor, the invoice composer, the parts catalogue, the technician dispatch board, the ZATCA compliance dashboard. This document codifies which tools we use (Pendo for analytics-driven walkthroughs, a thin in-house tooltip layer for content under engineering control, Appcues evaluated and rejected), the coverage standards every page must meet, the bilingual content review pipeline, and the analytics that tell us whether the help is actually helping.

---

## Table of Contents

1. Why Contextual Help
2. The Coverage Standard
3. Tool Selection — Pendo, In-House, Appcues Rejected
4. Content Authoring Pipeline
5. Bilingual Considerations
6. Analytics and Measurement
7. Anti-Patterns and Governance
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Contextual Help

A workshop owner opens SLIS-GMS for the first time at 07:15 on a Tuesday morning. The first job of the day is already in the bay; a customer is waiting; the phone is ringing. The owner does not have ten minutes to read a tutorial. They need to know what the green dot next to the technician name means, why the parts price field is greyed out, what "Phase 2 e-invoice" implies for the receipt they are about to print, and where the customer signature is captured. They will not open a help centre tab. They will not search Google. They will either figure it out by clicking, or they will give up and call support.

Contextual help is the documentation that arrives without being requested. A tooltip on the greyed-out parts price explains "Price is locked because this part is under a manufacturer warranty claim — contact the supplier portal to override." A walkthrough on first login walks the owner through creating a job card. A help icon next to the ZATCA toggle opens a sidebar with the three-paragraph explanation of Phase 1 versus Phase 2. The owner never visits the documentation site, yet remains fully informed.

The discovery: SalisAuto's analytics data shows that fewer than four percent of active users ever land on the public documentation site in a given week. Of the ninety-six percent who do not, the majority encounter at least one moment of confusion per session — measured by rage clicks, repeated navigation, abandoned forms, support tickets. Contextual help is the only channel that reaches them.

There is also a support-deflection argument. Every well-placed tooltip is a ticket not filed. The customer success team estimates that a single well-targeted walkthrough on the job-card editor deflected 312 tickets in the month after launch — tickets that would otherwise have consumed thirty-eight hours of agent time at an average cost of SAR 14 per ticket.

## 2. The Coverage Standard

Every page in SLIS-GMS must meet a defined contextual-help coverage standard before it ships. The standard distinguishes mandatory help (must exist) from recommended help (should exist if the data justifies it).

| Surface | Mandatory | Recommended |
|---------|-----------|-------------|
| Every form field with non-obvious validation | Tooltip on hover / focus | — |
| Every greyed-out / disabled control | Tooltip explaining why | — |
| Every primary CTA on a new feature | First-use walkthrough | — |
| Every page introduced in last 30 days | "What's new" badge with sidebar | — |
| Every compliance toggle (ZATCA, SAMA, KYC) | Help icon linking to explanation page | Inline summary of consequences |
| Every destructive action (delete, void, refund) | Confirmation modal with consequence text | — |
| Every chart or KPI | Tooltip explaining the metric definition | Link to underlying query / data |
| Every keyboard shortcut | Hover hint with key combination | Cheat-sheet overlay (?) |

The coverage is audited by a Vale-style linter that runs against the React component tree. The linter knows the component types (`<Field>`, `<Button>`, `<Toggle>`, `<Chart>`) and requires that each instance carry either a `helpId` prop pointing to a content entry, or an explicit `helpExempt={true}` flag with a rationale comment.

```
<Field
  name="vin"
  label="VIN"
  helpId="job-card.vin.field"
  required
/>
```

The build fails if a `<Field>` ships without `helpId` or `helpExempt`. A weekly dashboard tracks the help-coverage percentage per page; the target is 98 percent. Pages dropping below 90 percent are flagged to the page owner.

```
+-------------------------------------------------------+
| Help Coverage — week of 2026-05-25                    |
+-------------------------------------------------------+
| Job card editor          .................. 99.2%    |
| Invoice composer         .................. 97.8%    |
| Parts catalogue          .................. 94.1% !  |
| Technician dispatch      .................. 100%     |
| ZATCA dashboard          .................. 98.6%    |
| Reports                  .................. 89.4% !! |
+-------------------------------------------------------+
```

## 3. Tool Selection — Pendo, In-House, Appcues Rejected

SalisAuto evaluated four tools for contextual help over a six-week period in 2025: Pendo, Appcues, WalkMe, and an in-house React component library. The decision was a hybrid: Pendo for analytics-driven walkthroughs and announcement bars, an in-house component library for tooltips and inline help icons, Appcues rejected, WalkMe rejected.

### 3.1 Pendo (selected for walkthroughs and announcements)

Pendo's strengths: best-in-class analytics (the same SDK that powers product analytics also powers the guides, so guide targeting can use cohorts derived from behaviour), no-code guide builder that the customer success team can operate without engineering involvement, native A/B testing on guides, multilingual support that handles Arabic RTL correctly.

Pendo's weaknesses: cost (per-MAU pricing scales aggressively), latency (the Pendo SDK adds ~200 KB to the bundle), occasional layout conflicts when a guide overlays a dynamic DOM region.

Use Pendo for: first-use walkthroughs, what's-new announcements, NPS surveys, segmented onboarding flows.

### 3.2 In-house tooltip layer (selected for tooltips and help icons)

For tooltips, inline help icons, and field-level explanations, SalisAuto built a thin React component library — `@salisauto/help` — that wraps Radix UI primitives and pulls content from a versioned content repository. The content lives in a Git repo alongside the codebase; PRs to content trigger preview deployments; the content respects the docs style guide and the official glossary; translations to Arabic are handled in the same pipeline as the public documentation.

The in-house layer is chosen for tooltips because: (a) tooltips are high-volume (thousands of instances) and Pendo pricing makes that prohibitive, (b) tooltips are tightly bound to the component tree and benefit from being code-co-located, (c) the in-house layer can be statically analysed for coverage.

### 3.3 Appcues (rejected)

Appcues was rejected for three reasons. First, weaker analytics — the targeting was less precise than Pendo's. Second, Arabic RTL support required workarounds. Third, the pricing per-MAU was comparable to Pendo but the feature set was thinner.

### 3.4 WalkMe (rejected)

WalkMe was rejected as overkill. WalkMe's enterprise feature set assumes a complex, legacy application with many disconnected screens that need bridging. SLIS-GMS is a unified modern React application; the WalkMe abstractions added complexity without proportional value, and the pricing was three to four times Pendo's.

## 4. Content Authoring Pipeline

Contextual help content — whether for a Pendo guide or an in-house tooltip — flows through the same pipeline as the public documentation: drafted in Markdown, reviewed in a PR, linted by Vale against the style guide and glossary, translated into Arabic, published.

```
+----------------------+    +----------------+    +----------------+
| Draft (writer / PM)  | -> | PR review      | -> | Vale + lint    |
+----------------------+    +----------------+    +----------------+
                                                        |
                                                        v
+----------------------+    +----------------+    +----------------+
| Production (Pendo /  | <- | AR translation | <- | EN approval    |
| in-house bundle)     |    | (Crowdin)      |    |                |
+----------------------+    +----------------+    +----------------+
```

Pendo guides authored in the Pendo UI by customer success are exported as JSON nightly into the same repo, where they are diffed, linted, and merged. The repo is the source of truth; if a guide exists only in Pendo and not in the repo, it is treated as drift and rolled back.

Content authoring rules:

- Maximum 120 characters per tooltip body. Longer content goes to a sidebar link.
- Maximum three steps per walkthrough for first-use, seven for deep-dive.
- Imperative voice in walkthrough steps ("Click Create Job Card").
- Glossary-compliant terminology — no "work order", always "job card".
- Every walkthrough has a "Skip" affordance.
- Every walkthrough has a measurable completion event for analytics.

## 5. Bilingual Considerations

Arabic-language contextual help is mandatory for every customer-facing element. The pipeline mirrors the public documentation pipeline: English source drafted, reviewed, approved; Crowdin pulls the strings; Arabic translators (the same team that handles the docs site) translate; back into the repo via Crowdin webhooks; deployed.

RTL considerations specific to contextual help:

- Tooltip arrows reverse direction in RTL — the in-house component handles this automatically based on `dir="rtl"`.
- Walkthrough hotspots reverse — a guide that points to "the button on the right" must point to the button on the left in RTL. The Pendo targeting is by DOM selector, so the same guide works for both, but the prose must be locale-aware ("the primary action button" rather than "the button on the right").
- Numbers in tooltip bodies: Arabic-Indic numerals optional; SalisAuto convention is Western (Arabic) numerals for consistency with the API responses, except in compliance contexts (ZATCA receipts use Arabic-Indic where the regulation prescribes).
- Length expansion: Arabic translations are often 20–30 percent longer than English. The tooltip component uses a `maxWidth: ch-units` constraint that gives the Arabic version room without overflowing.

| English source | Arabic translation | Length ratio |
|----------------|---------------------|--------------|
| "Click to add a part" (20 chars) | "اضغط لإضافة قطعة غيار" (22 chars) | 1.1x |
| "VIN is locked after the first service" (38 chars) | "رقم تعريف المركبة مقفل بعد أول خدمة" (35 chars) | 0.92x |
| "Phase 2 e-invoice required for this transaction" (48 chars) | "الفاتورة الإلكترونية للمرحلة الثانية مطلوبة لهذه المعاملة" (56 chars) | 1.17x |

## 6. Analytics and Measurement

Contextual help that is not measured is contextual help that drifts into noise. Every guide, every tooltip, every help icon emits events to the analytics pipeline.

**For tooltips:** `help.tooltip.viewed`, `help.tooltip.link_clicked`. Aggregated weekly. Tooltips with high view counts and low click-through to deeper content suggest the inline text is sufficient — possible candidates for removal of the deep link. Tooltips with low view counts on critical fields suggest the help icon is poorly placed.

**For walkthroughs:** `help.walkthrough.started`, `help.walkthrough.step_completed`, `help.walkthrough.skipped`, `help.walkthrough.completed`. The funnel from start to completion is the primary metric; walkthroughs with completion under 40 percent are reviewed and either rewritten or retired.

**For help icons:** `help.icon.clicked`, `help.sidebar.opened`, `help.sidebar.link_followed`. The chain `icon -> sidebar -> external doc` is tracked; users who go all the way out to the docs site after starting on a help icon represent a content gap — the in-product help did not suffice and the docs page is the next port of call.

```
+-----------------------------------------------------------+
| Contextual Help Funnel — invoice composer — last 30 days  |
+-----------------------------------------------------------+
| Page views                          12,847                |
| Tooltip views                        4,231 (33%)          |
| Help icon clicks                       687 (5.3%)         |
| Sidebar opens                          612                |
| Outbound to docs                       128 (1.0%)         |
| Walkthrough starts                     312                |
| Walkthrough completions                208 (67%)          |
| Support tickets filed                   24 (0.19%)        |
+-----------------------------------------------------------+
```

A monthly review meeting joins product, customer success, and the technical writing team to review these funnels. Decisions: rewrite low-completion walkthroughs, retire low-view tooltips, escalate high-outbound-rate icons (a sign of insufficient inline content) to content backlog.

## 7. Anti-Patterns and Governance

Contextual help can become a problem. The product team has seen each of these anti-patterns in production and now governs against them.

**The tooltip wasteland.** Every field has a tooltip; every tooltip says "Enter the customer name." Users learn to ignore tooltips. Governance: tooltips must add information beyond the field label. The Vale rule rejects tooltip bodies that paraphrase the label.

**The walkthrough graveyard.** A walkthrough was written for a feature that launched eighteen months ago. The feature has been redesigned twice. The walkthrough still points at the old DOM. The user is shown an arrow pointing at empty space. Governance: walkthroughs have a `lastReviewedAt` field; walkthroughs not reviewed in 180 days are paused automatically.

**The opt-out trap.** A walkthrough fires on every login. The user dismisses it. Next login, it fires again. Governance: walkthroughs fire at most once unless explicitly opted back in; dismissals are tracked per-user; a "show me the tour again" affordance exists in the help menu.

**The Pendo-only guide.** A customer success manager built a guide in Pendo's UI and never exported it. The guide drifts; no one else knows it exists; when the underlying page changes, the guide breaks. Governance: nightly export of Pendo guides into the Git repo; any guide existing only in Pendo for more than seven days triggers an alert.

**The over-translated guide.** An English walkthrough has been auto-translated into Arabic by Pendo's built-in MT, with no human review. The Arabic reads awkwardly; technical terms are wrong; the workshop owner does not trust the product. Governance: machine translation is disabled by policy; all Arabic content flows through the Crowdin pipeline with human review.

## 8. Use Cases

**Use Case 1 — Workshop owner first opens SLIS-GMS.** A Pendo walkthrough fires on the dashboard. Three steps: "This is your job board — your active jobs live here", "Create your first job card with this button", "Your daily revenue summary is here." The walkthrough completes in 90 seconds. The owner then creates a job card; the in-house tooltips on each field guide them through VIN entry, customer selection, parts addition. No support ticket is filed. Analytics: walkthrough completion 87 percent for this cohort.

**Use Case 2 — Technician encounters greyed-out parts price.** A service technician on a tablet in the bay attempts to override a part price. The field is greyed out. They tap the field; a tooltip appears: "Price is locked because this part is under a manufacturer warranty claim. Tap here to open the supplier portal override workflow." The link opens the override modal. The technician completes the override in 45 seconds. Previously, this scenario generated a support ticket at a rate of one per workshop per week.

**Use Case 3 — ZATCA Phase 2 announcement.** ZATCA mandates a new field on e-invoices effective 2026-07-01. The product team adds the field. A Pendo announcement banner fires for every tenant whose tax jurisdiction is Saudi Arabia, surfacing the change, linking to the explanation page, and offering a one-minute walkthrough of the new field. Within fourteen days, 94 percent of affected tenants have seen the announcement; 78 percent have completed the walkthrough; ZATCA-related support tickets drop by 60 percent compared to the prior phase rollout.

## 9. Related Topics

- `02_video_strategy_for_docs.md` — when contextual help links out to video
- `03_interactive_sandboxes.md` — sandboxes for trying features without real data
- `04_changelog_release_notes_discipline.md` — what's-new content sourcing
- `theme_05_customer_lifecycle/onboarding.md` — onboarding flow integration
- `theme_07_product_analytics/pendo_implementation.md` — Pendo SDK and event schema

## 10. Sources

- Pendo product documentation and pricing benchmarks (2025).
- Appcues evaluation report — internal, SalisAuto product team, August 2025.
- WalkMe evaluation report — internal, SalisAuto product team, September 2025.
- "Don't Make Me Think" — Steve Krug.
- Nielsen Norman Group: "Help and Documentation in UX".
- Salesforce Lightning Design System — help and assistive guidance patterns.
- Atlassian Design System — contextual help.

## 11. Audiences

- Product managers (primary owners of contextual help backlogs)
- UX writers (content authors)
- Frontend engineers (implementation of in-house tooltip layer)
- Customer success (Pendo guide authors)
- Technical writers (content review against style guide)
- Localization leads (Arabic translation)
- Support content authors (sourcing patterns from ticket data)
