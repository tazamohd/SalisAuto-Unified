# Changelog and Release Notes Discipline — Format, Distribution, Versioning

**Document type:** Discovery / editorial discipline
**Audience:** Product managers, technical writers, customer success, developer relations, marketing, support, engineering
**Status:** Production reference (canonical)
**Related:** `01_in_product_contextual_help.md`, `02_video_strategy_for_docs.md`, `theme_05_customer_lifecycle/customer_communication.md`

---

## Executive Summary

A release without release notes is a release that did not happen, from the customer's point of view. Yet many product organisations treat release notes as an afterthought — drafted by an engineer fifteen minutes before deploy, posted to a wiki nobody reads, never translated, never indexed, never tied back to the actual change. SalisAuto holds release-note discipline to the same standard as the code: drafted in PRs, reviewed against a style guide, versioned, distributed through specific channels, separately tracked for customer-facing and internal audiences. This document defines the formats — Keep-a-Changelog as the schema, Semantic Versioning for the platform, calendar versioning for the app — the distribution channels (RSS, email, in-product banner, status page, partner portal), the customer-versus-internal differentiation, and the workflow that ensures every release ships with notes that meet the bar.

---

## Table of Contents

1. Why Release Notes Are Product
2. Versioning Conventions
3. The Changelog — Format and Schema
4. Customer-Facing Versus Internal Release Notes
5. Distribution Channels
6. The Authoring Workflow
7. Bilingual and Accessibility Considerations
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Release Notes Are Product

A release note is the only product surface that exists specifically to tell the customer what changed. The product itself does not narrate its own evolution; the marketing site shows the current state, not the journey; the documentation describes how things work today, not how they used to work. The release note is the connecting thread.

For the workshop owner: release notes are how they learn that ZATCA Phase 2 support arrived, or that the dispatch board now supports drag-to-reschedule. Without a release note, they discover features by accident or never discover them.

For the integration partner: release notes are how they learn that an API field is deprecating, or that a webhook payload added a new attribute, or that a rate limit changed. Without a release note, they discover changes by experiencing breakage in production.

For the support agent: release notes are how they explain to a customer "yes, that capability landed last Thursday — here's how to access it." Without release notes, support agents are no better informed than customers.

For the regulator and auditor: release notes are how compliance changes are documented for audit purposes. ZATCA, SAMA, and the Personal Data Protection Authority each may request evidence that a specific change was deployed on a specific date with a specific scope. The release note is that evidence.

For the engineering team: release notes are a forcing function for clarity. The act of writing a customer-facing description of a change exposes when the change is poorly scoped, poorly named, or poorly framed. A change that cannot be summarised in three sentences may be a change that should not ship in its current form.

## 2. Versioning Conventions

SalisAuto operates two versioning schemes — one for the developer-facing platform (API, SDKs, integration surfaces) and one for the end-user application (SLIS-GMS web and mobile clients). The two schemes are intentionally distinct because their audiences and constraints differ.

### 2.1 Semantic Versioning for the platform

The API and SDKs follow Semantic Versioning 2.0.0 — MAJOR.MINOR.PATCH.

- MAJOR increments on breaking changes. SalisAuto has not yet shipped a v2 of the API; the current major version is v1, released in 2023.
- MINOR increments on additive changes — new endpoints, new optional fields, new webhook event types.
- PATCH increments on bug fixes, performance improvements, and documentation updates that affect behaviour.

The platform version is exposed in the API at `/v1/version` and in every response header (`X-SalisAuto-API-Version`). SDKs ship with version numbers matching the API minor version they target plus an SDK-specific patch number.

A deprecation policy attaches to the versioning. A minor field deprecated in v1.42 must remain functional for at least six months (until at least v1.48 by the typical cadence). A major version supports a one-year wind-down period after its successor ships. Deprecation announcements live in release notes and propagate through deprecation headers in the API responses themselves.

### 2.2 Calendar Versioning for the application

SLIS-GMS web and mobile clients use CalVer — `YYYY.MM.DD-build` — because the application ships continuously and the customer's mental model is "the version I have today" rather than "the API minor I am calling." A typical build identifier is `2026.05.31-7842`.

The CalVer scheme has two benefits. First, the customer can ask "is my version up to date?" by comparing dates rather than parsing semver. Second, support agents can immediately see how stale a customer's client is — a customer reporting a bug against version `2025.12.01-7102` is six months out of date and the bug may already be fixed.

