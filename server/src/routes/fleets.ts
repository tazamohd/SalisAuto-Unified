/** Fleet contract actions (F-027) and the contract extras (MM-06).
 *
 *  The fleet row itself is a plain writable collection; renewal is a distinct
 *  action because it means one specific thing — move the term forward, record
 *  the new value, and set the contract back to active — rather than an
 *  arbitrary patch of the same columns.
 *
 *  ── The contract extras ──
 *
 *  A contract file has three things the `fleets` row cannot hold: a **price
 *  list** of tiered rates, a **service promise** (how long a vehicle of this
 *  fleet may sit in a bay), and the **history** of both. They live in four
 *  tables (drizzle/0098) and are reached through four routes:
 *
 *  - `POST /fleets/:id/versions` — propose a revision. The proposal is merged
 *    over the live terms, so a re-pricing does not have to restate the term.
 *  - `GET /fleets/:id/versions` — the history, newest first, each version with
 *    its tiers, its targets and its decision.
 *  - `POST /fleets/:id/versions/:versionId/decide` — approve or reject.
 *  - `GET /fleets/:id/metrics` — utilisation and the SLA verdict today.
 *
 *  Two rules hold across all four:
 *
 *  1. **The history is immutable.** A version is written once and never
 *     edited; the database refuses UPDATE, DELETE and TRUNCATE on all four
 *     tables, the owner included. A change to the terms is a *new version*, so
 *     what was offered, by whom, and who approved it is a record rather than a
 *     value someone can rewrite.
 *  2. **The proposer does not approve.** `requireDifferentApprover` refuses
 *     the person who raised a version from deciding it — the same segregation
 *     of duties the rest of the system uses, applied to a contract change.
 *
 *  Approving a version writes its terms onto the live fleet row, exactly as
 *  `/renew` does, so the contract in force is the one an approver accepted and
 *  the price list and the downtime promise travel with it.
 *
 *  The metrics are measured, not estimated: utilisation is the share of the
 *  fleet's vehicles that have a live job card right now, and a SLA target is
 *  compared with the age of the fleet's oldest live job. A vehicle-days rate
 *  over a period is not computable from what the records hold — a job card
 *  carries no delivery timestamp — so it is not reported.
 *
 *  The rules live in `modules/fleets/fleets.service.ts` and the queries in
 *  `fleets.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { fleetRenewBody, fleetVersionCreate, fleetVersionDecision } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { count, dateUS, meta, sarString } from '../present'
import * as fleets from '../modules/fleets/fleets.service'
import type { VersionBundle } from '../modules/fleets/fleets.service'

function fleetDef() {
  const def = collectionByKey('fleets')
  if (!def) throw new Error('collection "fleets" is not registered')
  return def
}

export function registerFleetRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/fleets/:id/renew', async (request, reply) => {
    const principal = principalOf(request)
    /* Fleets are gated on the customers module, like the collection. */
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetRenewBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid renewal.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const updated = await withTenant(deps.db, principal, async (tx) => {
      const after = await fleets.renewContract(tx, principal, id, parsed.data, metaOf(request))
      return presentRow(fleetDef(), principal, after as Record<string, unknown>)
    })

    reply.code(200)
    return updated
  })

  /* ─────────────────────────────────────────────── the contract's history ── */

  app.post('/fleets/:id/versions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetVersionCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid revision.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) =>
      presentVersion(await fleets.proposeVersion(tx, principal, id, input, metaOf(request))),
    )

    reply.code(201)
    return created
  })

  app.get('/fleets/:id/versions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const history = await fleets.versionHistory(tx, principal, id)
      return history.map((row) => presentVersion(row.version, row.latestApproved))
    })
  })

  app.post('/fleets/:id/versions/:versionId/decide', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')

    const parsed = fleetVersionDecision.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const { id, versionId } = request.params as { id: string; versionId: string }
    const input = parsed.data

    const decided = await withTenant(deps.db, principal, async (tx) =>
      presentVersion(
        await fleets.decideVersion(tx, principal, id, versionId, input, metaOf(request)),
        input.decision === 'approved',
      ),
    )

    reply.code(200)
    return decided
  })

  /* ───────────────────────────────────────── utilisation and the SLA today ── */

  app.get('/fleets/:id/metrics', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => fleets.fleetMetrics(tx, principal, id))
  })
}

/** A version as the screen receives it.
 *
 *  `latestApproved` marks the newest approved version — the last set of terms
 *  an approver accepted. It is not a claim that the live row still carries
 *  them: a renewal or a direct edit moves the row on, and the history says so
 *  rather than the row being rewritten to match. */
function presentVersion(
  version: VersionBundle,
  latestApproved = false,
): Record<string, unknown> {
  const row = version.version
  const status = version.decision ? version.decision.decision : 'draft'
  return {
    ...meta(row),
    fleetId: row.fleetId,
    versionNo: row.versionNo,
    status,
    summary: row.summary ?? '',
    contractType: row.contractType ?? '',
    contractValue: sarString(row.contractValueHalalas),
    contractValueHalalas: count(row.contractValueHalalas),
    start: dateUS(row.contractStartDate),
    end: dateUS(row.contractEndDate),
    renewal: dateUS(row.renewalDate),
    proposedBy: row.proposedBy ?? '',
    proposedAt: new Date(row.createdAt).toISOString(),
    decidedBy: version.decision?.decidedBy ?? '',
    decidedAt: version.decision?.decidedAt ? new Date(version.decision.decidedAt).toISOString() : '',
    reason: version.decision?.reason ?? '',
    latestApproved: latestApproved,
    tiers: version.tiers.map((tier) => ({
      id: tier.id,
      code: tier.code,
      label: tier.label,
      basis: tier.basis,
      price: sarString(tier.unitPriceHalalas),
      priceHalalas: count(tier.unitPriceHalalas),
      fromUnits: tier.fromUnits ?? null,
      toUnits: tier.toUnits ?? null,
    })),
    slaTargets: version.targets.map((target) => ({
      id: target.id,
      repairClass: target.repairClass,
      maxDowntimeHours: target.maxDowntimeHours,
      breached: false,
      overdueJobs: [],
    })),
  }
}
