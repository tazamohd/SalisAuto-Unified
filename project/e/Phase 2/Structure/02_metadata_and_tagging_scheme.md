# Metadata and Tagging Scheme

| | |
|---|---|
| **Audience** | Writers, reviewers, platform configurator, search and AI integration owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_kb_information_architecture.md`, `../Templates/01_article_template.md`, `../../Phase 3/Permissions/02_confidentiality_classes.md`, `../../Phase 4/Admin & Maintenance/02_review_and_update_cadence.md` |

## Summary

Every KB article carries YAML front matter with a fixed set of fields and a set of namespaced tags drawn from controlled vocabularies. The hierarchy in the information architecture says where an article lives; the metadata says who it is for, which screen it belongs to, which regulation it touches, what state it is in, and which language it is written in. Free-text tags are blocked at publish time. The scheme also carries the ownership and review fields required by plan 25 and the confidentiality class required by Phase 3.

## Front matter fields

| Field | Required | Type | Example | Notes |
|---|---|---|---|---|
| `id` | yes | string | `kb.finance.zatca.submit-invoice-phase2` | Node ID; never changes |
| `title_en` | yes | string | `Submit an invoice to ZATCA (Phase 2)` | |
| `title_ar` | yes for published | string | Arabic title | May be empty in draft |
| `type` | yes | enum | `how-to` | `tutorial`, `how-to`, `reference`, `explanation`, `faq`, `runbook`, `release-note` |
| `summary` | yes | string, one sentence | | Shown in search results |
| `owner` | yes | role | `finance-pm` | Role slug, not a person's name |
| `status` | yes | enum | `published` | See lifecycle namespace |
| `version` | yes | semver | `1.0.0` | Bumped on every published change |
| `created` | yes | ISO date | `2026-09-05` | |
| `last_reviewed` | yes | ISO date | | Drives the review cadence |
| `next_review` | yes | ISO date | | Default 90 days after `last_reviewed` |
| `confidentiality` | yes | enum | `public` | `public`, `partner`, `tenant`, `internal`, `restricted` (Phase 3) |
| `roles` | yes | list | `[accountant, finance-manager, owner]` | Roles who can see it; `all` allowed |
| `plan_min` | no | enum | `standard` | Lowest subscription tier where the feature exists: `basic`, `standard`, `premium`, `enterprise` |
| `product_version` | no | string | | Release the article was verified against |
| `sources` | yes | list | `[DOCWRITR/manual/04-finance-invoicing.md]` | Where the facts came from |
| `supersedes` | no | list | | Archived variants merged into this article |
| `source_format`, `converted_on` | no | | | For files converted from Office or HTML |
| `tags` | yes | list | | Namespaced, see below |

## Mandatory tag namespaces

Five namespaces must appear on every article.

| Namespace | Values | Purpose |
|---|---|---|
| `persona:` | `owner`, `general-manager`, `branch-manager`, `service-manager`, `service-advisor`, `lead-technician`, `technician`, `apprentice-technician`, `finance-manager`, `accountant`, `parts-manager`, `inventory-controller`, `purchase-agent`, `warehouse-manager`, `hr-manager`, `receptionist`, `call-center-agent`, `bdc-specialist`, `customer-service-rep`, `assistant`, `compliance-officer`, `qc-inspector`, `marketing-manager`, `fleet-manager`, `data-analyst`, `ai-automation-specialist`, `customer-success-manager`, `franchise-manager`, `system-admin`, `supplier`, `end-customer`, `vip-client`, `developer`, `support-agent` | Intended reader; one or more |
| `surface:` | `dashboard`, `job-card`, `appointments`, `estimates`, `invoice-editor`, `payments`, `customer-detail`, `vehicle-detail`, `inventory`, `purchase-order`, `accounting`, `hr`, `reports`, `marketing`, `compliance-dashboard`, `settings`, `platform-admin`, `customer-portal`, `technician-portal`, `technician-mobile`, `vendor-portal`, `purchase-agent-portal`, `parts-network`, `kiosk`, `api` | Screen or portal where the article is invoked |
| `reg:` | `zatca-phase2`, `vat-15`, `zakat`, `gosi`, `labour-law`, `nitaqat`, `pdpl`, `nca-ecc`, `sama`, `moci`, `hijri`, `none` | Regulatory anchor; `none` is explicit |
| `state:` | `draft`, `in-review`, `published`, `stale-warning`, `deprecated` | Lifecycle; mirrors `status` |
| `lang:` | `en`, `ar`, `bilingual-paired` | Language of this file and whether a pair exists |

## Optional namespaces

| Namespace | Values | Purpose |
|---|---|---|
| `journey:` | `onboarding-day-0`, `onboarding-day-7`, `onboarding-day-30`, `month-end-close`, `ramadan`, `year-end`, `power-user`, `migration` | Links to lifecycle moments and Saudi calendar peaks |
| `area:` | `auth`, `job_card`, `parts`, `invoicing_zatca`, `customer_portal`, `payments`, `reporting`, `mobile_pwa`, `api`, `billing`, `branding` | Mirrors the support ticket product-area taxonomy in plan 81 so tickets and articles join |
| `issue:` | `how_to`, `bug`, `outage`, `feature_request`, `training`, `billing_question`, `cert`, `migration`, `pricing` | Mirrors the support issue-type taxonomy |
| `portal:` | `main`, `customer`, `vip`, `technician-desktop`, `technician-mobile`, `customer-pwa`, `vendor`, `purchase-agent`, `parts-network`, `kiosk` | When an article is portal-specific |
| `module:` | Module slug from the product catalogue | Joins to Product & Module Documentation `[to confirm]` slug list |

## Validation rules

1. Publish is blocked if any mandatory namespace is missing or a value is outside the vocabulary.
2. `state:published` requires `title_ar`, `last_reviewed` within 180 days, and `confidentiality` set.
3. `confidentiality: public` requires `roles: [all]`; `restricted` requires a named owner role and at least one `persona:` in an internal role.
4. `lang:bilingual-paired` requires a sibling file with the same `id` and the other `lang:` value.
5. `sources` must list at least one path under `DOCWRITR`, `_WRITING`, `PROJECT/2`, or a migrated old-archive path.
6. A `reg:` value other than `none` requires the compliance officer as reviewer.

Validation runs in the publishing pipeline (Phase 3) as a front-matter lint step.

## Worked example

```yaml
---
id: kb.finance.zatca.submit-invoice-phase2
title_en: Submit an invoice to ZATCA (Phase 2)
title_ar: "إرسال فاتورة إلى هيئة الزكاة والضريبة والجمارك (المرحلة الثانية)"
type: how-to
summary: Send a finalised invoice to ZATCA and read the clearance result.
owner: finance-pm
status: published
version: 1.2.0
created: 2026-09-05
last_reviewed: 2026-09-05
next_review: 2026-12-04
confidentiality: tenant
roles: [accountant, finance-manager, owner, branch-manager]
plan_min: basic
sources:
  - DOCWRITR/manual/04-finance-invoicing.md
  - DOCWRITR/knowledge-base/how-to-back-office.md