The application self-checks for updates on every login and prompts the user to refresh if a new build is available. The prompt is non-blocking by default; for critical security or compliance updates, a forced refresh policy can be enabled per-tenant.

### 2.3 Service-level versions

Internal services follow a third scheme — `service-name@commit-sha` — and are not exposed to customers. The mapping from customer-facing version to internal service versions is captured in the release notes' "internal" section and in the deployment manifest.

```
+-----------------------------------------------------------+
| Version scheme map                                         |
+-----------------------------------------------------------+
| Surface          | Scheme    | Example                    |
+------------------+-----------+----------------------------+
| Public API       | SemVer    | v1.47.3                    |
| JS SDK           | SemVer    | @salisauto/sdk-js 1.47.12  |
| Web client       | CalVer    | 2026.05.31-7842            |
| iOS client       | CalVer    | 2026.05.28-3110            |
| Internal worker  | git SHA   | worker-invoice@a3f8e21     |
+-----------------------------------------------------------+
```

## 3. The Changelog — Format and Schema

SalisAuto's customer-facing changelog follows the Keep a Changelog 1.1 specification. The schema is opinionated and machine-readable; the same source file generates the public web page, the RSS feed, the email digest, and the in-product "What's new" banner.

### 3.1 The structure

```markdown
# Changelog

All notable changes to SalisAuto are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/) for
the API and [Calendar Versioning](https://calver.org/) for the application.

## [1.47.3] — 2026-05-31

### Added
- Bulk import of customer records via CSV upload. ([docs](../how-to/bulk-import))
- Webhook event `invoice.partially_refunded`. ([reference](../webhooks/invoices))

### Changed
- Job-card timeline now displays parts arrival events alongside service events.
- Improved performance of the technician dispatch board for workshops with
  more than fifty active jobs.

### Deprecated
- Field `Invoice.legacy_serial` is deprecated. Use `Invoice.zatca_uuid` instead.
  The legacy field will be removed in v1.50.

### Removed
- (none)

### Fixed
- Resolved an issue where Arabic customer names containing certain ligatures
  rendered incorrectly on printed receipts.
- Fixed a race condition in the invoice numbering sequence under sustained
  high concurrency.

### Security
- Patched a vulnerability in the file-upload pipeline (CVE-pending) that
  could permit oversized files to bypass quota checks.
```

### 3.2 Categories

The six Keep-a-Changelog categories — Added, Changed, Deprecated, Removed, Fixed, Security — are exhaustive. Every change belongs to exactly one category. Authoring discipline:

- **Added** is for new features and capabilities. The reader, having read this line, should know what new thing is now possible.
- **Changed** is for modifications to existing behaviour. The reader should be able to anticipate the behaviour change.
- **Deprecated** is for features scheduled for removal. The entry must name the deprecated thing, the replacement, and the removal date.
- **Removed** is for things that no longer exist. Entries should reference the prior deprecation note.
- **Fixed** is for bug fixes. Entries describe the symptom from the customer's perspective, not the internal cause.
- **Security** is for security patches. Entries are intentionally non-specific until the patch is widely deployed.

### 3.3 The source of truth

The changelog lives in `salisauto-changelog/CHANGELOG.md` in a dedicated repo. Each release branch in product engineering opens a PR that adds entries. The PR template requires:

- Category and bullet text in English.
- Arabic translation (added by Crowdin sync, but the author proposes the draft).
- Links to documentation, runbooks, or migration guides where relevant.
- Tag list (`audience: workshop-owner`, `audience: developer`, `theme: zatca`, etc.).

A nightly CI job renders the changelog into the public web page, the RSS feed, and the in-product feed. The same job emits a JSON representation consumed by the developer portal and the partner enablement portal.

## 4. Customer-Facing Versus Internal Release Notes

A release has two readerships, and the same prose rarely serves both. SalisAuto produces two distinct release-note streams.

### 4.1 Customer-facing release notes

Customer-facing notes are written for workshop owners, technicians, accountants, integration partners. They omit internal jargon, refrain from blaming previous versions, and emphasise the customer's experience.

Voice and tone follow the canonical style guide — direct, second-person, respectful. The reader should learn what changed in a sentence or two and have a link to follow for depth.

Examples of customer-facing language:

> Added: Bulk import of customer records via CSV upload. Workshops can now onboard up to 10,000 customers in a single operation. [Learn more](...)

> Fixed: Arabic customer names containing the letter ﻻ now render correctly on printed receipts.

