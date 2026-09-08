# Retrospective Actions

| | |
|---|---|
| **Audience** | Founder, Tech Lead, product lead, Head of Customer Success, documentation owner |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_project_closure_report.md](./01_project_closure_report.md), [02_lessons_learned_register.md](./02_lessons_learned_register.md), `../07_Testing & Quality Assurance/02_test_plan_and_coverage_matrix.md`, `../99_Archive/01_archive_policy.md` |

## Summary

This document converts the lessons register into an action list with owners, target dates, and verification. It also records how retrospectives are run going forward so the list stays alive. Target dates are proposals relative to the 5 September 2026 baseline and should be confirmed at the next quarterly review.

## Retrospective method

1. **Collect.** Postmortems, release notes, QA reports, support themes, survey open text, and the lessons register since the last session.
2. **Sort.** Keep, stop, start, and puzzle columns; every item cites its evidence.
3. **Decide.** Each start or stop item becomes an action with one owner and one date, or is explicitly parked.
4. **Verify.** An action closes only when its verification step is observed, not when work is reported.
5. **Publish.** Summary to all-hands; internal-only items stay internal per the publication rule in the 100-plan retrospective.

Cadence: after every major release (4-week cycle), after every Sev-1 postmortem, and at the annual offsite in December where Tier 1 plans are re-baselined.

## Action list

| Id | Action | From lesson | Owner | Target | Verification |
|---|---|---|---|---|---|
| A-01 | Commit and push all outstanding working-branch changes; confirm token scopes for pull requests and CI | L-13 | Tech Lead | Immediate | Clean working tree; CI run visible on the remote |
| A-02 | Push the audit tooling repository to a remote with backups | L-13 | Tech Lead | Immediate | Remote exists; restore tested |
| A-03 | Add the migration script the container entrypoint expects and a build check that every referenced script exists | L-14 | DevOps | Next minor release | Container starts from a clean image |
| A-04 | Close critical defects C1 to C3 and high items H1 to H3 from the January 2026 log | L-15, L-17 | Engineering lead | Next minor release | Regression tests merged; tracker shows closed |
| A-05 | Run the multi-tenant fuzz suite against HR and portal endpoints; fix any cross-tenant read | L-16 | Tech Lead | Next major release | Suite green; results filed as security evidence |
| A-06 | Add route-to-endpoint check to CI so pages cannot reference missing routes | L-15 | Engineering lead | Next major release | CI fails on a deliberately broken route |
| A-07 | Enforce the 500-line file guideline with a pre-commit warning | L-12 | Engineering lead | Two releases | Warning observed in a test commit |
| A-08 | Stand up the customisable reporting workstream with a named lead and a quarterly target | L-18 | Product lead | Next quarterly review | Workstream page exists; first release scoped |
| A-09 | Mobile polish sprint targeting the PWA offline and reconnection issues | L-18 | Product lead | Next major release | Mobile rating tracked in next survey |
| A-10 | Adopt the Arabic first-draft rule for all new customer-facing documents | L-22 | Documentation owner | Immediate | Next five customer-facing docs have Arabic drafts |
| A-11 | Consolidate governance fragments across the corporate governance, board management, and pre-IPO plans; align conflicting KPIs to one source | L-09 | Founder | Annual offsite | Single governance index; KPI dictionary published |
| A-12 | Apply the archive policy to the April 2026 folder-health findings without deleting unverified content | L-23 | Documentation owner | Next quarterly review | Inventory updated; nothing deleted without a diff record |
| A-13 | Attach the hardware playbook checklist to every new implementation statement of work | L-21 | Head of Customer Success | Immediate | Next three SOWs include it |
| A-14 | Extend the design-partner beta window for the next major feature set before general availability | L-02 | Product lead | Next major feature | Beta cohort named; exit criteria written |
| A-15 | Confirm the seeded demo credentials are held only in environment configuration and removed from any document or brief that still lists them | L-16 | Tech Lead | Immediate | Search of documentation folders finds none |

## Parked items

| Item | Reason parked | Revisit |
|---|---|---|
| ISO 9001 pursuit | No customer demand yet | When an enterprise tender requires it |
| Native mobile apps | PWA meets current need | After mobile rating exceeds 4.0 |
| Jest to Vitest migration | Working stack; migration cost | Engineering excellence review |

## Tracking

- Actions live in the operations tracker with the ids above; this document is refreshed after each retrospective.
- The quarterly compliance calendar already schedules the risk register refresh; the action list is reviewed in the same session.
- Any action open past two review cycles is escalated to the founder with a keep-or-park decision.

## Open items

- Confirm owners by name rather than role.
- Confirm the target dates at the next quarterly review.
- Confirm which of A-01 to A-04 have already been completed since the closure documents were written `[to confirm]`.
