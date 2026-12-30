/** Data retention rules (V5-04, P0-16): the taxonomy with this tenant's
 *  policies applied, setting one class's policy, and the run history.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `retention.repository.ts`; the engine that actually erases is
 *  `src/retention/service.ts`. The portal-scope refusal and the `admin` grant
 *  are checked in the route before any of this runs; the "why" is written at
 *  the top of `routes/retention.ts`.
 */
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  dataClassOf,
  RETENTION_COUNSEL_NOTICE,
  retentionPolicyActive,
  type DataClass,
  type RetentionAction,
  type RetentionOverview,
  type RetentionPolicyRow,
  type RetentionPolicyUpsert,
  type RetentionPolicyView,
  type RetentionRunItemRow,
  type RetentionRunRow,
  type RetentionSkipReason,
  type RetentionRunStatus,
  type RetentionRunTrigger,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, notFound, validationFailed } from '../../http/errors'
import * as repo from './retention.repository'
import type { RunItemRow, RunRow } from './retention.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'retention_policy'

/** How many runs the history endpoint returns. A retention run happens once a
 *  night, so thirty is a month of history — enough to see a pattern, bounded
 *  so the response cannot grow without limit. */
const RUN_HISTORY_LIMIT = 30

interface PolicyDbRow {
  id: string
  dataClass: string
  retentionMonths: number | null
  action: string
  enabled: boolean
  counselConfirmedAt: Date | null
  counselConfirmedBy: string | null
  counselNote: string | null
  createdAt: Date
  updatedAt: Date
  version: number
  confirmedByName: string | null
}

/* ─────────────────────────────────────────────────────────── presenters */

function presentPolicy(row: PolicyDbRow): RetentionPolicyRow {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: row.createdAt.toISOString(),
    _updatedAt: row.updatedAt.toISOString(),
    dataClass: row.dataClass as RetentionPolicyRow['dataClass'],
    retentionMonths: row.retentionMonths,
    action: row.action as RetentionAction,
    enabled: row.enabled,
    counselConfirmedAt: row.counselConfirmedAt ? row.counselConfirmedAt.toISOString() : null,
    counselConfirmedBy: row.counselConfirmedBy,
    counselConfirmedByName: row.confirmedByName,
    counselNote: row.counselNote,
  }
}

/** Reads this tenant's policies, keyed by data class. */
async function loadPolicies(tx: Tx): Promise<Map<string, RetentionPolicyRow>> {
  const rows = await repo.listPoliciesWithConfirmer(tx)
  return new Map(rows.map((row) => [row.dataClass, presentPolicy(row as PolicyDbRow)]))
}

/** The taxonomy with this tenant's policies applied.
 *
 *  Composed here rather than joined by the client, so "this class has no
 *  policy" and "this class has a switched-off policy" are told apart by the
 *  party that knows the difference. */
function composeClasses(policies: Map<string, RetentionPolicyRow>): RetentionPolicyView[] {
  return DATA_CLASSES.map((entry) => {
    const policy = policies.get(entry.id) ?? null
    return {
      dataClass: entry.id,
      label: entry.label,
      description: entry.description,
      tables: [...entry.tables],
      countedFrom: entry.countedFrom,
      exempt: entry.exempt,
      exemptReason: entry.exemptReason,
      suggestedAction: entry.suggestedAction,
      policy,
      active: policy
        ? retentionPolicyActive({
            enabled: policy.enabled,
            retentionMonths: policy.retentionMonths,
            counselConfirmedAt: policy.counselConfirmedAt,
            exempt: entry.exempt,
          })
        : false,
    }
  })
}

function presentRun(run: RunRow, items: RunItemRow[]): RetentionRunRow {
  return {
    _id: run.id,
    _version: run.version,
    _createdAt: run.createdAt.toISOString(),
    _updatedAt: run.updatedAt.toISOString(),
    trigger: run.trigger as RetentionRunTrigger,
    status: run.status as RetentionRunStatus,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
    rowsAnonymised: run.rowsAnonymised,
    rowsArchived: run.rowsArchived,
    classesActed: run.classesActed,
    classesSkipped: run.classesSkipped,
    classesFailed: run.classesFailed,
    items: items
      .filter((item) => item.runId === run.id)
      .map(
        (item): RetentionRunItemRow => ({
          dataClass: item.dataClass as RetentionRunItemRow['dataClass'],
          action: (item.action as RetentionAction | null) ?? null,
          rowsAffected: item.rowsAffected,
          skipReason: (item.skipReason as RetentionSkipReason | null) ?? null,
          error: item.error,
        }),
      ),
  }
}

/** The recent runs, newest first, with their items in one extra query. */
async function loadRuns(tx: Tx, limit: number): Promise<RetentionRunRow[]> {
  const runs = await repo.listRecentRuns(tx, limit)
  if (runs.length === 0) return []
  const items = await repo.listRunItems(
    tx,
    runs.map((run) => run.id),
  )
  return runs.map((run) => presentRun(run, items))
}

