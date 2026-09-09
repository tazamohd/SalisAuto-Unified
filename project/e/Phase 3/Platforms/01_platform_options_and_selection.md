# Platform Options and Selection

| | |
|---|---|
| **Audience** | Documentation lead, engineering lead, head of customer success, platform configurator |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_publishing_pipeline.md`, `../Permissions/01_access_model_by_role.md`, `../../Phase 4/Help Center/01_help_center_launch_plan.md`, `../../Phase 4/Export/01_export_formats_and_procedure.md` |

## Summary

Four publishing options are in play: keep Markdown in a Git repository and read it there; generate a static site from that Markdown; serve articles inside the product's help centre route; or run a hosted wiki. They are not exclusive. This document scores them against the criteria the earlier phases imposed (bilingual Arabic-first, five confidentiality classes, 24 roles, docs-as-code checks, offline export) and recommends a combination: repository as source of truth, static site for public and partner tiers, in-app help centre for the tenant tier, and a wiki only for internal notes. Theme 15 reaches the same shape (Markdown, Docusaurus or MkDocs, Algolia-style search, Vale and Markdownlint in CI) and plan 81 lists Notion, Helpjuice, or Zendesk Guide as candidate KB platforms for support.

## Options

| Option | What it is | Strength | Weakness |
|---|---|---|---|
| A. Markdown in a repository | Articles live in Git; readers use the repository UI or a rendered preview | Versioned, reviewable, diffable, free, works offline, feeds every other option | No search worth the name; no access control below repository level; poor for non-technical readers; RTL rendering depends on the host |
| B. Static site generator | Docusaurus, MkDocs, Hugo, or similar build HTML from the repository | Fast, cheap to host, SEO-friendly, versioned builds, native i18n including RTL themes, search plug-ins | No per-user access control without a proxy; tenant and internal tiers need separate builds and authentication in front |
| C. In-app help centre | Product route (`/knowledge-base`) serving articles inside the authenticated session | Role and plan filtering for free (session already knows the role); contextual deep links from screens; RAG assistant can read the same index | Engineering effort; content release coupled to product release unless articles are fetched at runtime; not indexable by search engines |
| D. Hosted wiki | Notion, Confluence, GitBook, Helpjuice, Zendesk Guide | Fast to start, comments, easy for non-writers, some have public and private spaces | Content drifts from Git; weak bilingual pairing; export is lossy; per-seat cost (theme 15 cites roughly SAR 100 per user per month for Notion or Confluence); vendor lock-in for the canonical copy |

## Selection criteria

| Criterion | Weight | Why it matters |
|---|---|---|
| Enforces five confidentiality classes and role filtering | 5 | Phase 3 hard requirement |
| Arabic RTL as a first-class locale with bilingual pairing | 5 | Arabic is the primary locale; 7 UI languages overall |
| Single source of truth in Markdown | 4 | Prevents drift; supports export bundles and RAG |
| Automated checks (front matter, lint, links) | 4 | Docs-as-code quality without headcount |
| Contextual help from product screens | 4 | Deflection target of 30% self-serve by year 2 (plan 81) |
| Search quality (typo tolerance, Arabic stemming, filters) | 4 | 60-second findability target |
| Analytics (views, helpfulness, search terms) | 3 | Phase 4 metrics |
| Cost and hosting fit with the Compose production stack | 3 | Caddy, Postgres, Redis, Uptime Kuma already run |
| Offline and export (PDF, bundle) | 3 | Enterprise tenders and partner packs |
| Time to first publish | 2 | Help centre launch date |

## Scoring

Scores 1 (poor) to 5 (strong), multiplied by weight. Totals are indicative.

| Criterion (weight) | A Repo | B Static | C In-app | D Wiki |
|---|---|---|---|---|
| Confidentiality and roles (5) | 2 | 3 | 5 | 3 |
| Arabic RTL and pairing (5) | 3 | 5 | 4 | 2 |
| Single source (4) | 5 | 5 | 4 | 1 |
| Automated checks (4) | 5 | 5 | 4 | 1 |
| Contextual help (4) | 1 | 2 | 5 | 2 |
| Search (4) | 1 | 4 | 4 | 4 |
| Analytics (3) | 1 | 4 | 4 | 4 |
| Cost and hosting (3) | 5 | 5 | 3 | 2 |
| Offline and export (3) | 5 | 4 | 2 | 2 |
| Time to first publish (2) | 5 | 4 | 2 | 5 |
| **Weighted total** | **113** | **154** | **145** | **86** |

No single option scores well on every weighted criterion; the two highest are complementary.

## Recommendation

| Surface | Serves | Built from | Notes |
|---|---|---|---|
| Git repository (`salisauto-docs` `[to confirm]` name) | Writers, reviewers, CI | Working archive Tier 1 | Single source; the OneDrive PROJECT folder becomes an export target or is mirrored by the repository `[to confirm]` |
| Public static site | Public and partner tiers | Repository, per-tier build | Docusaurus preferred for MDX and i18n with RTL; MkDocs acceptable if the team prefers Python tooling. Partner site is a second build behind authentication |
| In-app help centre | Tenant tier, all roles and portals | Repository, tenant build consumed by the product at runtime | Articles delivered as a versioned content package the product fetches, not compiled into the product bundle; role and plan filtering by the session |
| Internal docs site | Internal tier | Repository, internal build behind SSO | Runbooks, internal release notes, macros |
| Wiki (Notion or equivalent) | Meeting notes, decision capture, drafts | Not a KB surface | Anything that survives 30 days of use is promoted into the repository (plan 25 rule) |

Rejected as canonical: hosted wiki as the source of truth (drift, lossy export, weak bilingual support). Rejected as sole surface: repository-only (no search, no role filtering).

## What each surface must provide

| Capability | Public site | In-app | Internal |
|---|---|---|---|
| Bilingual toggle preserving the node ID | Yes | Yes | English only acceptable |
| Search with Arabic support and tag filters | Yes | Yes | Yes |
| "Was this helpful" and comment capture | Yes | Yes | Yes |
| Contextual deep links by `surface:` tag | No | Yes | No |
| Plan marker ("available on Premium") | No | Yes | No |
| Versioned releases and rollback | Yes | Yes | Yes |
| Analytics events (view, search, helpful) | Yes | Yes | Yes |

## Migration path

1. Month 1: repository created; pipeline lint and build running on the public tier; `DOCWRITR/knowledge-base` seed articles converted.
2. Month 2: public site live with Getting Started, general how-to, FAQ; in-app help centre reads the tenant package.
3. Month 3: internal site live; wiki content older than 30 days promoted or archived.
4. Ongoing: export bundles generated from the same builds (Phase 4).

## Open items

- `[to confirm]` Repository name and whether OneDrive remains the master or becomes a mirror.
- `[to confirm]` Docusaurus versus MkDocs; the deciding factor is the team's comfort with Node versus Python tooling.
- `[to confirm]` Whether the in-app help centre fetches a content package at runtime or is deployed with the product.
- `[to confirm]` Search provider (self-hosted index versus hosted service) given in-Kingdom hosting preferences.
