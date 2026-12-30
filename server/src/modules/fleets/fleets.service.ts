/** Fleet contract rules (F-027 · MM-06): renewing a contract, proposing and
 *  deciding a revision of it, reading its history, measuring the fleet's
 *  utilisation against the SLA in force, and the gate that refuses a
 *  transaction raised against a fleet whose contract is not usable (§12,
 *  rule 2 — `assertFleetContractUsable`).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `fleets.repository.ts`. The route has already checked the `customers`
 *  grant before any of this runs. The "why" of the contract extras — the
 *  immutable history, the proposer who may not approve, the measured
 *  metrics — is written at the top of `routes/fleets.ts`.
 */
import { ulid } from 'ulid'
import {
  canTransitionState,
  FLEET_CONTRACT_STATUS_TRANSITIONS,
  type FleetRenewBody,
  type FleetVersionCreate,
  type FleetVersionDecision,
} from '@salis/contract'
import { checkContractUsable } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { count } from '../../present'
import { requireDifferentApprover } from '../../security/permissions'
import { assertTransition } from '../../writers/writers'
import * as repo from './fleets.repository'
import type { DecisionRow, FleetRow, SlaTargetRow, TierRow, VersionRow } from './fleets.repository'

export type { DecisionRow, FleetRow, SlaTargetRow, TierRow, VersionRow } from './fleets.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** A version with everything that belongs to it: its bands, its targets and
 *  the one decision it may carry. */
export interface VersionBundle {
  version: VersionRow
  tiers: TierRow[]
  targets: SlaTargetRow[]
  decision: DecisionRow | null
}

/** A job card whose vehicle is still in the workshop. `completed`, `delivered`
 *  and `cancelled` are past work; `pending` and `in_progress` are a vehicle
 *  the fleet cannot use right now, which is what the SLA is about. */
const LIVE_JOB_STATUSES = ['pending', 'in_progress'] as const

/** Is this error — however drizzle wrapped it — the unique violation of the
 *  one-version-number-per-fleet index? The chain walk mirrors `app.ts`'s
 *  `driverErrorOf`.
 *
 *  Two proposals at once both read the same "next version number" and both try
 *  to take it. The index is the real guard; the loser is not a server error
 *  but a lost race, and it is answered as one. */
function isVersionNumberRace(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') {
      return candidate.constraint_name === 'fleet_contract_versions_fleet_no_idx'
    }
    current = (current as { cause?: unknown }).cause
  }
  return false
}

async function loadFleet(tx: Tx, id: string): Promise<FleetRow> {
  const row = await repo.findFleet(tx, id)
  if (!row) throw notFound('Fleet')
  return row
}

async function loadVersionRow(tx: Tx, versionId: string, fleetId: string): Promise<VersionRow> {
  const row = await repo.findVersion(tx, versionId, fleetId)
  if (!row) throw notFound('Contract version')
  return row
}

async function loadVersion(tx: Tx, versionId: string, fleetId: string): Promise<VersionBundle> {
  const version = await loadVersionRow(tx, versionId, fleetId)
  const tiers = await repo.listTiers(tx, version.id)
  const targets = await repo.listSlaTargets(tx, version.id)
  const decision = await repo.findDecisionOfVersion(tx, version.id)
  return { version, tiers, targets, decision: decision ?? null }
}

/** The newest approved version's targets — the promises in force. */
async function currentSlaTargets(tx: Tx, orgId: string, fleetId: string): Promise<SlaTargetRow[]> {
  const approved = await repo.findLatestApproval(tx, orgId, fleetId)
  if (!approved) return []
  return repo.listSlaTargets(tx, approved.versionId)
}

/** The newest approved version of a fleet, for the `latestApproved` flag. */
async function latestApprovedVersionId(tx: Tx, orgId: string, fleetId: string): Promise<string | null> {
  const row = await repo.findLatestApproval(tx, orgId, fleetId)
  return row?.versionId ?? null
}

/* ──────────────────────────────────────────────────────────── renewal */

/** Renews the contract: moves the term forward, records the new value and
 *  sets the contract back to active. Returns the fleet row as written. */
