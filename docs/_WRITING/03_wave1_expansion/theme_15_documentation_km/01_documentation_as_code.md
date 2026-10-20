# Documentation as Code — Versioning, Review, Linting, and CI for Docs

**Document type:** Practice / tooling reference
**Audience:** Technical writers, engineering managers, DevOps engineers, documentation tooling owners, platform engineers, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `00_theme_overview.md`, `02_docs_style_guide.md`, `theme_03_devops_engineering/01_cicd_pipeline.md`

---

## Executive Summary

Documentation that is not treated as code is documentation that decays. SalisAuto's approach treats every doc the same way it treats every TypeScript file: stored in git, reviewed in pull requests, linted on push, link-checked in CI, deployed atomically, observed in production. This document is the practical manual for that approach.

It covers the file format choice (plain Markdown by default; MDX only where component embedding is required), repository organisation (`/docs/` co-located with code where appropriate, separate `salisauto-docs` repo for public-facing content), branching and PR conventions (every doc change is a PR, every PR requires one engineering reviewer and one writer reviewer for significant changes), CI checks (Markdownlint for structure, Vale for prose, Lychee or HTMLProofer for link integrity, anchor-link validation, build verification through Docusaurus's `build` command), deployment (atomic, immutable, versioned releases via Netlify or Cloudflare Pages), and observability (analytics on every page, search-query logging, broken-link alerts). The result is a documentation system whose freshness, accuracy, and quality is enforced by automation rather than goodwill — and that scales without proportional headcount.

---

## Table of Contents

1. Why Docs as Code
2. The File Format Decision — Markdown, MDX, AsciiDoc, reST
3. Repository Organisation
4. Branching, Pull Requests, and Review Conventions
5. The CI Pipeline for Documentation
6. Vale — Prose Linting in Practice
7. Markdownlint and Anchor-Link Discipline
8. Broken-Link Detection and Automation
9. Build, Deploy, and Versioning
10. Observability for Documentation
11. Common Failure Modes and Their Fixes
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Why Docs as Code

Before docs-as-code, documentation typically lives in one of three failure-prone modes. First, the **Confluence drift mode**: the docs are in a wiki, anyone can edit, no review, no version history beyond a flat audit log, no test, the content rots because there is no forcing function to update it when the underlying system changes. Second, the **Word document mode**: the docs are PDFs and `.docx` files stored on a SharePoint, no diff, no search across docs, no anchor links, and the master-copy question — "which version is current?" — has no answer. Third, the **README.md only mode**: docs are scattered across READMEs in fifty repositories, no consistency, no navigation, no global search, no style.

Docs-as-code resolves these by importing the disciplines of software engineering wholesale:

- **Git** provides versioning, history, blame, and revert.
- **Pull requests** provide review, discussion, and an audit trail.
- **CI** provides automated quality enforcement.
- **A build system** provides deployment automation.
- **A static site generator** (Docusaurus, MkDocs, Sphinx, Hugo) provides a navigable, searchable, themeable output.

The practical effect is profound. A documentation change at SalisAuto in 2026 follows the same path as a code change. An engineer who modifies an API endpoint must update the OpenAPI specification in the same commit; the OpenAPI specification feeds the generated reference; the reference is rebuilt and deployed automatically; a notification fires in the writers' Slack channel asking for any handwritten how-to updates. If the engineer fails to update the OpenAPI, CI fails on a contract test. If the writer fails to update the how-to, the docs-freshness check fires in the next scheduled run.

The forcing function is the discipline. Without docs-as-code, documentation is a thing that everyone agrees should be done and nobody does. With docs-as-code, documentation is a thing that ships when the feature ships, because the feature cannot ship without it.

## 2. The File Format Decision — Markdown, MDX, AsciiDoc, reST

The format choice matters because it determines authoring overhead, tooling support, and the long-term portability of the content. The options:

**Markdown (CommonMark + GitHub Flavored Markdown).** The default. Universal. Every tool supports it. Every engineer knows it. Every linter exists for it. The limitation is that vanilla Markdown cannot embed interactive components (a live API explorer, a tabbed code-sample widget) without escaping into raw HTML.

**MDX.** Markdown with JSX. Allows React components to be embedded directly in the document. Powerful but heavier — requires a build pipeline that understands JSX, requires component authors, increases the cognitive overhead for non-engineer writers. Docusaurus supports MDX natively.

**AsciiDoc.** More expressive than Markdown, weaker tooling. Used by some technical-publishing operations (O'Reilly, certain Red Hat docs). Not a fit for SalisAuto where engineers and writers both prefer Markdown.

**reStructuredText.** The Python ecosystem default (Sphinx). Strong cross-referencing semantics, weaker general tooling, not a natural choice unless committed to Sphinx.

SalisAuto standardises on **Markdown for ninety-five percent of content**, **MDX for the five percent that needs interactive components** — primarily the API reference (where we embed live "try it out" widgets), the tutorial pages (where we embed interactive code samples), and the pricing page (where we embed a calculator). Plain Markdown for everything else: how-to guides, concept pages, runbooks, architecture decision records, KB articles.

The rule of thumb: if a writer who is not a React engineer cannot edit the file, the file is wrong. MDX is a tool, not a default. We reach for it only when the interactivity is genuinely necessary, and we wrap the interactive bits in stable component contracts so that writers can edit the surrounding Markdown without breaking the component.

## 3. Repository Organisation

Where does the documentation live? Three patterns are common.

**Pattern A — Monorepo with `/docs/` at root.** Documentation lives alongside the code in a single repository. Pros: single source of truth, easy to keep in sync with code changes, single PR can change code and docs together. Cons: the docs deployment is coupled to the code repository's permissions and CI; external writers need access to the code repo.

**Pattern B — Separate documentation repository.** A `salisauto-docs` repo separate from the application code. Pros: independent permissions, independent deployment, public-facing docs can be open-source. Cons: cross-repo drift; a code change in one repo can silently invalidate docs in another.

**Pattern C — Hybrid.** Internal documentation (runbooks, ADRs, internal API notes) lives in the application repo under `/docs/internal/`. Public-facing documentation (user guides, public API reference, integration guides) lives in a separate `salisauto-docs` repo. Linkages between them are explicit.

SalisAuto uses **Pattern C**. The application monorepo (`slis-gms`) contains:

```
slis-gms/
├── apps/
│   ├── web/
│   ├── api/
│   └── workers/
├── packages/
├── docs/
│   ├── internal/                  # ADRs, runbooks, postmortems
│   │   ├── adr/
│   │   ├── runbooks/
│   │   └── postmortems/
│   └── api/
│       └── openapi.yaml          # source of truth for public API
└── ...
```

The public docs repo (`salisauto-docs`) contains:

```
salisauto-docs/
├── docs/
│   ├── tutorials/
│   ├── guides/
│   ├── reference/
│   │   ├── api/                  # generated from openapi.yaml
│   │   └── schema/               # generated from drizzle schema
│   └── explanation/
├── i18n/
│   ├── ar/                       # Arabic translations
│   └── en/
├── docusaurus.config.js
├── .vale.ini
├── .markdownlint.json
└── package.json
```

The OpenAPI specification (the API contract) is the bridge. When it changes in the monorepo, a GitHub Action commits the new reference into the `salisauto-docs` repo and opens a PR for review. Writers then update handwritten guides accordingly.

## 4. Branching, Pull Requests, and Review Conventions

Every documentation change is a pull request. There are no exceptions. Even a single typo is a PR — because the PR is the audit trail, and because the CI catches errors that the human author misses.

The branch naming convention mirrors code: `docs/short-description`, `docs/fix-broken-link-zatca`, `docs/add-tabby-integration-guide`. Branch names are scope hints for reviewers.

PR templates enforce the minimum metadata:

```markdown
## What changed
<!-- One-line description of the change -->

## Diátaxis mode
<!-- Tutorial / How-to / Reference / Explanation -->

## Audience
<!-- Workshop owner / Technician / Fleet customer / Partner / Internal -->

## Related issue
<!-- GitHub issue or Linear ticket if applicable -->

## Reviewer checklist
- [ ] Vale passes locally
- [ ] Markdownlint passes
- [ ] All anchor links resolve
- [ ] Audience tag matches content
- [ ] If reference change, OpenAPI updated
- [ ] If new page, added to sidebar
- [ ] If user-facing, screenshots updated
```

Review assignment is governed by a CODEOWNERS file. Reference and API docs require an engineering reviewer (verifies technical accuracy) and a writer reviewer (verifies prose quality). Tutorials and how-tos require a writer reviewer and an SME reviewer (the engineer or product manager who owns the feature). Internal runbooks require the on-call lead's review.

The review SLA is set on the same scale as code: P0 (security or compliance issue) within two hours; P1 (production-blocking) within one business day; P2 (default) within three business days. Stale PRs are auto-pinged after three days.

Merge is by squash-and-merge with a Conventional Commit message: `docs(api): document POST /invoices retry semantics`. The commit message feeds the docs changelog (see section 9).

## 5. The CI Pipeline for Documentation

The CI pipeline runs on every push to a docs branch and on every PR. The pipeline structure:

```
+-------------------------------------------------------+
|  1. Checkout                                          |
|  2. Install dependencies (Node 20, Vale, Lychee)      |
|  3. Markdownlint (structural validity)                |
|  4. Vale (prose style)                                |
|  5. Build site (Docusaurus build)                     |
|  6. Lychee (link integrity, internal + external)      |
|  7. Anchor-link verification                          |
|  8. Spell-check (cspell with SalisAuto dictionary)    |
|  9. OpenAPI contract validation (if reference changed)|
| 10. Preview deploy (Cloudflare Pages)                 |
| 11. Visual regression (Percy or Chromatic, optional)  |
+-------------------------------------------------------+
```

Each step blocks merge on failure, except for external-link failures, which are warnings (external sites go offline; we do not want to block a docs PR on Wikipedia's outage). The preview deploy generates a unique URL per PR for human reviewers to see the rendered output before approving.

Total pipeline time runs at five to seven minutes for a typical small change. For large changes (a hundred files touched), it can run twenty minutes, which is still within the team's tolerance.

A nightly scheduled run executes the link check across the entire corpus (the per-PR check only validates links in changed files), the freshness check (flags pages last edited over 180 days ago for review), the orphan-page detector (flags pages that no other page links to), and the AI-assisted gap detector (described in `07_ai_assisted_docs.md`).

## 6. Vale — Prose Linting in Practice

Vale is the prose linter the way ESLint is the JavaScript linter. It enforces style-guide rules at the sentence level: tone, voice, banned words, terminology consistency, sentence length.

The SalisAuto `.vale.ini`:

```ini
StylesPath = .vale-styles
MinAlertLevel = warning
Packages = Microsoft, write-good

[*.md]
BasedOnStyles = Vale, Microsoft, write-good, SalisAuto
SalisAuto.Terminology = YES
SalisAuto.PassiveVoice = warning
SalisAuto.SentenceLength = warning
Microsoft.Acronyms = warning
Microsoft.Contractions = NO
write-good.Weasel = warning
```

The `SalisAuto.Terminology` rule lives in `.vale-styles/SalisAuto/Terminology.yml`:

```yaml
extends: substitution
message: "Use '%s' instead of '%s'."
ignorecase: true
level: error
swap:
  job ticket: job card
  bay technician: service technician
  vehicle ID: VIN
  invoice email: invoice notification
  Saudi tax authority: ZATCA
  Tabby/Tamara: Tabby or Tamara
  whitelabel: white-label
```

Vale runs locally in editor (VS Code's Vale extension) and in CI. A warning is informational; an error blocks merge. The error tier is reserved for terminology that has a brand or compliance dimension — using "Saudi tax authority" instead of "ZATCA" is wrong in a way that confuses the customer; using "endpoint" instead of "API endpoint" is a stylistic choice we tolerate.

The Vale style is itself versioned in git. When the style changes, all changed files are re-linted in the next CI run. Authors who push code with style violations see immediate feedback.

## 7. Markdownlint and Anchor-Link Discipline

Markdownlint catches structural problems Vale ignores: missing top-level H1, inconsistent heading hierarchy, code blocks without language tags, lines exceeding ten thousand characters (which break some renderers), tabs mixed with spaces.

The SalisAuto `.markdownlint.json`:

```json
{
  "default": true,
  "MD013": { "line_length": 120, "tables": false, "code_blocks": false },
  "MD024": { "siblings_only": true },
  "MD033": false,
  "MD041": true,
  "MD046": { "style": "fenced" },
  "MD048": { "style": "backtick" }
}
```

Anchor links — internal `#` links to other pages or to sections within a page — are a particular failure mode. A heading rename invalidates every link to it. The CI pipeline includes a step that builds the docs and then crawls all internal links, asserting that every `[text](path#anchor)` resolves to a real anchor in a real file. This catches the most common breakage: a section heading is reworded, the link text is unchanged, and the page now produces a 404-jump for any reader who clicks the cross-reference.

The discipline that prevents this in the first place is: when you rename a heading, search the corpus for `#old-anchor` and update every reference. Vale can be configured with a custom rule that warns on heading renames in modified files.

## 8. Broken-Link Detection and Automation

Beyond anchor links, the docs corpus contains thousands of links — to other pages in the same site, to external resources, to GitHub repositories, to vendor documentation. Links rot.

**Lychee** is the chosen tool: a Rust-based link checker with retry semantics, parallel execution, and a TOML configuration. The SalisAuto `lychee.toml`:

```toml
include_verbatim = true
max_concurrency = 16
max_retries = 3
retry_wait_time = 5
timeout = 20
accept = [200, 204, 301, 302, 308, 403]
exclude = [
  "https://localhost",
  "https://example.com",
  "https://twitter.com",
]
exclude_path = ["node_modules", ".next", "build"]
```

The exclusion of 403 reflects that some servers return 403 to automated checkers despite the link being valid; this is a known false-positive trade-off.

The PR-level run only checks links in changed files. The nightly run checks all links. When the nightly run detects a broken link, it opens a GitHub Issue automatically with the file path, the line number, the broken URL, and the HTTP response code. The issue is auto-assigned to the documentation maintainer rota.

For external links that consistently break (e.g., a vendor's documentation has moved), the maintainer either fixes the link or, if there is no replacement, archives the link to the Wayback Machine and points to the archived copy.

## 9. Build, Deploy, and Versioning

The docs site is built with **Docusaurus 3**. Docusaurus is the chosen static site generator because it has first-class i18n (essential for our Arabic/English bilingual docs), versioning support, MDX support, search-engine integration (Algolia DocSearch), and a healthy ecosystem.

The build is reproducible: `pnpm install --frozen-lockfile && pnpm build`. The output is a static `build/` directory deployed to **Cloudflare Pages** with custom domain `docs.salisauto.com`. Deploys are atomic — a failed build does not partially update the site.

Versioning. The public API has versioned docs: `docs.salisauto.com/v1/`, `docs.salisauto.com/v2/`. The current version is the default. Older versions remain accessible but are flagged with a banner that links to the migration guide. Internal docs are unversioned — there is one current version, period, and historical state is recoverable from git history.

The deployment changelog is generated from the squash-and-merge commit messages following Conventional Commits. Each release produces a `CHANGELOG.md` entry: "April 2026 — Added Tabby integration guide; updated ZATCA Phase 2 troubleshooting; fixed broken links in BNPL section; revised authentication overview." Subscribers to the docs RSS feed receive updates automatically.

## 10. Observability for Documentation

The docs site is instrumented like the product. We collect:

- **Page views** per page (Plausible Analytics — privacy-respecting, no cookies).
- **Search queries** entered into the search bar, including those returning zero results (Algolia DocSearch metrics).
- **Helpful votes** on every page ("Was this helpful? Yes / No / Comment").
- **Time on page** as a soft signal of engagement.
- **Outbound clicks** to external resources (especially to support, contact-sales, sign-up).
- **404 events** — pages requested that do not exist (often misspelled URLs from outdated marketing material).

These metrics feed dashboards described in `05_documentation_metrics.md`. They also feed weekly automated reports to the documentation maintainers, highlighting the ten most-viewed pages without recent edits, the ten search queries returning zero results, and the ten pages with the worst helpful-vote ratios. These signals drive the editorial backlog.

## 11. Common Failure Modes and Their Fixes

**Symptom: Writers bypass the PR process and edit docs in production via the CMS.** This happens when the docs system has a CMS overlay (rare in docs-as-code, but some teams add Tina or Decap CMS). Fix: disable the CMS write path, or route CMS writes through PRs automatically.

**Symptom: CI takes too long, so engineers disable their pre-commit hook.** Fix: parallelise CI steps, use incremental builds where possible, accept that some checks (full link scan, visual regression) can run nightly rather than per-PR.

**Symptom: Vale alerts are ignored because there are thousands of them.** Fix: declare Vale bankruptcy. Run Vale once across the corpus, accept the current state as baseline, then enforce only new violations going forward (Vale supports baseline mode).

**Symptom: The docs build fails on `main` and nobody notices.** Fix: alert on `main` build failure to the writers' Slack channel; treat as a P1 incident; the docs site is considered down until the build is green.

**Symptom: Translations drift because writers edit English directly and forget to flag for re-translation.** Fix: described in detail in `06_translation_localization_of_docs.md` — every English change opens a Crowdin task automatically.

**Symptom: A doc page is correct but no one can find it.** Fix: improve search, improve cross-linking, improve sidebar organisation, monitor search queries to identify the user's mental model.

## 12. Use Cases

**Use Case 1 — API endpoint added, docs updated atomically.** A backend engineer adds `POST /invoices/credit-notes`. The PR includes the route handler, the OpenAPI schema update, the unit tests, and an entry in the API changelog. CI runs the OpenAPI contract test, regenerates the reference docs, and posts a preview link. A writer reviews the auto-generated reference, adds a handwritten "Working with credit notes" how-to, and approves. The PR merges; production deploys; docs deploy; the changelog entry appears in the RSS feed.

**Use Case 2 — Runbook updated post-incident.** A 02:15 incident affects ZATCA submissions. The on-call engineer resolves it by restarting the queue worker. Post-mortem identifies that the existing runbook for "ZATCA submission failure" is incomplete. The engineer opens a PR updating the runbook, references the incident ticket, and tags the SRE lead for review. Merged within twenty-four hours.

**Use Case 3 — Style-guide change cascades across corpus.** Marketing decides that "BNPL" should be spelled "buy-now-pay-later" in customer-facing content. The writer adds a Vale rule. CI now flags every page that uses "BNPL". The writer cleans up over three days through a series of PRs, each scoped to a single section.

**Use Case 4 — Translation drift detected.** A product change updates English copy in the tutorial. CI detects that the Arabic counterpart now lags the English by two commits. A Crowdin task auto-opens. The Arabic translator updates within the SLA.

**Use Case 5 — Acquirer diligence.** An acquirer asks for the docs governance. The technical writer provides the CODEOWNERS file, the CI pipeline definition, the PR template, the Vale configuration, and a representative sample of PRs from the last quarter. The acquirer sees, at a glance, that documentation is reviewed, tested, observable, and governed.

## 13. Related Topics

- `02_docs_style_guide.md` — the prose rules enforced by Vale
- `03_api_documentation_philosophy.md` — OpenAPI as source of truth
- `06_translation_localization_of_docs.md` — i18n in the CI pipeline
- `theme_03_devops_engineering/01_cicd_pipeline.md` — the engineering CI

## 14. Sources

- Docusaurus documentation: https://docusaurus.io
- MkDocs documentation: https://www.mkdocs.org
- Vale: https://vale.sh
- Markdownlint: https://github.com/DavidAnson/markdownlint
- Lychee link checker: https://github.com/lycheeverse/lychee
- Conventional Commits: https://www.conventionalcommits.org
- Algolia DocSearch: https://docsearch.algolia.com
- "Docs Like Code" — Anne Gentle, 2nd edition.

## 15. Audiences

- Technical writers
- Engineering managers
- DevOps engineers / platform engineers
- Documentation tooling owners
- Acquirer technical diligence reviewers