What customer-facing notes never say:

- The name of the engineer who shipped the fix.
- The internal ticket number.
- The technical root cause ("we were using a memoised selector that didn't invalidate on locale change") — unless the cause is itself a customer-relevant fact.
- Apologies for the existence of the bug.
- Promises about future fixes that have not been committed in a roadmap.

### 4.2 Internal release notes

Internal release notes are written for support agents, customer success managers, sales engineers, the engineering team itself, and security reviewers. They are richer — they include the internal ticket numbers, the engineering owner, the related runbooks, the rollback procedure, the affected services and their versions, the relevant dashboards, the monitoring expectations for the first 24 hours post-deploy.

Internal notes are not published externally. They live in the internal wiki under `/releases/<date>/`. They are pinned in the relevant Slack channels and cross-linked from the corresponding customer-facing entry.

| Element | Customer-facing | Internal |
|---------|------------------|----------|
| Summary | One or two sentences | Two paragraphs |
| Engineer / team | No | Yes |
| Ticket numbers | No | Yes |
| Internal runbook links | No | Yes |
| Rollback procedure | No | Yes |
| Monitoring expectations | No | Yes |
| Root cause analysis | Only if customer-relevant | Yes |
| Affected service versions | No | Yes |
| Marketing copy | No | Linked |

## 5. Distribution Channels

A changelog that is not distributed is a changelog that is not read. SalisAuto operates five distribution channels, each tuned to a reader's likely habits.

### 5.1 The changelog web page

The canonical surface. Indexed by Google. Linked from the marketing footer, the developer portal nav, the in-product help menu. Search-friendly URL structure (`/changelog/2026/05/31`). RTL-aware for Arabic readers.

### 5.2 RSS / Atom feed

A complete feed at `/changelog/feed.xml` and a developer-only feed at `/changelog/developers/feed.xml`. RSS remains the dominant subscription channel for developer audiences — major integration partners subscribe via Feedly or in-IDE RSS plugins. The feed updates within fifteen minutes of a PR merging.

### 5.3 Email digest

A weekly digest is sent every Tuesday at 10:00 AST. The digest aggregates the prior week's customer-facing notes by audience tag — workshop owners receive a digest filtered to workshop-relevant changes; developers receive an API-relevant version. The email is opt-in by default at signup; the opt-in rate is approximately 73 percent.

### 5.4 In-product "What's new" banner

A dismissible banner appears in SLIS-GMS when the user logs in after a new release. The banner shows a single highlighted item ("Bulk import is live") with a "See all changes" link. The banner is driven by the same JSON feed; the targeting respects audience tags so a technician does not see a developer-focused entry.

### 5.5 Status page

Material reliability or compliance changes are also posted to the SalisAuto status page (Statuspage.io). This duplicates some notes but ensures customers who watch the status page do not miss them.

```
+-----------------------------------------------------------+
| Changelog distribution flow                                |
+-----------------------------------------------------------+
|                                                            |
|  PR merges                                                 |
|       |                                                    |
|       v                                                    |
|  CHANGELOG.md updated  ----+----+----+----+                |
|                            |    |    |    |                |
|                            v    v    v    v                |
|                          Web  RSS  Email In-product        |
|                          (5m) (15m)(weekly)(per-login)     |
|                                              |             |
|                                              v             |
|                                       Audience-filtered    |
|                                       targeting via Pendo  |
+-----------------------------------------------------------+
```

### 5.6 Partner-specific channels

Integration partners with formal partnership agreements receive a dedicated stream — typically a Slack-connected channel with the partner's engineering team — for deprecation and breaking-change advance notice. The advance window is 90 days for breaking changes, 30 days for major behaviour changes.

## 6. The Authoring Workflow

Release notes are not a separate workstream from feature development; they are part of the definition of done.

```
+-----------------------------------------------------------+
|  Feature workflow with embedded release-note authoring     |
+-----------------------------------------------------------+
|                                                            |
| 1. Engineer opens feature PR                               |
| 2. PR template requires changelog entry                    |
| 3. Author drafts entry in /changelog-pending/<pr-id>.md    |
| 4. PR review includes review of the changelog entry        |
| 5. On merge: entry is appended to release branch           |
| 6. Release PM aggregates entries for the release           |
| 7. Technical writer reviews aggregated entries             |
| 8. Crowdin sync produces Arabic versions                   |
| 9. Release ships; distribution fires                       |
+-----------------------------------------------------------+
```