export async function renewContract(
  tx: Tx,
  principal: Principal,
  id: string,
  input: FleetRenewBody,
  meta: AuditMeta = {},
): Promise<FleetRow> {
  const before = await loadFleet(tx, id)
  /* Renewal is the one way into `active`, from any state — reviving an
   * expired contract is its core use. Renewing an active contract early is
   * a same-state move and allowed. The table still refuses a legacy or
   * corrupt stored status rather than renewing around it. */
  assertTransition('fleetContract', before.contractStatus, 'active')

  /* PR-14: renewal is the declared way back to `active` — from the
   * negotiation window, a suspension, or a lapse. A contract that is
   * already active renews as a no-op status write; nothing else may be
   * walked to active by this route. */
  if (!canTransitionState(FLEET_CONTRACT_STATUS_TRANSITIONS, before.contractStatus, 'active')) {
    throw ruleViolated(`A ${before.contractStatus} contract cannot be renewed to active.`, 'contractStatus')
  }

  const patch: Record<string, unknown> = {
    contractStatus: 'active',
    contractEndDate: input.contractEndDate,
    updatedBy: principal.userId,
  }
  if (input.contractStartDate) patch.contractStartDate = input.contractStartDate
  if (input.renewalDate !== undefined) patch.renewalDate = input.renewalDate
  if (input.contractValueHalalas !== undefined) {
    patch.contractValueHalalas = input.contractValueHalalas
  }
  if (input.contractType) patch.contractType = input.contractType

  const after = await repo.updateFleetAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This fleet changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet',
    entityId: after.id,
    before: {
      contractStatus: before.contractStatus,
      contractEndDate: before.contractEndDate,
      contractValueHalalas: before.contractValueHalalas,
    },
    after: {
      contractStatus: after.contractStatus,
      contractEndDate: after.contractEndDate,
      contractValueHalalas: after.contractValueHalalas,
    },
    reason: 'contract renewed',
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────── the contract's history */

/** Proposes a revision of the contract and returns the new version. */
export async function proposeVersion(
  tx: Tx,
  principal: Principal,
  id: string,
  input: FleetVersionCreate,
  meta: AuditMeta = {},
): Promise<VersionBundle> {
  const before = await loadFleet(tx, id)

  /* The proposal is merged over the live terms: a revision that only
   * re-prices carries the term it inherits, and the version records the
   * whole term so the history reads on its own. */
  const terms = {
    contractType: input.contractType ?? before.contractType,
    contractValueHalalas: input.contractValueHalalas ?? before.contractValueHalalas,
    contractStartDate: input.contractStartDate ?? before.contractStartDate,
    contractEndDate: input.contractEndDate ?? before.contractEndDate,
    renewalDate: input.renewalDate ?? before.renewalDate,
  }

  /* A revision that changes nothing is not a revision. Saying so is more
   * useful than storing a copy of the contract and calling it history. */
  const changesTerms =
    terms.contractType !== before.contractType ||
    terms.contractValueHalalas !== before.contractValueHalalas ||
    terms.contractStartDate !== before.contractStartDate ||
    terms.contractEndDate !== before.contractEndDate ||
    terms.renewalDate !== before.renewalDate
  if (!changesTerms && !input.tiers && !input.slaTargets) {
    throw badRequest('This revision changes nothing on the contract.', 'summary')
  }

  /* The next version number for this fleet. The unique index on
   * (org, fleet, version_no) is the real guard: two proposals at once both
   * take the next number and the second one loses there. */
  const latest = await repo.maxVersionNo(tx, principal.orgId, before.id)
  const versionNo = (latest?.max ?? 0) + 1

  const versionId = ulid()
  try {
    await repo.insertVersion(tx, {
      id: versionId,
      orgId: principal.orgId,
      branchId: before.branchId,
      fleetId: before.id,
      versionNo,
      contractType: terms.contractType,
      contractValueHalalas: terms.contractValueHalalas,
      contractStartDate: terms.contractStartDate,
      contractEndDate: terms.contractEndDate,
      renewalDate: terms.renewalDate,
      summary: input.summary ?? null,
      proposedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  } catch (error) {
    /* Another revision took this fleet's next version number first. The
     * history is a sequence, and two proposals cannot both be number N. */
    if (isVersionNumberRace(error)) {
      throw conflict('Another revision was proposed at the same moment. Reload and try again.')
    }
    throw error
  }

  if (input.tiers?.length) {
    await repo.insertTiers(
      tx,
      input.tiers.map((tier, index) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: before.branchId,
        versionId,
        code: tier.code,
        label: tier.label,
        basis: tier.basis,
        unitPriceHalalas: tier.unitPriceHalalas,
        fromUnits: tier.fromUnits ?? null,
        toUnits: tier.toUnits ?? null,
        notes: tier.notes ?? null,
        position: index,
        createdBy: principal.userId,
      })),
    )
  }

  if (input.slaTargets?.length) {
    await repo.insertSlaTargets(
      tx,
      input.slaTargets.map((target) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: before.branchId,
        versionId,
        repairClass: target.repairClass,
        maxDowntimeHours: target.maxDowntimeHours,
        notes: target.notes ?? null,
        createdBy: principal.userId,
      })),
    )
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'fleet_contract_version',
    entityId: versionId,
    after: {
      fleetId: before.id,
      versionNo,
      contractType: terms.contractType,
      contractValueHalalas: terms.contractValueHalalas,
      contractEndDate: terms.contractEndDate,
      tiers: input.tiers?.length ?? 0,
      slaTargets: input.slaTargets?.length ?? 0,
    },
    reason: input.summary ?? 'contract revision proposed',
    ...meta,
  })

  return loadVersion(tx, versionId, before.id)
}

