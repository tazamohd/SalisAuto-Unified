/** Data retention — the policies, the runs, and "run now" (V5-04, P0-16).
 *
 *  Four named actions, and nothing else:
 *
 *    - GET  /retention/policies              the taxonomy with this tenant's policies, and the last run
 *    - PUT  /retention/policies/:dataClass   set one class's policy
 *    - GET  /retention/runs                  the recent runs with their per-class items
 *    - POST /retention/runs                  run retention now
 *
 *  **Gated on the `admin` module** — read `v`, write `e`. That puts reads with
 *  `owner`, `superadmin` and `manager`, and writes with `owner` and
 *  `superadmin` only, which is the audience a data-retention policy should
 *  have: the person who answers for the tenant's data, not whoever happens to
 *  be on the front desk. The portal scopes are refused outright before the
 *  grant is even checked, for the reason `document-verification.ts` states —
 *  a module grant a customer role happens to hold must not become a way into
 *  a staff-only surface.
 *
 *  **An exempt class is a 422, not a 404.** A policy on a class the law
 *  requires us to keep is refused with the class's own reason in both
 *  languages, because "you may not set this" and "there is no such thing" are
 *  different answers and the screen shows the first one as an explanation
 *  beside a disabled control.
 *
 *  **"Run now" does exactly what the nightly job does.** It calls the same
 *  engine with `trigger: 'manual'`, so an administrator testing a policy sees
 *  the behaviour they will get tonight rather than an approximation of it.
 *  It is gated on `e`, not `v`: it erases data.
 *
 *  Every policy write is audited, with the before and after state, so a change
 *  to a retention period can be traced to the person who made it — and the
 *  audit trail is itself an exempt class, so no policy can trim the evidence.
 */
import { and, desc, eq, isNull, inArray } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  dataClassOf,
  RETENTION_COUNSEL_NOTICE,
  retentionPolicyActive,
  retentionPolicyUpsert,
  type RetentionAction,
  type RetentionOverview,
  type RetentionPolicyRow,
  type RetentionPolicyView,
  type RetentionRunItemRow,
  type RetentionRunRow,
  type RetentionSkipReason,
  type RetentionRunStatus,
  type RetentionRunTrigger,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { retentionPolicies, retentionRunItems, retentionRuns, users } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest, forbidden, notFound, validationFailed } from '../http/errors'
import { requirePermission } from '../security/permissions'
import { registerDefaultErasers } from '../retention/registry'
import { runRetentionForOrg } from '../retention/service'
import type { RouteDeps } from './collections'

const MODULE = 'admin'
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

/** Reads this tenant's policies, with the confirming user's name resolved.
 *
 *  A left join, because the user who confirmed may since have been removed and
 *  the confirmation is still a fact. */
async function loadPolicies(tx: Tx): Promise<Map<string, RetentionPolicyRow>> {
  const rows = await tx
    .select({
      id: retentionPolicies.id,
      dataClass: retentionPolicies.dataClass,
      retentionMonths: retentionPolicies.retentionMonths,
      action: retentionPolicies.action,
      enabled: retentionPolicies.enabled,
      counselConfirmedAt: retentionPolicies.counselConfirmedAt,
      counselConfirmedBy: retentionPolicies.counselConfirmedBy,
      counselNote: retentionPolicies.counselNote,
      createdAt: retentionPolicies.createdAt,
      updatedAt: retentionPolicies.updatedAt,
      version: retentionPolicies.version,
      confirmedByName: users.name,
    })
    .from(retentionPolicies)
    .leftJoin(users, eq(users.id, retentionPolicies.counselConfirmedBy))
    .where(isNull(retentionPolicies.deletedAt))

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

function presentRun(
  run: typeof retentionRuns.$inferSelect,
  items: (typeof retentionRunItems.$inferSelect)[],
): RetentionRunRow {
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
  const runs = await tx
    .select()
    .from(retentionRuns)
    .where(isNull(retentionRuns.deletedAt))
    .orderBy(desc(retentionRuns.startedAt))
    .limit(limit)
  if (runs.length === 0) return []

  const items = await tx
    .select()
    .from(retentionRunItems)
    .where(
      and(
        inArray(
          retentionRunItems.runId,
          runs.map((run) => run.id),
        ),
        isNull(retentionRunItems.deletedAt),
      ),
    )

  return runs.map((run) => presentRun(run, items))
}

/** Refuses the portal scopes outright. See the file header. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Data retention is an administrative view.')
  }
}

export function registerRetentionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* The erasers this build ships with. Registered at route setup so "run now"
   * and the nightly job see the same set. */
  registerDefaultErasers()

  /* ------------------------------------------------------- policies + last run */
  app.get('/retention/policies', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx): Promise<RetentionOverview> => {
      const policies = await loadPolicies(tx)
      const runs = await loadRuns(tx, 1)
      return {
        classes: composeClasses(policies),
        counselNotice: RETENTION_COUNSEL_NOTICE,
        lastRun: runs[0] ?? null,
      }
    })
  })

  /* --------------------------------------------------------- set one policy */
  app.put('/retention/policies/:dataClass', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { dataClass } = request.params as { dataClass: string }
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

    const body = retentionPolicyUpsert.parse(request.body)
    if (body.counselConfirmed && !body.counselNote?.trim()) {
      throw badRequest(
        'Say what counsel confirmed. A confirmation with no reference cannot be relied on later.',
        'counselNote',
      )
    }

    return withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(retentionPolicies)
        .where(and(eq(retentionPolicies.dataClass, dataClass), isNull(retentionPolicies.deletedAt)))
        .limit(1)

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
        await tx.update(retentionPolicies).set(values).where(eq(retentionPolicies.id, existing.id))
        id = existing.id
      } else {
        id = ulid()
        await tx.insert(retentionPolicies).values({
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
      })

      const policies = await loadPolicies(tx)
      const view = composeClasses(policies).find((candidate) => candidate.dataClass === dataClass)
      /* Unreachable: `dataClass` was resolved against the taxonomy above, and
       * `composeClasses` maps every taxonomy entry. */
      if (!view) throw notFound('Data class')
      return view
    })
  })

  /* ------------------------------------------------------------- run history */
  app.get('/retention/runs', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => ({
      runs: await loadRuns(tx, RUN_HISTORY_LIMIT),
    }))
  })

  /* ----------------------------------------------------------------- run now */
  app.post('/retention/runs', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    /* `e`, not `v`: this erases data. */
    requirePermission(principal, MODULE, 'e')

    const summary = await runRetentionForOrg({
      db: deps.db,
      principal,
      trigger: 'manual',
      log: request.log,
    })

    const run = await withTenant(deps.db, principal, async (tx) => {
      const runs = await loadRuns(tx, 1)
      return runs[0] ?? null
    })

    reply.code(201)
    return { run, summary: { runId: summary.runId, status: summary.status } }
  })
}