/* ──────────────────────────────────────────────────────────── use cases */

/** The taxonomy with this tenant's policies, and the last run. */
export async function overview(tx: Tx): Promise<RetentionOverview> {
  const policies = await loadPolicies(tx)
  const runs = await loadRuns(tx, 1)
  return {
    classes: composeClasses(policies),
    counselNotice: RETENTION_COUNSEL_NOTICE,
    lastRun: runs[0] ?? null,
  }
}

/** The class a policy may be set on: known, and not exempt. Checked before
 *  the body is parsed, as it always was. */
export function requireConfigurableClass(dataClass: string): DataClass {
  const entry = dataClassOf(dataClass)
  if (!entry) throw notFound('Data class')
  if (entry.exempt) {
    /* 422, not 404: the class exists, and the reason it cannot carry a
     * policy is the thing the screen needs to show. */
    throw validationFailed(
      entry.exemptReason?.en ??
        'This data class is exempt: the law requires the record to be kept.',
      'dataClass',
    )
  }
  return entry
}

/** A counsel confirmation must say what counsel confirmed. */
export function checkPolicyBody(body: RetentionPolicyUpsert): void {
  if (body.counselConfirmed && !body.counselNote?.trim()) {
    throw badRequest(
      'Say what counsel confirmed. A confirmation with no reference cannot be relied on later.',
      'counselNote',
    )
  }
}

export async function setPolicy(
  tx: Tx,
  principal: Principal,
  dataClass: string,
  body: RetentionPolicyUpsert,
  meta: AuditMeta = {},
): Promise<RetentionPolicyView> {
  const existing = await repo.findPolicyByClass(tx, dataClass)

  /* The confirmation's time and author are the server's to set, never the
   * body's: a client that could post its own `counselConfirmedAt` could
   * date a confirmation that never happened.
   *
   * **A confirmation belongs to the period it confirmed.** Re-saving an
   * unchanged period keeps the original date and author, so the record
   * goes on saying when counsel actually confirmed it. Changing the
   * period re-dates the confirmation to now and attributes it to whoever
   * changed it — because the alternative is the hole this closes: a
   * caller could edit 36 months down to 1, leave `counselConfirmed` true,
   * and inherit a confirmation that was given for a period nobody has
   * reviewed. The job would then start erasing on an unreviewed number
   * while the screen showed counsel's name beside it. */
  const periodChanged =
    !existing || existing.retentionMonths !== body.retentionMonths || existing.action !== body.action
  const confirmedAt = body.counselConfirmed
    ? periodChanged
      ? new Date()
      : (existing.counselConfirmedAt ?? new Date())
    : null
  const confirmedBy = body.counselConfirmed
    ? periodChanged
      ? principal.userId
      : (existing.counselConfirmedBy ?? principal.userId)
    : null

  const values = {
    retentionMonths: body.retentionMonths,
    action: body.action,
    enabled: body.enabled,
    counselConfirmedAt: confirmedAt,
    counselConfirmedBy: confirmedBy,
    counselNote: body.counselNote?.trim() ? body.counselNote.trim() : null,
    updatedBy: principal.userId,
  }

  let id: string
  if (existing) {
    await repo.updatePolicy(tx, existing.id, values)
    id = existing.id
  } else {
    id = ulid()
    await repo.insertPolicy(tx, {
      id,
      orgId: principal.orgId,
      /* Retention is organization-wide, never per branch: a policy is the
       * tenant's single answer for a data class. */
      branchId: null,
      dataClass,
      createdBy: principal.userId,
      ...values,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: existing ? 'update' : 'create',
    entity: ENTITY,
    entityId: id,
    before: existing
      ? {
          retentionMonths: existing.retentionMonths,
          action: existing.action,
          enabled: existing.enabled,
          counselConfirmedAt: existing.counselConfirmedAt?.toISOString() ?? null,
        }
      : undefined,
    after: {
      dataClass,
      retentionMonths: values.retentionMonths,
      action: values.action,
      enabled: values.enabled,
      counselConfirmedAt: confirmedAt?.toISOString() ?? null,
    },
    reason: `retention policy for ${dataClass}`,
    ...meta,
  })

  const policies = await loadPolicies(tx)
  const view = composeClasses(policies).find((candidate) => candidate.dataClass === dataClass)
  /* Unreachable: `dataClass` was resolved against the taxonomy above, and
   * `composeClasses` maps every taxonomy entry. */
  if (!view) throw notFound('Data class')
  return view
}

/** The recent run history. */
export async function runHistory(tx: Tx): Promise<{ runs: RetentionRunRow[] }> {
  return { runs: await loadRuns(tx, RUN_HISTORY_LIMIT) }
}

/** The newest run, or null when retention has never run. */
export async function latestRun(tx: Tx): Promise<RetentionRunRow | null> {
  const runs = await loadRuns(tx, 1)
  return runs[0] ?? null
}