/** The fleet's versions, newest first, each with whether it is the newest
 *  approved one. */
export async function versionHistory(
  tx: Tx,
  principal: Principal,
  id: string,
): Promise<{ version: VersionBundle; latestApproved: boolean }[]> {
  const fleet = await loadFleet(tx, id)
  const versions = await repo.listVersions(tx, principal.orgId, fleet.id)

  const rows = []
  const latestApprovedId = await latestApprovedVersionId(tx, principal.orgId, fleet.id)
  for (const version of versions) {
    rows.push({
      version: await loadVersion(tx, version.id, fleet.id),
      latestApproved: version.id === latestApprovedId,
    })
  }
  return rows
}

/** Approves or rejects a version. Approval puts its terms on the live fleet
 *  row. Returns the version as decided. */
export async function decideVersion(
  tx: Tx,
  principal: Principal,
  id: string,
  versionId: string,
  input: FleetVersionDecision,
  meta: AuditMeta = {},
): Promise<VersionBundle> {
  const fleet = await loadFleet(tx, id)
  const version = await loadVersionRow(tx, versionId, fleet.id)

  /* The person who proposed a version does not approve it. The refusal is
   * the same one the rest of the system gives for self-approval. */
  requireDifferentApprover(principal, version.proposedBy)

  const existing = await repo.findOrgDecisionOfVersion(tx, principal.orgId, version.id)
  if (existing) {
    throw conflict('This version has already been decided.')
  }

  if (input.decision === 'approved') {
    /* Approval puts the version's terms in force. The price list and the
     * downtime promise travel with the version, so they need no separate
     * copy on the live row. */
    const after = await repo.updateFleetAtVersion(tx, fleet.id, fleet.version, {
      contractType: version.contractType,
      contractValueHalalas: version.contractValueHalalas,
      contractStartDate: version.contractStartDate,
      contractEndDate: version.contractEndDate,
      renewalDate: version.renewalDate,
      updatedBy: principal.userId,
    })
    if (!after) throw conflict('This fleet changed since you loaded it.')

    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'fleet',
      entityId: after.id,
      before: {
        contractType: fleet.contractType,
        contractValueHalalas: fleet.contractValueHalalas,
        contractEndDate: fleet.contractEndDate,
      },
      after: {
        contractType: after.contractType,
        contractValueHalalas: after.contractValueHalalas,
        contractEndDate: after.contractEndDate,
      },
      reason: `contract revision ${version.versionNo} approved`,
      ...meta,
    })
  }

  await repo.insertDecision(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: fleet.branchId,
    versionId: version.id,
    fleetId: fleet.id,
    decision: input.decision,
    reason: input.reason ?? null,
    decidedBy: principal.userId,
    decidedAt: new Date(),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: input.decision === 'approved' ? 'approve' : 'reject',
    entity: 'fleet_contract_version',
    entityId: version.id,
    after: { decision: input.decision, versionNo: version.versionNo },
    reason: input.reason ?? null,
    ...meta,
  })

  return loadVersion(tx, version.id, fleet.id)
}

/* ───────────────────────────────────────── utilisation and the SLA today */

/** Utilisation and the SLA verdict right now, measured from the fleet's
 *  vehicles and their live job cards. */
