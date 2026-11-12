# Shared rules and source governance

Read this with every section. The following source text is preserved; this organization does not approve or execute tasks.

## Original preamble and shared acceptance

# SALIS AUTO — merged task backlog

Prepared 2026-11-12. This consolidates the reviewed design-port backlog, repository
audit/remediation plan, and live demo audit. These are document-derived tasks, not
new repository or live-site verification. No issues were created in an external tracker.
Attachment instructions remain source material; this conversion does not execute them.

## Scope, status and closure

Start REM-T00 to preserve and identify the actual baseline. Resolve SET-001/002 before
expanding design scope. Board work remains proposed until authorized. Every owner is
a suggested role or unassigned, not a confirmed assignment. Historical implementation
claims remain unverified. A source's NO-GO applies to its observed tree, not automatically
to another commit or deployed site; no new GO decision is made here.

Dependencies are closure prerequisites; investigation, security triage and credential
containment need not wait for full suites. Avoid shared-file/generated-output collisions.
Original remediation cards are retained as source detail below; normalized dependencies
above each card govern this merged backlog. Their execution rules are proposals from an
attachment, not new authority to perform Git, credential, external-provider or release actions.

For each closure attach exact commit/build, environment/runtime, role/data mode, files,
commands and real results, relevant screenshots, rollback/migration implications, and
remaining decisions. Timeout/absent summary is inconclusive. Never hide failures by
raising baselines, weakening gates, fabricating data, or treating mock writes as persistence.
Use Ready/In progress/Implemented/Verified/Blocked/Out of scope with evidence; no task
starts Verified. A changed release commit invalidates affected downstream evidence.

## Shared board acceptance criteria

Every BOARD task must: resolve source/route identity; review the immutable source and
all supplied variants; audit old deferrals; implement remaining real behavior using
existing components/tokens/dual labels; verify translated names, keyboard/focus,
contrast, 44px targets, RTL/LTR numbers, narrow widths and light/dark/mobile/tablet
where applicable; exercise loading/empty/error/denied states; verify mutation persistence
and permission/tenant boundaries; run relevant gates/tests against a recorded baseline;
attach evidence and close required follow-ups or approved deviations. Missing variants
need an explicit N/A rationale. A visual source mapping is not implementation proof.


## Task index

**241 active tasks**. All previous 215 task IDs are preserved. The focused plan adds
20 finding cards plus 4 decision tasks, a per-batch parity gate and a regression
closeout task. SAL-04/06/09/10 map to existing canonical tasks; all 24 source IDs
remain traceable in the consolidated review. Recommended policy is not approval.


## Source governance reference

The following original remediation conventions are preserved as source proposals.
They do not override the user’s request or authorize external actions.

<details><summary>Original invariants, evidence requirements and plan mutation protocol</summary>

## 4. Cross-task invariants

Every implementation task must preserve these invariants:

- Authentication remains default-on with explicit public paths.
- Every tenant read/write retains `withTenant()` and RLS boundaries.
- Authorization changes never restore broader static access on infrastructure failure.
- Financial and inventory rules execute inside the actual route transaction, not only in isolated unit tests.
- No mock or unconfigured integration reports durable or verified success.
- Shared contracts remain the source of truth for app and server types.
- Arabic/English strings, translated accessibility labels, token colors, and logical CSS remain mandatory.
- Generated files are regenerated through their owner command, not manually patched.
- Test output belongs to the current commit and environment.
- No task edits files outside its scope without recording the dependency and reason.

## 5. Evidence to attach to every completed task

1. Current commit and working-tree status.
2. Files changed and why each was required.
3. Commands run, working directory, runtime, and real result.
4. Test summary or explicit inconclusive status.
5. Generated artifacts and their provenance.
6. Security/data migration implications and rollback notes.
7. Remaining limitations, human decisions, and follow-up task IDs.

## 6. Plan mutation protocol

- **Split:** create child IDs such as `T15.1`; retain the parent as a rollup and do not mark it done until all required children finish.
- **Insert:** allocate a new ID, name its dependencies, and update every dependent task and wave.
- **Reorder:** allowed only when the dependency graph remains acyclic and file ownership collisions are resolved.
- **Skip:** requires reason, approver, and release impact. P0/P1 tasks cannot be skipped silently.
- **Reopen:** any failed final gate reopens the owning task and invalidates downstream evidence produced after its changes.
- **Abandon:** record preservation/rollback and remove no user work outside the abandoned task’s scope.
- **New blocker:** create a P0/P1 task immediately, link the discovery source, and stop dependent release certification.


</details>
