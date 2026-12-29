# ADR-012: Should payroll posting be an approval against a ceiling? (DF-005)

**Status:** NORMATIVE · **Owner:** Product owner · **Date:** 2026-09-25

**Decision status:** PARTLY DECIDED. On 28 December 2026 the product owner decided the single-owner case below. The choice between options A to D has not been put to them as such; this record still only sets those out.

## Decided: a workshop with one owner and no HR account (28 December 2026)

Asked who posts payroll in a workshop with one owner and no HR account, the product owner answered: let the owner post it.

What the code does since then:

- Posting needs `hr:a`, the run's cost within the poster's ceiling, and a person who neither created the run nor ever edited it or its lines. This came with the staging retest work of 28 December 2026.
- **One exception.** An owner may post a run they prepared when no other account in the organization could: no second owner, no HR account, and no staff role that the organization has given `hr:a` and that may read salaries. Only accounts that are active, not deleted and not expired count.
- **Known limit.** An active HR account closes the exception even when it could not post the run itself: the run is above HR's ceiling of SAR 15,000, the organization has taken `hr:a` from the role, or HR is confined to one branch. For a run above the ceiling, HR prepares it and the owner posts it. In the other two cases the owner gives HR its access back or suspends the unused account.
- The exception ends by itself as soon as such an account is active. It is never open to a role other than owner.
- It leaves a trace. The `post` audit entry carries `soleOwner: true` and says why. No reason is asked for on screen.

The table and options below were written on 25 September 2026 and describe the code of that date. Posting has since also gained its ledger entry.

## Context

DF-005 in [`DOCUMENTATION_FINDINGS.json`](../../project-control/DOCUMENTATION_FINDINGS.json) found that the approval inbox carried estimates only. It was resolved for requisitions, purchase orders and insurance claims. Payroll runs were left out deliberately, with a *remaining* note: whether posting payroll is an approval is a product decision. This ADR is where that decision is made.

What the code does today:

| Fact | Where |
|---|---|
| `POST /payroll/runs/:id/post` moves a draft run to `posted` and freezes its totals from the lines. It is gated on `hr:e`, which the header describes as "an edit of the run, not an approval against a ceiling". | [`routes/payroll.ts`](../../server/src/routes/payroll.ts) |
| The segregation-of-duties table declares the pair **"Create employee" / "Approve payroll run"**. It is **not enforced**: `security/sod.ts` lists both activities as unobservable. The reasons it gives ("HR has no server-side entity yet", "payroll has no route yet") are stale. Both an employee writer and the post route now exist. | [`rbac.ts`](../../packages/contract/src/rbac.ts) `SOD`; `server/src/security/sod.ts` `UNOBSERVABLE` |
| The `hr` role holds `hr:vcedax`. It can create an employee, add that employee's payroll line, and post the run. Nothing requires a second person at any point. | [`rbac.ts`](../../packages/contract/src/rbac.ts), the `hr` module row |
| The `hr` role's approval ceiling is SAR 15,000. | [`rbac.ts`](../../packages/contract/src/rbac.ts) `ROLE_META` |
| Posting a run writes **no journal entry**. DF-001's resolution names payroll as the event that still does not reach the ledger. | [`DOCUMENTATION_FINDINGS.json`](../../project-control/DOCUMENTATION_FINDINGS.json) DF-001 |
| The approvals queue is tested to carry **no payroll row**, so that its absence stays a decision. | [`approvals-queue.test.ts`](../../server/tests/approvals-queue.test.ts), *"carries no payroll row, because posting a run is not an approval"* |
| The run lifecycle is `draft → posted`. Posted is final. | `PAYROLL_RUN_STATUS_TRANSITIONS` in `packages/contract/src/entities/hr.ts` |

The risk is not a large payroll. Payroll is always large. The risk is **one person creating a payee and paying them**. The declared SoD pair names exactly that risk, and it is the control that is missing.

## Options

### A. Keep the current behaviour

Posting stays an `hr:e` edit. There is no ceiling and no second person.

- Nothing changes.
- The declared SoD pair stays declared but unenforced. The "ghost employee" risk stays open.

### B. Approval against a ceiling

Posting becomes `submitted → approved/posted`. It is gated on `hr:a` plus the approver's ceiling against the run's net total, and payroll becomes an approvals-queue source.

- This reuses the mechanism estimates, requisitions and purchase orders already use.
- Nearly every monthly run exceeds the `hr` ceiling of SAR 15,000. So nearly every run escalates to the owner, and the ceiling becomes a formality rather than a control.
- It needs new states in `PAYROLL_RUN_STATUS_TRANSITIONS`, a migration for the approval columns, a new approve route, and a queue source. The approvals-queue test flips from "no payroll row" to "a payroll row".

### C. Segregation of duties, no ceiling (recommended)

Posting stays a single action, gated on `hr:a`, with one added check: **the poster must not be the person who prepared the run**. That covers creating the run, adding or editing its lines, and creating any employee on it within the period. This is the declared SoD pair, enforced through `requireSodClear` in the same way as the QC and stock-adjustment pairs.

- It closes the ghost-employee risk directly.
- It escalates nothing that does not need escalating.
- It needs no new states. The lifecycle stays `draft → posted`.
- A single-user organization cannot satisfy it. The exception must be explicit and recorded: an owner-only override, audited with a mandatory reason. It must not happen silently.
- The approvals-queue test stays as it is, because this is still not a ceiling approval.

### D. Approve only on variance

Posting needs a second person only when the run's net total, or any employee's net, moves more than a threshold away from the last posted run.

- Very little friction in a normal month.
- The threshold is a business number with no source in this workspace (`RESEARCH_REQUIRED`). The first month has no baseline. A ghost employee added at a small salary can stay under any reasonable threshold.

## Recommendation

**Choose C, and post payroll to the ledger at the same moment.**

- Enforce "Create employee / Approve payroll run" in `security/sod.ts`. Remove both from `UNOBSERVABLE`. Record the preparer activities (run create, line create and edit, employee create) as observable signatures, and gate posting on `hr:a` plus `requireSodClear`.
- Post the payroll journal entry (salaries expense against payroll payable) inside the posting transaction. That closes DF-001's remaining gap. A posted run that never reaches the ledger is the larger present defect.
- Document the single-user exception as an owner override with a reason, audited.

## Consequences

- **If C is chosen:** `hr` users who post their own runs today will be refused with 403 by the SoD check, until a second person posts or the owner overrides. Organizations need to know this before it ships.
- **If B is chosen:** `PAYROLL_RUN_STATUS_TRANSITIONS` gains states. That table belongs to the money-lifecycle owner, and changing it changes the lifecycle guard every payroll route consults.
- **Under every option:** the stale reasons in `security/sod.ts` `UNOBSERVABLE` should be corrected, because they currently say the reason for non-enforcement is that the routes do not exist.

## Follow-up

- The product owner decides between A, B, C and D and changes the decision status above to ACCEPTED.
- Payroll ledger posting (DF-001) goes to the owner of the accounting domain, whatever is decided here.
- The integrator reserves any migration number the chosen option needs.

## Evidence

- [`routes/payroll.ts`](../../server/src/routes/payroll.ts): the post route and its header.
- [`rbac.ts`](../../packages/contract/src/rbac.ts): `SOD`, `ROLE_META`, and the `hr` module grants.
- [`approvals-queue.test.ts`](../../server/tests/approvals-queue.test.ts): the pinned absence of a payroll row.
- [`DOCUMENTATION_FINDINGS.json`](../../project-control/DOCUMENTATION_FINDINGS.json): DF-001 and DF-005, with their remaining notes.