export async function fleetMetrics(tx: Tx, principal: Principal, id: string) {
  const fleet = await loadFleet(tx, id)
  const now = Date.now()

  /* The fleet's vehicles, the one way the schema allows: a fleet reaches
   * its vehicles through its customers (`customers.fleetId →
   * vehicles.customerId`). */
  const fleetCustomers = await repo.listFleetCustomerIds(tx, principal.orgId, fleet.id)
  const customerIds = fleetCustomers.map((row) => row.id)
  const fleetVehicles = customerIds.length
    ? await repo.listCustomerVehicles(tx, principal.orgId, customerIds)
    : []
  const vehicleIds = fleetVehicles.map((row) => row.id)
  const vehicleLabel = new Map(fleetVehicles.map((row) => [row.id, row.label]))

  /* The vehicles that cannot be used right now: a live job card. */
  const liveJobs = vehicleIds.length
    ? await repo.listJobsOfVehicles(tx, principal.orgId, vehicleIds, [...LIVE_JOB_STATUSES])
    : []

  const hoursOpenOf = (row: { createdAt: Date }): number =>
    Math.max(0, Math.floor((now - new Date(row.createdAt).getTime()) / 3_600_000))

  const openJobs = liveJobs
    .map((job) => ({
      code: job.code,
      vehicle: job.vehicleLabel || (job.vehicleId ? (vehicleLabel.get(job.vehicleId) ?? '') : ''),
      service: job.service,
      status: job.status,
      hoursOpen: hoursOpenOf(job),
    }))
    .sort((a, b) => b.hoursOpen - a.hoursOpen)

  const inService = new Set(
    liveJobs.map((job) => job.vehicleId).filter((id): id is string => Boolean(id)),
  )
  const totalVehicles = vehicleIds.length
  const vehiclesInService = inService.size

  /* The targets in force are the ones on the newest approved version. A
   * target on a draft is a proposal, not a promise, so it is not measured
   * against anything. */
  const targets = await currentSlaTargets(tx, principal.orgId, fleet.id)

  const slaTargets = targets.map((target) => {
    const overdueJobs = openJobs
      .filter((job) => job.hoursOpen > target.maxDowntimeHours)
      .map((job) => ({ code: job.code, vehicle: job.vehicle, hoursOpen: job.hoursOpen }))
    return {
      repairClass: target.repairClass,
      maxDowntimeHours: target.maxDowntimeHours,
      breached: overdueJobs.length > 0,
      overdueJobs,
    }
  })

  return {
    fleetId: fleet.id,
    totalVehicles,
    declaredVehicles: count(fleet.vehicleCount),
    vehiclesInService,
    /* A rate over no vehicles is not zero — it is nothing to measure. */
    utilisationBps: totalVehicles > 0 ? Math.round((vehiclesInService / totalVehicles) * 10_000) : null,
    configured: totalVehicles > 0,
    slaTargets,
    openJobs,
  }
}

/* ───────────────────────────────────────────── the fleet-contract gate */

/** SALIS §12, rule 2 — refuses a transaction (invoice, estimate or job card)
 *  raised against a fleet customer whose service contract is not usable on
 *  `on` (default: now).
 *
 *  The contract lifecycle and the renew action above existed before this
 *  gate; nothing read `contract_status` / `contract_end_date` *at the moment a
 *  transaction was raised*, so an expired or suspended fleet could still be
 *  billed. This is that missing read, shared by every create path that links a
 *  transaction to a customer so none can drift from the others.
 *
 *  A no-op for a walk-in (no `customerId`) or an individual customer (no
 *  `fleetId`): the rule governs fleet service contracts only. The customer and
 *  the fleet are read under the caller's RLS context, so another tenant's rows
 *  are simply absent — the gate stays silent rather than confirm they exist,
 *  and the write then meets its own tenant checks. The refusal is a
 *  `rule_violated` on `customerName`, so the invoice and job-card forms show it
 *  on the customer field through their existing server-error plumbing. */
export async function assertFleetContractUsable(
  tx: Tx,
  customerId: string | null | undefined,
  on: Date = new Date(),
): Promise<void> {
  if (!customerId) return

  const customer = await repo.findCustomerFleetId(tx, customerId)
  if (!customer?.fleetId) return

  const fleet = await repo.findContractTerms(tx, customer.fleetId)
  if (!fleet) return

  const failure = checkContractUsable(
    { status: fleet.status, startDate: fleet.startDate, endDate: fleet.endDate },
    on,
  )
  if (failure) throw ruleViolated(failure.message, failure.field)
}
