# Workstream 08 task brief

Author: Manus AI  
Prepared: 24 October 2026

## Assigned subject

Create the Measurement definitions and reproducible pricing economics preparation pack for the Saudi workshop SaaS marketing-department blueprint.

## Required deliverables

- `outputs/marketing-department-build-2026-10-24/08-measurement-economics.md`: usable metric dictionary and auditable manual source-of-truth funnel, event, attribution, revenue-recognition, cohort, and economics contract.
- `outputs/marketing-department-build-2026-10-24/08-funnel-register.csv`: header-only blank data-entry template.
- `outputs/marketing-department-build-2026-10-24/08-economics-inputs.json`: explicit input template with unknown operating figures represented by `null`; proposed prices labelled as unapproved hypotheses.
- `outputs/marketing-department-build-2026-10-24/08-economics.py`: standard-library-only calculation utility using `Decimal`, with explicit unavailable/missing-input outcomes.
- Work findings, source notes, command outputs, and actual test logs beginning `08-` in `.work/marketing-department-build-2026-10-24`.

## Core controls

- Do not invent data, LTV, churn, cost, budgets, cohorts, customer outcomes, or validated prices.
- Use the permitted unapproved pricing hypotheses only: Essentials SAR 499/month, Professional SAR 999/month, Network SAR 2,499/month (up to three branches); quote larger bespoke requirements separately. Prices are before applicable VAT; tax review pending. Annual 10% discount is a hypothesis.
- Do not expose or remap the confidential internal pricing guide.
- Use no network, database, dependencies, LLM calls, provider/government/payment calls, services, automation, outreach, publishing, or repository source/config edits.
- Preserve blank intake and data templates as explicitly empty. Test constants are unit-test cases only, never operating results.
- All buyer-facing copy must be bilingual and marked DRAFT pending product/native-language/owner release; this internal measurement artifact does not create buyer-facing copy.

## Completion standard

Preparation can be complete only when definitions, reconciliation process, attribution boundaries, calculation logic, machine-readable templates, and actual local test evidence exist. Activation remains contingent on owner approval, finance/tax review, privacy/consent approval, CRM/payment/accounting source access, and populated real operational data.
