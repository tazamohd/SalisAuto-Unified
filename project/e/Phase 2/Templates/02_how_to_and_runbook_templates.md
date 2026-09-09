# How-To and Runbook Templates

| | |
|---|---|
| **Audience** | Writers, support agents, engineers on call, operations owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_article_template.md`, `03_faq_and_release_note_templates.md`, `../Structure/02_metadata_and_tagging_scheme.md`, `../../Phase 3/Permissions/02_confidentiality_classes.md` |

## Summary

How-to articles are the bulk of the customer-facing KB: the `DOCWRITR` seed already has 66 of them (32 front office, 34 back office and technician) in a consistent shape. Runbooks are the internal equivalent for operations: what to do when a specific alert or scenario occurs. Both are task-oriented and numbered, but a runbook adds detection, diagnosis, mitigation, and communication sections and is always internal or restricted. This document fixes both templates and the rules for converting the seed articles.

## How-to template

```markdown
---
id: kb.<category>.<subarea>.<task>
title_en: How to <task>
title_ar: <Arabic title>
type: how-to
summary: <One sentence: outcome of the task.>
owner: <role-slug>
status: draft
version: 0.1.0
created: YYYY-MM-DD
last_reviewed: YYYY-MM-DD
next_review: YYYY-MM-DD
confidentiality: <public | tenant>
roles: [<role-slugs>]
plan_min: <tier>
sources:
  - DOCWRITR/knowledge-base/<file>.md
tags:
  - persona:<value>
  - surface:<value>
  - reg:<value or none>
  - state:draft
  - lang:en
---

# How to <task>

_When you would do this:_ <one line>.

## Before you begin
- Role: <role(s)>. Plan: <tier or any>.
- Needs: <integration or setting by name, or "nothing extra">.

## Steps
1. Go to **<Menu> > <Screen>**.
2. Click **<Button>**.
3. <Action>. The system <expected result>.
4. ...

## Verify
<What the reader sees when it worked: status changes to **Sent**; a tracking link appears.>

## If something goes wrong
- **<Symptom>** — <cause>. <fix or link to FAQ node>.

## See also
- <Manual chapter>
- <Related how-to node IDs>
```

### How-to rules

1. One task, one outcome, one article. "Create and send an estimate" is two articles.
2. Three to ten steps. More than ten means split or promote to a tutorial.
3. Each step starts with a verb and names one UI element in bold.
4. State the expected result whenever the system responds visibly.
5. "Before you begin" always names role and plan; where a feature needs an integration key (SMS, WhatsApp, email, OpenAI, ZATCA credentials, online card payment), say so and name the setting, never the value.
6. "Verify" is mandatory; "If something goes wrong" is optional but preferred for tasks that commonly fail (ZATCA submission, payments, notifications).
7. Titles begin with "How to" in English; Arabic titles follow the Arabic imperative convention agreed with the translator `[to confirm]`.

### Converting the seed articles

The seed articles already use the shape: heading, "When you'd do this", numbered steps, tip or see-also. Conversion steps:

1. Split each seed file into one file per `## How to` heading.
2. Assign `id` from the category tree (front office maps mostly to `kb.start`, `kb.ops`, `kb.finance`; back office to `kb.parts`, `kb.finance`, `kb.people`, `kb.growth`, `kb.admin`; technician mobile to `kb.ops` with `portal:technician-mobile`).
3. Move the seed's tip into "See also" or "Verify" as appropriate.
4. Add "Before you begin" from the manual chapter's role and plan notes.
5. Tag `reg:` for the ZATCA, VAT, and payroll (GOSI) articles.

| Seed group | Count | Example titles |
|---|---|---|
| Sign-in, language, theme, search | 6 | Log in; switch language and use Arabic (RTL); find anything with global search |
| Customers and vehicles | 4 | Add a vehicle with VIN decode; view a customer's history |
| Appointments and check-in | 5 | Book, confirm, reschedule, cancel or no-show, check in |
| Estimates and job cards | 8 | Convert an estimate to a job card; assign a technician; share a live tracking link or QR |
| Invoices, payments, gate pass, reminders | 9 | Create an invoice from a job card; record a payment; issue a gate pass on a paid invoice; request a review |
| Inventory and purchasing | 9 | Acknowledge a stock alert; receive a delivery; set up an auto-reorder rule |
| Finance and accounting | 6 | Run an AR aging report; submit an invoice to ZATCA; read the VAT summary |
| HR | 5 | Approve a leave request; run payroll; review technician performance |
| Reports and BI | 3 | Build and export a custom report; save a reusable KPI report |
| Admin and settings | 5 | Add a user and assign a role; enable two-factor authentication; back up your data |
| Technician mobile | 6 | Clock in with GPS and Face ID; document work with photos; request parts for a job |

## Runbook template (internal)

```markdown
---
id: rb.<system>.<scenario>
title_en: Runbook — <alert or scenario>
type: runbook
summary: <One sentence.>
owner: <engineering role>
status: published
version: 1.0.0
created: YYYY-MM-DD
last_reviewed: YYYY-MM-DD
next_review: YYYY-MM-DD
confidentiality: internal
roles: [system-admin, developer, support-agent]
sources:
  - DOCWRITR/DEPLOYMENT.md
tags:
  - persona:developer
  - surface:api
  - reg:<value or none>
  - state:published
  - lang:en
---

# Runbook — <alert or scenario>

## Symptoms
<What the user or monitor sees.>

## Detection
<Alert name, dashboard, health check endpoint.>

## Immediate response (first 5 minutes)
1. Acknowledge; declare severity (Sev-1: tenant cannot operate; Sev-2: major workflow broken with workaround; Sev-3: minor; Sev-4: cosmetic).
2. <Contain.>

## Diagnosis
1. <Check, expected output.>

## Mitigation
1. <Action.>

## Verification
<How to prove it is fixed.>

## Communication
<Status page, affected tenants, support macro to use.>

## Postmortem
<Required if Sev-1 or Sev-2; link when written.>

## Last incidents using this runbook
| Date | Incident | Outcome |
```

### Runbook rules

1. Always `confidentiality: internal` or `restricted`; runbooks reveal operational detail.
2. Reference configuration by environment variable name (`DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `ZATCA_CSID`) and never paste values or connection strings.
3. First-five-minutes steps must be executable without reading further.
4. Every runbook links to its monitoring source (Uptime Kuma in the Compose production stack; health checks per `DOCWRITR/DEPLOYMENT.md`).
5. Initial runbook set from plan 25: deploy to staging, deploy to production, hotfix, rollback, ZATCA failure, database restore drill, Sev-1 incident declaration, postmortem authoring.

## Open items

- `[to confirm]` Arabic imperative title convention for how-to articles.
- `[to confirm]` Whether runbooks live in the KB repository or the engineering repository with the KB holding only an index.
