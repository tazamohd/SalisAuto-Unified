# Testing and Release Checklist

| | |
|---|---|
| **Audience** | Engineers preparing a change for merge and release |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_module_development_guide.md`, `../../07_Quality_Assurance_and_Testing/`, `../../08_Deployment_Maintenance_DevOps/` |

## Summary

What to test, how much, and the gates a change passes before it reaches a tenant. The coverage target is 80 percent, but coverage is the floor rather than the goal: the goal is that the failure modes that would hurt a customer are covered.

## Test layers

| Layer | Covers | Written by |
|---|---|---|
| Unit | Pure functions, calculations, transforms, validation schemas | The engineer, alongside the code |
| Integration | Storage layer against a real database, routes end to end, permission and tenancy enforcement | The engineer |
| End to end | Critical user journeys through the interface | Shared, maintained deliberately |
| Visual regression | Interface-heavy surfaces at defined breakpoints, both locales | Where the surface warrants it |

## What must be tested

Some things are not optional, because the cost of a failure is not proportional to the size of the change.

| Area | Required coverage |
|---|---|
| Tenant isolation | A request from tenant A cannot read or write tenant B's records, at the storage layer and through the route |
| Permissions | Each role's read and write access asserted, including the negative cases |
| Financial calculation | VAT at 15 percent, totals, refunds, rounding |
| Status transitions | Legal transitions succeed, illegal ones return a conflict |
| Validation | Each schema rejects what it should, with field-level errors |
| Compliance path | Invoice validation, QR generation, clearance submission, and their failure handling |
| Arabic and right-to-left | Layout mirrors, text renders, formatters produce correct output |

## Critical journeys for end-to-end coverage

1. Sign in, create a customer and vehicle, open a job card.
2. Estimate created, sent, approved, work recorded, quality control passed.
3. Invoice generated with VAT, validated, cleared, paid.
4. Part requested from a job, reserved from stock, consumed, stock decremented.
5. Technician clocks on and off from mobile; timesheet reflects it.
6. Customer opens the portal, views progress, approves an estimate.

## Coverage

The minimum is 80 percent. Two cautions apply. First, coverage of code is not coverage of behaviour: a test that executes a line without asserting anything useful raises the number and lowers the value. Second, visual regression supplements coverage for interface-heavy work but does not substitute for it.

## Pre-merge checklist

| Check | Requirement |
|---|---|
| Type check | Zero errors; that is the build target |
| Lint and format | Repository tooling applied |
| Tests | New behaviour covered; suite green |
| Coverage | At or above 80 percent, not reduced by this change |
| Migration | Present if the schema changed |
| Tenancy | Isolation asserted for any new data access |
| Permissions | Role requirements declared and tested |
| Secrets | None in the diff, including fixtures and comments |
| Debug statements | None |
| Localisation | No hard-coded user-visible strings; Arabic layout checked |
| Documentation | Endpoint documentation and manual section updated |
| File size | Nothing pushed past the working ceiling; extract instead |

## Review

Every change is reviewed. Security-sensitive areas get a security-focused review in addition: authentication and authorisation, user input handling, database queries, file operations, external calls, cryptography, and anything touching payment or financial records.

Review severity follows the standard scale. Critical findings block the merge. High findings should be fixed before merge. Medium and low are recorded and addressed by judgement.

## Release gate

| Gate | Requirement |
|---|---|
| Continuous integration green | All checks passing on the merge commit |
| Migration tested | Applied and reversed against a copy of production-shaped data |
| Rollback plan | Written, and possible. A change that cannot be rolled back needs a stronger justification |
| Guardrail metrics identified | What would tell us to stop |
| Announcement | Where the change affects a customer-visible workflow |

## Rollout

Progressive rather than all at once: a small canary first, then widening steps with monitoring between, then full. Any guardrail breach stops the rollout immediately rather than being weighed against the primary metric. Guardrails are clearance success rate, invoice accuracy, error rate, page load, support ticket volume, and tenant isolation, which is never tradeable.

## After release

Watch the guardrails for the first day, check the support ticket theme for the affected flow at the end of the week, and record what the change actually did against what it was expected to do. A release nobody measured teaches nothing.

## Open items

- Confirm the current continuous integration configuration and which checks are blocking `[to confirm]`.
- Confirm whether a production-shaped dataset is available for migration testing `[to confirm]`.
