# CC-11 — Step-level service templates (design only)

Status: **proposed, awaiting approval.** No code, schema or migration has been
written for this. Everything below is a plan.

Scope: let a reusable service package carry an ordered list of *work steps*,
copy those steps onto a job card when the package is used, and track each
step's execution:

- who did it (lead and assistant technician);
- how far it got (partial completion);
- what happened when it could not be done as planned (retry or skip, each
  behind an approval).

Base: branch `task/CC-11` at `8cd4fe27`. The migrations on this base run
through `server/drizzle/0103_document_expiry_alerts.sql`, and the CC-01 job
timer is present. Every file path, table name and line of behaviour cited below
was checked with `grep`/`sed` on that base.

---

## 1. What exists today (verified)

### 1.1 Canned jobs are already "the service template"

- **Tables.** `canned_jobs` and `canned_job_lines` were created in
  `server/drizzle/0020_canned_jobs.sql` and are declared in
  `server/src/db/schema.ts` as `cannedJobs` and `cannedJobLines`.
- **Shape.** A canned job is a priced bundle of lines with the same shape as
  `estimate_lines`. `price_halalas` and `line_count` are stored, computed at
  write time by `computeInvoiceTotals` (`@salis/contract/rules`).
- **Routes**, in `server/src/routes/canned-jobs.ts`, all gated on the
  `estimates` module (`c` / `e` / `v`):
  - `POST /canned-jobs`
  - `PATCH /canned-jobs/:id`. A `lines` array replaces all existing lines
    (delete then insert) and reprices the job, under an optimistic `version`
    guard.
  - `GET /canned-jobs/:id/lines`
- **Contract.** `packages/contract/src/entities/cannedJob.ts` defines
  `cannedJobCreate`, `cannedJobUpdate` and `cannedJobRow`. `lines` is
  `z.array(estimateLine).min(1).max(50)`.
- **Not separate tables, by recorded decision.**
  `server/src/routes/workshop-ops/service-templates.ts` and
  `packages/contract/src/entities/workshop-ops.ts` both state that *service
  templates ARE `canned_jobs`*, and that a second `service_templates` table
  would be "two answers to one question". This design keeps to that: steps hang
  off `canned_jobs`, and there is no `service_templates` table.
- **No usage tracking.** `service-templates/summary` returns
  `usageTracked: false`. Applying a package is client-only:
  `applyCannedJob()` in `app/src/screens/workshop/WorkshopEstimate.tsx` copies
  lines into `PATCH /estimates/:id` and leaves no back-reference.