tags:
  - persona:accountant
  - persona:finance-manager
  - surface:invoice-editor
  - surface:compliance-dashboard
  - reg:zatca-phase2
  - reg:vat-15
  - state:published
  - lang:en
  - lang:bilingual-paired
  - area:invoicing_zatca
  - journey:month-end-close
---
```

The article body would note that live submission needs `ZATCA_CSID` and `ZATCA_API_URL` to be configured by an administrator, and that until then the system returns a development result. Values are never written in the article.

## Migration of existing content

| Source | Metadata to add |
|---|---|
| `DOCWRITR/knowledge-base` articles | `type: how-to`, `persona:` from the front-office or back-office split, `surface:` from the menu path, `reg:` where ZATCA or VAT appears |
| `DOCWRITR/manual` chapters | `type: reference` or `tutorial`; `roles:` from the chapter's "For" column |
| `DOCWRITR/training` tracks | Not KB articles; the learning centre uses its own catalogue but links by `id` |
| Old archive role guides (`08_User_Guides`) | `persona:` from the folder name; `confidentiality` reviewed individually |

## Open items

- `[to confirm]` Module slug list for the `module:` namespace.
- `[to confirm]` Whether `plan_min` values should follow the fact sheet tiers (Basic, Standard, Premium, Enterprise) or the `DOCWRITR` manual's plan names (STARTER, PRO, ENTERPRISE); the sources disagree and this document uses the fact sheet.
- `[to confirm]` Role slugs: the live RBAC matrix (2026-08-30) enforces 14 roles and the manual lists 6 app roles, while the product catalogue describes 24 professional roles; the `persona:` vocabulary uses the 24-role catalogue.