The PR template:

```yaml
changelog:
  category: Added | Changed | Deprecated | Removed | Fixed | Security
  audience: [workshop-owner, technician, developer, accountant, ...]
  summary_en: "One or two sentences in customer-facing language."
  summary_ar: "" # Crowdin will populate
  links:
    - title: How-to guide
      url: /docs/how-to/...
  internal_notes: |
    Optional: anything support, sales, or engineering should know that is
    not customer-facing.
```

PRs without a changelog entry cannot merge unless explicitly flagged `no-changelog` (for internal-only changes — refactors, test additions, dependency bumps that have no behavioural impact). The `no-changelog` flag requires a justification comment.

A weekly release review meeting joins product, customer success, developer relations, and technical writing. The meeting walks through the aggregated entries, catches missing context, decides which entries warrant separate in-product highlights, identifies entries that should be paired with launch videos or blog posts.

## 7. Bilingual and Accessibility Considerations

Every customer-facing changelog entry is published in both English and Arabic. The Arabic version is not a machine translation; it flows through the same Crowdin pipeline as the documentation, with human review by the localisation team.

Arabic-specific authoring notes:

- The Arabic entry preserves the same category structure.
- Terminology follows the official glossary; "bulk import" maps to a defined Arabic equivalent.
- The Arabic feed has its own RSS URL and its own email distribution.
- The in-product banner respects the user's locale preference.

Accessibility:

- The web page meets WCAG 2.2 AA. Headings are properly nested; links have meaningful text; colour is not the sole indicator of category (each category has a label and an icon).
- The RSS feed produces clean text content that screen readers can read.
- The email digest is tested in major email clients including Outlook (the workshop-owner audience skews toward Outlook).

## 8. Use Cases

**Use Case 1 — Workshop owner discovers bulk customer import.** A workshop owner logs in on the morning of 2026-06-01. The in-product banner shows "Bulk import is live — onboard up to 10,000 customers from a CSV." The owner clicks through to the how-to guide and, within twenty minutes, has imported their legacy customer list from a competitor's product they were previously using. Without the release note, this owner would have continued manually adding customers one by one for weeks; the feature would have been unused; the perceived value of the migration to SalisAuto would have been lower.

**Use Case 2 — Integration partner avoids a breaking change.** SalisAuto announces in the developer RSS feed that the legacy `Invoice.legacy_serial` field will be removed in v1.50, expected in approximately ninety days. A partner's engineering team subscribes to the feed; their integration uses the deprecated field. They schedule a migration sprint, update their integration to use `Invoice.zatca_uuid`, deploy with two weeks of margin. When v1.50 ships, their integration continues to function. Without the release note and the explicit deprecation policy, the partner would have experienced breakage in production.

**Use Case 3 — Support agent answers a customer question.** A workshop owner emails support: "I see something new about ZATCA on my dashboard — what is this?" The support agent consults the internal release notes, finds the entry for the ZATCA Phase 2 surface, sees the linked customer-facing summary, the how-to guide, the Pendo walkthrough, the explainer video. Within two minutes the agent has crafted a personalised reply pointing the customer to the walkthrough and the explainer video. The agent never has to flag the question for escalation; the release-note infrastructure provided everything they needed.

## 9. Related Topics

- `01_in_product_contextual_help.md` — in-product "What's new" banner mechanics
- `02_video_strategy_for_docs.md` — launch videos paired with release notes
- `03_interactive_sandboxes.md` — sandbox availability for new features at launch
- `05_decision_logs_adrs.md` — ADRs as the rationale behind notable releases
- `theme_05_customer_lifecycle/customer_communication.md` — broader comms framework

## 10. Sources

- Keep a Changelog 1.1 — keepachangelog.com.
- Semantic Versioning 2.0.0 — semver.org.
- Calendar Versioning — calver.org.
- Stripe Changelog — reference for developer-facing release-note style.
- Linear Changelog — reference for product-facing release-note style.
- GitHub Changelog — reference for combined audience treatment.
- "Working in Public" — Nadia Eghbal (open-source release-note norms).

## 11. Audiences

- Product managers (release-note authors)
- Technical writers (review and translation)
- Customer success (internal-notes consumers and customer-facing comms)
- Developer relations (developer feed and partner notifications)
- Marketing (paired blog posts and launch announcements)
- Support (internal-notes consumers)
- Engineering (PR-template authors)
- Compliance and audit (record of changes for regulatory evidence)