- **RLS.** Both tables carry `p_tenant`, `r_branch` (where
  `branch_id IS NULL` means shared across the tenant's branches) and a flat
  `r_self` deny, written in 0020's bare `app_scope()` form. New migrations must
  use the wrapped `(SELECT app_*())` form, as in
  `server/drizzle/0094_job_timer.sql`. `tests/rls-initplan.test.ts` enforces
  this (see `server/drizzle/0086_rls_initplan_new_tables.sql`).
- **Canned-job provenance stops at the estimate.** CC-07
  (`server/drizzle/0095_commissions.sql`) added `invoice_lines.canned_job_id`,
  and `canned_job`-scoped `commission_rules` match on it
  (`server/src/modules/commissions/commissions.service.ts`). `invoiceLine` in
  `packages/contract/src/entities/invoice.ts` accepts `cannedJobId`, and
  `server/src/routes/invoices.ts` writes it. **But `estimate_lines` has no such
  column**, and `estimateLine` has no such field. A package applied on an
  estimate therefore loses its provenance before the invoice exists, unless the
  client re-sends it. §6.1 and §8 (0108) close this.
- **Unchanged by recent work.** `git diff 5b4846a1 8cd4fe27` shows no change to
  `canned-jobs.ts`, `cannedJob.ts`, `approvals.ts`, `sod.ts` or
  `service-templates.ts`. On this base, `workshop.ts` gained only the CC-09
  check-in policy gate and the CC-07 `accrueDeliveredForJob` hook.

### 1.2 The job card side

- **One technician only.** `job_cards` has a single `assigned_tech_id` (a
  `technicians.id`). It has no assistant technician and no step columns.
- **Stage machine.** `POST /jobs/:id/transition` in
  `server/src/routes/workshop.ts` runs it, using `checkStageTransition` and
  `jobStage` from `packages/contract/src/entities/jobCard.ts`.
  `POST /jobs/:id/assign` sets the single technician.
- **QC independence has two layers:**
  - `checkQcIndependence` compares a single `performedByUserId`, resolved from
    `assigned_tech_id` through `technicians.user_id`.
  - `requireSodClear` (`server/src/security/sod.ts`) reads the audit trail via
    `readHistory(tx, 'job_card', jobId)`. That function filters on `entity` and
    `entityId`. Today only `job_card` / `transition` rows that touch the
    `repair` stage count as evidence of "Perform repair".
- **Assistants cannot see the job.** `job_cards.r_own` was last redefined in
  `server/drizzle/0014_customer_id_link.sql`, after
  `0002_own_scope_tech.sql`. No later migration through 0103 touches it. It
  admits only `created_by = app_user()` or
  `assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = app_user())`.
  So **an own-scoped assistant technician cannot see the job card.** Later
  tables inherit this, for example `0101_gate_passes.sql`, which narrows
  through `(SELECT id FROM job_cards)`.
- **No labour hours yet.** `server/src/routes/technician-leaderboard.ts` leaves
  out "efficiency" because nothing recorded estimated versus actual labour.
  CC-01 now records actual time (§6.2). Estimated time is still missing, and
  this design adds it.

### 1.3 Estimates: two facts that shape the design

- **`PATCH /estimates/:id` replaces lines** by delete then insert
  (`server/src/routes/estimates.ts`, the `parsed.data.lines` branch), giving
  every line a new ULID. **`estimate_lines.id` is not stable**, so a step must
  not hold a foreign key to an estimate line, because that reference would
  dangle after the next edit. The same is true of `canned_job_lines.id`.
- **The job card link is set at creation only.** `estimates.job_card_id` is set
  only by `POST /estimates` (`jobCardId: input.jobCardId ?? null`).
  `estimateUpdate` (`packages/contract/src/entities/estimate.ts`) accepts
  `jobCardId` because it is `estimateCreate.partial()`, but the PATCH route
  never writes it. In practice, an estimate created without a job card is never
  linked to one later.

### 1.4 The CC-01 job timer (present on this base)

- **Migration.** `server/drizzle/0094_job_timer.sql` creates four tables:
  - `job_time_entries`: one live timer per technician, enforced by the partial
    unique index `job_time_entries_one_live_idx`. Status is
    `running | paused | stopped`, alongside `paused_minutes` and
    `net_minutes`.
  - `job_pauses`: each pause carries a reason, with status
    `auto | pending | approved | rejected`.
  - `job_pause_reasons`: the pause-reason catalog.
  - `job_timer_settings`: holds `require_open_shift`.
- **Schema.** `jobTimeEntries` and its siblings are in `server/src/db/schema.ts`.
- **Contract.** `packages/contract/src/entities/job-timer.ts` holds the
  entities. `packages/contract/src/rules/job-timer.ts` holds
  `elapsedWholeMinutes`, `jobNetMinutes` and `JOB_TIMER_SETTINGS_DEFAULTS`.
- **Routes**, in `server/src/routes/job-timer.ts`:
  `/job-timer/{current,reasons,settings,start,pause,resume,stop}`, plus
  `/job-timer/pauses/{pending,:id/approve,:id/reject}`. They are gated on the
  `timeclock` module (`v` / `c` / `a`).
- **Behaviour that matters here:**
  - **The server clock is the only clock.** Start, pause, resume and stop take
    no time from the client.
  - **`POST /job-timer/start` refuses a technician who is not
    `job_cards.assigned_tech_id`**, with the message "That job is not assigned
    to you." Today, an assistant cannot time their own labour on someone else's
    job.
  - When `require_open_shift` is set (the default), start also requires an
    open `time_clock_entries` shift.
  - Timer audit rows go under `entity = 'job_time_entry'`, not `job_card`, so
    they are invisible to the SoD history read.
  - In `app/src/data/rbac.ts`, `timeclock` grants `a` only to `owner` (and
    `test`). Approving pauses is therefore owner-only today. `manager` holds
    `vcex`, with no `a`.

### 1.5 Neighbouring patterns this design reuses

| Pattern | Where | Reused for |
|---|---|---|
| Template copied onto the working record | `checklist_templates` → `vehicle_checklists` (`server/src/routes/workshop-ops/vehicle-checklists.ts`) | Steps are snapshotted onto the job |
| One-live-row partial unique index | `job_time_entries_one_live_idx` (0094), `time_clock_entries_one_open_idx` (0039) | One open attempt per step |
| Approval that changes what is counted, never overwrites history | `job_pauses` `pending → approved/rejected` (0094) | Skip/retry requests |
| Server stamps all times with `now()` | `job-timer.ts`, `time-clock.ts` | Attempt start/end |
| Approval with submitter ≠ approver | `requireDifferentApprover` (`server/src/security/permissions.ts`), queue in `server/src/routes/approvals.ts` | Skip/retry decision |
| SoD over the audit trail | `SIGNATURES` in `server/src/security/sod.ts` | Step completions count as repair evidence |

---

## 2. Data model

There are two layers, mirroring how lines already work:

1. **Template:** `canned_job_steps`, owned by a canned job.
2. **Execution:**
   - `job_card_steps`: the snapshot copied onto a job;
   - `job_card_step_attempts`: each try at a step;
   - `job_card_step_requests`: pending skip and retry approvals.

All four use the universal `tenant` columns, the `bump_version` trigger and
`timestamptz` timestamps. **None has a money column.** Steps carry labour
*time*, never price. Price stays on lines, so nothing here can move an estimate
or invoice total.

### 2.1 `canned_job_steps` (template)

| Column | Type | Notes |
|---|---|---|
| `canned_job_id` | varchar(26) not null | Composite FK `(org_id, canned_job_id)` → `canned_jobs (org_id, id)` |
| `seq` | integer not null | Unique per `(org_id, canned_job_id, seq)` where `deleted_at is null` |
| `title` / `title_ar` | varchar(200) | `title_ar` is nullable, like `name_ar` |
| `instructions` / `instructions_ar` | text | Nullable |
| `standard_minutes` | integer | Nullable, CHECK `> 0`. The estimated time CC-01 lacks (§6.2). Never priced |
| `requires_assistant` | boolean not null default false | |
| `skill_tag` | varchar(64) | Nullable. Advisory match to `technicians.specialty`, never enforced |
| `skippable` | boolean not null default true | `false` means a skip is refused outright, even with approval |
| `line_sort` | integer | Nullable. The `sort` of the `canned_job_lines` row this step delivers. Line ids are replaced on every PATCH (§1.3); `sort` is the only stable handle |
| `progress_mode` | varchar(12) not null default `'binary'` | `'binary'` or `'percent'` (§4) |

Writes reuse the existing `PATCH /canned-jobs/:id`:

- It gains an optional `steps` array with the same full-replace semantics as
  `lines`, in the same transaction and under the same `version` guard.
- `canned_jobs.step_count` is stored at write time, as `line_count` is.

Contract:

- Add `cannedJobStep` to `packages/contract/src/entities/cannedJob.ts`.
- Add `steps: z.array(cannedJobStep).max(40).optional()` to create and update.
- Zero steps stays valid, so every existing canned job is unaffected.

RLS:

- Policies: `p_tenant`, `r_branch`, `r_self` (flat deny) and `r_external`
  (deny), all in the wrapped form.
- `r_self` stays a flat deny, even though `canned_jobs` itself admits
  `customer_visible` packages to customers. Step instructions are internal
  workshop know-how.

### 2.2 `job_card_steps` (the plan on one job)

| Column | Type | Notes |
|---|---|---|
| `job_card_id` | varchar(26) not null | Composite FK → `job_cards (org_id, id)` |
| `job_code` | varchar(32) not null | Denormalised at creation, as `job_time_entries.job_code` is. Used by `GET /me/steps` (§3) |
| `source_canned_job_id` / `source_step_id` | varchar(26) | Nullable. Provenance only, never joined for behaviour. Null for an ad-hoc step |
| `estimate_id` | varchar(26) | Nullable. The estimate the package was applied to |
| `billed` | boolean not null default false | True when the step delivers a priced line. **No FK to `estimate_lines`**, because line ids are not stable (§1.3) |
| `billed_line_description` | varchar(300) | Snapshot of the line's text, for the advisor when a billed step is skipped |
| `seq` | integer not null | Unique per job among live rows |
| `title`, `title_ar`, `instructions`, `instructions_ar`, `standard_minutes`, `requires_assistant`, `skippable`, `progress_mode` | copied | **Snapshot**: a later template edit never rewrites a job in progress |
| `status` | varchar(16) not null default `'pending'` | See §2.4 |
| `progress_pct` | smallint not null default 0 | CHECK `0..100`. Copied from the latest attempt |
| `lead_tech_id` / `assistant_tech_id` | varchar(26) | Nullable. Composite FK → `technicians (org_id, id)`, via the existing migration-only `technicians_org_id_key`. CHECK: the assistant is distinct from the lead |
| `attempt_count` | integer not null default 0 | Stored at write time |
| `actual_minutes` | integer | Nullable. Summed from linked `job_time_entries.net_minutes` (§6.2) |
| `completed_at` / `completed_by` | timestamptz / varchar(26) | CHECK: set exactly when `status = 'done'` |
| `skipped_at` / `skip_request_id` | timestamptz / varchar(26) | CHECK: set exactly when `status = 'skipped'` |

`job_cards` also gets stored `step_count` and `steps_done`, so the board can
show "3 / 7" without a join.

### 2.3 `job_card_step_attempts`

| Column | Type | Notes |
|---|---|---|
| `job_card_step_id`, `job_card_id` | varchar(26) not null | `job_card_id` is denormalised for RLS and audit |
| `attempt_no` | integer not null | 1-based, unique per step |
| `lead_tech_id` / `assistant_tech_id` | varchar(26) | Who actually worked *this* attempt |
| `started_at` / `ended_at` | timestamptz | Server `now()`. `ended_at` is null while open |
| `outcome` | varchar(16) | Null while open. Otherwise `done`, `partial`, `failed` or `abandoned` |
| `progress_pct` | smallint not null default 0 | CHECK `0..100` |
| `note` | text | Required (CHECK) when `outcome in ('partial','failed')` |
| `retry_request_id` | varchar(26) | The approval that allowed this attempt. Required when the previous attempt `failed`. The writer enforces it; a trigger is the backstop |

There is a partial unique index allowing one open attempt per step:
`(org_id, job_card_step_id) WHERE ended_at IS NULL AND deleted_at IS NULL`.
This uses the 0094 technique, so two tablets cannot start the same step.

### 2.4 Step status machine

```
pending ──start──▶ in_progress ──finish(done)────▶ done
   │                   │  └─finish(partial)──▶ paused ──start──▶ in_progress
   │                   └─finish(failed)──▶ failed ──retry (approved)──▶ in_progress
   └──────────── skip (approved) ──────────▶ skipped
paused / failed ──skip (approved)──▶ skipped
```

- `done` and `skipped` are terminal.
- The status table lives in `packages/contract` as
  `JOB_STEP_STATUS_TRANSITIONS`, the same style as
  `JOB_TIMER_STATUS_TRANSITIONS`. The server asserts it with the existing
  `assertTransition` (`server/src/writers`).
- **A step `paused` is not a timer `paused`.**
  - A paused **step** means the work stopped part-way, with progress recorded,
    and will be resumed.
  - A paused **timer** (`job_pauses`) means the technician stepped away for
    prayer, a break or waiting on parts. The step stays `in_progress` while
    that happens.
  - The UI labels must keep the two apart, with separate `t()` keys.

### 2.5 `job_card_step_requests`

| Column | Type | Notes |
|---|---|---|
| `job_card_step_id`, `job_card_id` | varchar(26) not null | |
| `kind` | varchar(8) not null | `skip` or `retry` |
| `reason` | text not null | CHECK: length ≥ 3 |
| `status` | varchar(12) not null default `'pending'` | `pending`, `approved`, `rejected` or `withdrawn` |
| `requested_by` | varchar(26) not null | |
| `decided_by` / `decided_at` / `decision_note` | | Set exactly when the request is decided. The CHECK pair follows `job_pauses_approved_chk` and `job_pauses_rejected_chk` |

A partial unique index allows at most one `pending` request per step.

---

## 3. Assistant technician

**Decision: assistants are modelled per step, not per job.** An assistant is
usually needed for one or two steps, such as a gearbox drop or an alignment
hand-off. "Who helped on this job" is then derived as the distinct
`assistant_tech_id` values over the job's attempts.

1. **Lead defaults to the job's technician.** `lead_tech_id` defaults to
   `job_cards.assigned_tech_id` and can be changed per step. The technician is
   looked up under the caller's RLS, the way `POST /jobs/:id/assign` does it, so
   a technician from another org returns 404.
2. **The assistant is checked at finish, not at start.** If `requires_assistant`
   is set, finishing an attempt `done` without an assistant is a
   `ruleViolated`. Starting without one is allowed, because the assistant may
   join part-way.
3. **The attempt row is the record of who worked.** The step row only says who
   was *planned*.
4. **QC independence must cover assistants.**
   - Step actions write their audit rows under `entity: 'job_card'` and
     `entityId: job_card_id`, with `action: 'step_complete'` (and so on). That
     is the only key `readHistory` queries. Rows filed the way the timer files
     them (`entity: 'job_time_entry'`) would be invisible to SoD.
   - Add a `Perform repair` signature for `job_card` / `step_complete` to
     `SIGNATURES` in `server/src/security/sod.ts`.
   - The audit actor is the lead who made the call, not the assistant. So
     `checkQcIndependence` (`@salis/contract/rules`) is widened to accept
     `performedByUserIds: string[]`. That list is filled from `assigned_tech_id`
     plus every lead and assistant on the job's attempts, resolved through
     `technicians.user_id`. This is a contract change and needs its own tests.
5. **Assistant timing needs a CC-01 change.** `POST /job-timer/start` refuses
   anyone who is not `assigned_tech_id` (§1.4), so today an assistant cannot
   clock their labour at all.
   - **Proposed:** relax that check to "assigned technician **or** the lead or
     assistant on an open `job_card_step_attempts` row of this job". The start
     body gains an optional `jobCardStepId`; see §6.2.
   - This edits CC-01's route and its tests, so it must be agreed with CC-01's
     owner.
6. **Visibility needs a decision (§9 Q1).** `job_cards.r_own` admits only the
   assigned technician. There are two options:
   - **(a) Leave `job_cards.r_own` alone.** Assistants work from
     `GET /me/steps`, which returns their step snapshots (with the
     denormalised `job_code`). `job_card_steps.r_own` admits the lead or the
     assistant. **Recommended.**
   - **(b) Add an assistant leg to `job_cards.r_own`.** This widens a boundary
     that 0002 and 0014 already corrected once, and it would cascade into every
     table that narrows through `job_cards`, such as `gate_passes` in 0101. It
     must go through `salis-db-guard`, `isolation.test.ts` and the RLS initplan
     test.

---

## 4. Partial completion

- **Binary mode.** `progress_mode = 'binary'`: an attempt finishes `done` (100)
  or `partial` with a note.
- **Percent mode.** `progress_mode = 'percent'`: `done` forces 100, and
  `partial` requires a value from 1 to 99.
- **Resuming needs no approval.** Finishing `partial` moves the step to
  `paused`. Resuming opens attempt *n+1* with no approval, because the same
  work is continuing.
- **Open attempts are never auto-closed.** An attempt left open at the end of a
  shift stays open, following the discipline of
  `time_clock_policies.max_shift_minutes`, which flags a long shift but never
  invents an end time. Any threshold for flagging a stale attempt is §9 Q4.
- **`repair → qc` warns in the first slice.** The transition response lists any
  steps not `done` or `skipped`. Making it a hard gate is §9 Q2. CC-09's
  check-in gate in `workshop.ts`, which uses `readOrgDecision`, is the
  precedent for making the gate an org-level toggle (e.g.
  `workshop.stepsRequiredForQc`).

---

## 5. Retry and skip with approval

| Action | Route (proposed) | Permission |
|---|---|---|
| request skip or retry | `POST /jobs/:id/steps/:stepId/requests` | `jobcards:e` |
| withdraw own pending request | `POST /jobs/:id/steps/:stepId/requests/:rid/withdraw` | `jobcards:e`, requester only |
| approve or reject | `POST /jobs/:id/steps/:stepId/requests/:rid/decide` | `jobcards:a` |

1. **Submitter ≠ approver.**
   `requireDifferentApprover(principal, request.requested_by)` applies. In
   addition, the lead or assistant of the step's latest attempt may not decide
   the request. Without that, an assistant could approve the lead's skip.
   - **Gap found in CC-01 (out of scope, flagged only).**
     `/job-timer/pauses/:id/approve` has no self-approval check. A technician
     who also held `timeclock:a` could approve their own pause.
2. **Authority only, no amount ceiling.** A skip or retry carries no money.
   Calling `requireApproval` with `undefined` checks authority only, and no
   business amount is invented.
3. **`skippable = false` is a hard refusal** at request time.
4. **A skip on a billed step does not touch money.** Approving it does **not**
   edit the estimate or invoice. The step list flags `billed: true`,
   `status: 'skipped'` and `billed_line_description`, and the advisor resolves
   it through the existing estimate and credit-note routes. This follows how
   `job_pauses` changes what the timer counts without touching anything else.
5. **Retry adds a new attempt.** Approval moves the step `failed → in_progress`
   and inserts attempt *n+1* with `retry_request_id`. The failed attempt is
   never edited.
6. **Approval queue.** Add `'job_step'` as a fifth `ApprovalKind` in
   `server/src/routes/approvals.ts`, with `module: 'jobcards'`,
   `amountHalalas: null`, and approve/reject paths pointing at `/decide`. Its
   header commitments make this purely additive.
7. **Audit.** Every request, decision, start and finish writes `writeAudit`
   with `entity: 'job_card'` (see §3.4). `action` is one of `step_start`,
   `step_complete`, `step_partial`, `step_fail`, `step_request` and
   `step_decide`, and `after` carries `stepId`, `attemptNo` and the
   technicians.
8. **Notifications.** Add `events.stepApprovalRequested` and
   `events.stepApprovalDecided` to `server/src/notify/events`. They are emitted
   after commit, like `events.jobReady`.

---

## 6. Relation to canned jobs and to the CC-01 job timer

### 6.1 Canned jobs: applying a package

Add `POST /estimates/:id/apply-canned-job { cannedJobId }`, gated on
`estimates:e`. It runs in one `withTenant` transaction:

1. Load the canned job, its lines and its steps under RLS. Not visible means
   404.
2. Append the lines through the **same** full-replace and
   `computeInvoiceTotals` path that `PATCH /estimates/:id` uses. This keeps one
   pricing engine and keeps the discount carry-over that path already does.
3. If `estimates.job_card_id` is set, insert the `job_card_steps` snapshot,
   with `billed = (line_sort is not null)` and `billed_line_description` copied
   from the line at that sort.
4. Set `source_canned_job_id`, which lets `service-templates/summary` start
   reporting usage.
5. Stamp `canned_job_id` on the appended estimate lines (0108). The
   estimate-to-invoice conversion can then carry it into
   `invoice_lines.canned_job_id`, the column CC-07's commission rules already
   read. Today that provenance depends on the client.

There is also no path from an estimate to a job card after the fact (§1.3), so
add `POST /jobs/:id/steps/from-canned-job { cannedJobId }`, gated on
`jobcards:e`. It creates steps only. Use it for job cards whose estimate was
raised without a link, and for workshops that want the work plan without an
estimate.

`applyCannedJob()` in `WorkshopEstimate.tsx` switches to the new route.

**Lines remain the only price.** A step never carries a price, and creating,
deleting or skipping one never reprices anything.

### 6.2 CC-01 job timer: one clock, step-aware

Principle: **steps never run their own clock.** CC-01's `job_time_entries` is
the only labour ledger, and its server-`now()` rule stays intact.

- **Link.** Add a nullable `job_card_step_id` to `job_time_entries`. The
  composite FK points to `job_card_steps (org_id, id)` and must match the
  entry's `job_card_id`. A writer check enforces that match, with a trigger as
  the backstop.
  - This puts the link on CC-01's table, not a `timer_entry_id` on the attempt,
    because one attempt by a lead and an assistant produces **two** timer
    entries: one per technician, each under its own one-live index. Labour
    minutes are therefore per person: two people working 60 minutes is 120
    labour minutes.
- **Start and stop.**
  - `POST /job-timer/start` gains an optional `jobCardStepId` in
    `jobTimerStart`, which is currently
    `z.object({ jobCardId: ulid }).strict()`. When present, it must belong to
    the job, and the caller must be the lead or assistant on its open attempt
    (§3.5).
  - Starting a step attempt does **not** start a timer implicitly. The
    technician still presses the timer, so the two state machines stay
    independent and CC-01's routes keep their single job.
  - The step UI offers "start step and timer" as two calls from the client.
    The server rejects a timer naming a step that has no open attempt.
- **Pauses.** A timer pause (`job_pauses`) leaves the step `in_progress`. The
  `waiting_parts` reason is not a step `failed`. If parts never arrive, the
  technician finishes the attempt `partial` or `failed` explicitly.
- **Actual minutes.** `job_card_steps.actual_minutes` is
  `SUM(job_time_entries.net_minutes)` over entries linked to the step. It is
  recomputed when an entry stops, and whenever `recomputeEntry` re-derives
  `net_minutes` after a pause decision (`job-timer.ts`). The recompute hook
  goes into that one function, so a later pause approval stays consistent.
- **Efficiency.** With `standard_minutes` (template) and `actual_minutes`
  (timer) both present, the efficiency figure that
  `technician-leaderboard.ts` declines to compute becomes computable per step.
  Building it is a follow-up.
- **Attendance.** CC-01's `require_open_shift` already applies to the timer. A
  step attempt does not re-check it: the timer is where labour is logged, and
  the timer already enforces it.

---

## 7. API and screens (outline only)

Server routes. All use `withTenant` and all use `requirePermission`:

- `GET /jobs/:id/steps` (`jobcards:v`)
- `POST /jobs/:id/steps` (ad-hoc step, `jobcards:e`)
- `POST /jobs/:id/steps/from-canned-job` (`jobcards:e`)
- `PATCH /jobs/:id/steps/:stepId` (reorder, reassign lead or assistant;
  `jobcards:e`; never status)
- `POST /jobs/:id/steps/:stepId/start` and `/finish` (`jobcards:e`)
- the request and decide routes in §5
- `GET /me/steps` (own scope, §3.6a)
- `POST /estimates/:id/apply-canned-job` (`estimates:e`)
- CC-01 changes: the optional `jobCardStepId` on start, the relaxed
  assigned-technician check, and the `actual_minutes` recompute hook

Contract first, in `packages/contract/src/entities/`:

- `cannedJobStep`
- `jobCardStep`
- `jobCardStepAttempt`
- `jobCardStepRequest`
- `JOB_STEP_STATUS_TRANSITIONS`
- `stepFinishBody`
- the `jobTimerStart` extension

App changes (`salis-gate-keeper` territory), registered beside the existing
workshop screens, then `npm run registry`:

- a Steps tab in `app/src/screens/workshop/CannedJobs.tsx`;
- a step list on the job card;
- step selection on the technician job-timer surface;
- `job_step` rows in the approval inbox.

Styling rules:

- Done and in progress are blue. Failed, paused and pending approval are
  orange. Each also has an icon and text.
- Logical CSS only.
- Every string goes through `t()` and has Arabic.

---

## 8. Migration plan (numbers are a plan only — nothing written)

The base ends at `server/drizzle/0103_document_expiry_alerts.sql`. **Numbering
must stay contiguous from 0104.** If another branch merges first and takes
0104 or later, renumber at merge rather than leave a gap.

Each migration is hand-written SQL plus a journal entry, followed by
`npm run db:snapshot` and `npm run check-migrations`.

Every new table gets:

- `ENABLE` and `FORCE ROW LEVEL SECURITY`;
- `p_tenant`, `r_branch`, `r_self` (deny) and `r_external` (deny), in the
  wrapped `(SELECT app_*())` form copied from 0094;
- a `bump_version` trigger.

Reviewer: `salis-db-guard`.

| # | Name | Contents |
|---|---|---|
| 0104 | `canned_job_steps` | The table. `canned_jobs.step_count integer not null default 0`. A unique `canned_jobs (org_id, id)` key, migration-only, for the composite FK. Seq uniqueness. CHECKs on `standard_minutes > 0` and `progress_mode` |
| 0105 | `job_card_steps` | `job_card_steps` and `job_card_step_attempts`. `job_cards.step_count` and `job_cards.steps_done`. A `job_cards (org_id, id)` unique key if one is not present. Composite FKs to `job_cards` and `technicians`. The one-open-attempt index. Status and timestamp CHECKs. `r_own` on both tables: `(SELECT app_scope()) NOT IN ('own','self','assigned') OR lead_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user())) OR assistant_tech_id IN (…)` (0002's resolution, wrapped). The trigger backstop for `retry_request_id` |
| 0106 | `job_card_step_requests` | The table. One pending request per step. Decision CHECKs. `r_own` narrowing own scope to `requested_by = (SELECT app_user())` or lead/assistant on the step |
| 0107 | `job_time_entries_step_link` | `job_time_entries.job_card_step_id varchar(26) null`, its composite FK, an index on `(org_id, job_card_step_id)`, and a trigger requiring the step's `job_card_id` to equal the entry's. This alters a CC-01 table, so it needs sign-off from the CC-01 owner |
| 0108 | *(optional)* `estimate_lines_canned_job` | `estimate_lines.canned_job_id varchar(26) null` plus an `(org_id, canned_job_id)` index, the same shape 0095 gave `invoice_lines`. Carries package provenance from estimate to invoice for CC-07's commission rules (§6.1 step 5). Drop it if that is out of scope; nothing else in this design depends on it |

Not proposed: any change to `job_cards.r_own` (§3.6b). That would be a separate
migration, written only if Q1 is answered (b).

Existing data: there is no backfill. Every existing canned job and job card has
zero steps, and every existing timer entry has `job_card_step_id = null`.
Behaviour for existing data is unchanged.

---

## 9. Open questions (need a human decision before code)

1. **Assistant visibility.** Option (a), `GET /me/steps` with no change to
   `job_cards.r_own`, or option (b), widen the policy? (a) is recommended.
2. **Gate or warn on `repair → qc`.** Should unfinished steps block the
   transition or only warn? The recommendation is to warn, with an org decision
   toggle following the CC-09 pattern.
3. **Relaxing the CC-01 assigned-technician check** in `/job-timer/start` for
   step leads and assistants (§3.5). Does the CC-01 owner agree?
4. **Stale-attempt threshold.** Add an org setting with no default, or skip it
   in the first slice?
5. **Approver authority.** Skip and retry use `jobcards:a`, which the QC role
   holds with a zero ceiling (the comment in `app/src/data/rbac.ts`), versus a
   manager-only grant. Note that pause approval (`timeclock:a`) is owner-only
   today. Should step approvals match that, or be broader?
6. **`PATCH /estimates/:id` ignores `jobCardId`** although the contract
   accepts it. Is that intended, or a gap? This design works around it with
   `from-canned-job`; it does not depend on a fix.
7. **Commissions for assistants.** CC-07's technician commission is earned on
   the invoice. Should an assistant recorded on a step attempt share in it? This
   design records who worked, which makes a split possible, but it does not
   change `server/src/modules/commissions/commissions.service.ts`.

---

## 10. Out of scope

- Pricing per step, or labour lines generated from `standard_minutes`.
- Technician efficiency reporting. §6.2 makes it computable; building it is a
  follow-up.
- Linking `kb_procedures` (which has integer `steps` and `mins`) to canned
  steps.
- Fixing the CC-01 pause self-approval gap noted in §5.1. It is flagged here
  only.
- Any government or third-party integration. None is involved; see
  `docs/gov-access/REGISTER.md`.
