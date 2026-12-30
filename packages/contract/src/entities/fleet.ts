/** Fleet accounts and their service contracts (`DATA_MODEL.md` §Fleets).
 *
 *  A fleet's contract carries money (`contractValueHalalas`, integer halalas),
 *  a term (start/end) and a renewal date. `vehicleCount` and `activeCount` are
 *  derived from the vehicles on the account and are never accepted from a
 *  client, so a caller cannot inflate a fleet's size by asserting it.
 *
 *  Below the terms sit the three things a contract file also has and a plain row
 *  cannot hold: the **price list** (tiered rates), the **service promise** (a
 *  maximum downtime per repair class) and the **history** of both. A change to
 *  any of them is a new immutable version of the contract that an approver
 *  accepts or rejects, so what was agreed and when is a record rather than a
 *  value someone can edit. Nothing is approved by the author: proposing a
 *  version and approving it are separate calls with separate grants.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, phone } from '../primitives'
import { appRow } from './common'

export const fleetContractType = z.enum(['standard', 'premium', 'enterprise', 'custom'])
export type FleetContractType = z.infer<typeof fleetContractType>

export const fleetContractStatus = z.enum(['active', 'renewal', 'expired', 'suspended'])
export type FleetContractStatus = z.infer<typeof fleetContractStatus>

/** The fleet-contract lifecycle (enforced by
 *  `checkTransition('fleetContract', …)`, on the `contractStatus` column).
 *
 *  `active` is entered only by `POST /fleets/:id/renew`, which moves the term
 *  forward and records the new value — a contract never becomes active again
 *  without a term to be active for. That is why an expired contract has a way
 *  out (renewal is exactly the cure for expiry) and why no state is final. An
 *  edit may flag a contract for renewal, suspend it, or record that it
 *  expired. */
export const FLEET_CONTRACT_STATUS_TRANSITIONS: Readonly<
  Record<FleetContractStatus, readonly FleetContractStatus[]>
> = {
  active: ['renewal', 'expired', 'suspended'],
  renewal: ['active', 'expired', 'suspended'],
  suspended: ['active', 'expired'],
  expired: ['active'],
}

export const fleetCreate = z.object({
  name: nonEmpty.max(200),
  contractStatus: fleetContractStatus.default('active'),
  contractType: fleetContractType.optional(),
  contractValueHalalas: halalas.optional(),
  contractStartDate: isoDate.optional(),
  contractEndDate: isoDate.optional(),
  renewalDate: isoDate.optional(),
  contactName: z.string().max(200).optional(),
  contactPhone: phone.optional(),
  contactEmail: z.string().email().max(254).optional(),
})

export const fleetUpdate = fleetCreate.partial()

export type FleetCreate = z.infer<typeof fleetCreate>
export type FleetUpdate = z.infer<typeof fleetUpdate>

/** Renewing a fleet contract. A renewal moves the term forward and records the
 *  new value; the new end/renewal dates are supplied by the caller, and the
 *  action sets the status back to `active`. */
export const fleetRenewBody = z.object({
  contractValueHalalas: halalas.optional(),
  contractStartDate: isoDate.optional(),
  contractEndDate: isoDate,
  renewalDate: isoDate.optional(),
  contractType: fleetContractType.optional(),
})

export type FleetRenewBody = z.infer<typeof fleetRenewBody>

export const fleetRow = appRow({
  name: z.string(),
  vehicles: z.number().int().min(0),
  active: z.number().int().min(0),
  contract: z.string(),
  contractType: z.string(),
  contractValue: z.string(),
  contractValueHalalas: z.number().int().min(0),
  start: z.string(),
  end: z.string(),
  renewal: z.string(),
  contact: z.string(),
  contactPhone: z.string(),
})

export type FleetRow = z.infer<typeof fleetRow>

/* ------------------------------------------------------- pricing tiers & SLA */

/** What one unit of a price list is. A tier is priced per unit, so the unit is
 *  part of the price and not a label on it — a "per hour" tier and a "per
 *  visit" tier with the same halalas are different commitments. */
export const fleetPricingBasis = z.enum([
  'per_visit',
  'per_vehicle',
  'per_vehicle_month',
  'per_hour',
  'per_km',
])
export type FleetPricingBasis = z.infer<typeof fleetPricingBasis>

/** One band of a contract's price list.
 *
 *  The band is half-open — `fromUnits` inclusive, `toUnits` exclusive — so a
 *  volume price list tiles without double-billing the boundary: the band
 *  `[10, 20)` covers the 10th unit and the `[20, …)` band starts at it. A tier
 *  with no `toUnits` is the open-ended top band. */
export const fleetPricingTier = z
  .object({
    /** Stable key the bands are ordered by, e.g. `standard`, `major`. */
    code: nonEmpty.max(40),
    label: nonEmpty.max(120),
    basis: fleetPricingBasis,
    unitPriceHalalas: halalas,
    fromUnits: z.number().int().min(0).optional(),
    toUnits: z.number().int().min(1).optional(),
    notes: z.string().max(1_000).optional(),
  })
  .strict()
  .refine((t) => t.toUnits === undefined || t.fromUnits === undefined || t.toUnits > t.fromUnits, {
    message: 'A pricing band must end after it starts.',
    path: ['toUnits'],
  })

export type FleetPricingTier = z.infer<typeof fleetPricingTier>

/** The two repair classes a fleet contract states a downtime promise for. The
 *  class is the **contract's** word, not a job card's: a job card records
 *  `service` and `priority`, and neither is a repair class, so nothing here
 *  maps a job onto one. Each target is measured against the fleet's oldest live
 *  job instead, which is a fact the records carry. */
export const fleetRepairClass = z.enum(['standard', 'major'])
export type FleetRepairClass = z.infer<typeof fleetRepairClass>

/** How long a vehicle of this fleet may sit in a bay for this class of repair,
 *  in whole hours. A target with no matching measurement is `met`, not
 *  `breached`: no open job means nothing is late. */
export const fleetSlaTarget = z
  .object({
    repairClass: fleetRepairClass,
    maxDowntimeHours: z.number().int().min(1).max(8_760),
    notes: z.string().max(1_000).optional(),
  })
  .strict()

export type FleetSlaTarget = z.infer<typeof fleetSlaTarget>

/* --------------------------------------------------- contract version history */

/** `POST /fleets/:id/versions` — a proposed revision of the contract.
 *
 *  Every field is optional and the server merges what is given over the live
 *  contract's own terms, so a revision that only re-prices does not have to
 *  restate the term. What a revision carries is frozen the moment it is
 *  accepted: the version row, its tiers and its targets are append-only
 *  (migration 0160), so the history cannot be edited after the fact — a change
 *  to the terms is a **new version**, exactly like an immutable prompt
 *  template's edit. */
export const fleetVersionCreate = z
  .object({
    contractType: fleetContractType.optional(),
    contractValueHalalas: halalas.optional(),
    contractStartDate: isoDate.optional(),
    contractEndDate: isoDate.optional(),
    renewalDate: isoDate.optional(),
    /** What this revision changes, in one line, for the history list. */
    summary: z.string().max(500).optional(),
    tiers: z.array(fleetPricingTier).max(50).optional(),
    slaTargets: z.array(fleetSlaTarget).max(10).optional(),
  })
  .strict()
  .refine(
    (v) => v.tiers === undefined || new Set(v.tiers.map((t) => t.code)).size === v.tiers.length,
    { message: 'Two pricing tiers share the same code.', path: ['tiers'] },
  )
  .refine(
    (v) =>
      v.slaTargets === undefined ||
      new Set(v.slaTargets.map((s) => s.repairClass)).size === v.slaTargets.length,
    { message: 'Two SLA targets share the same repair class.', path: ['slaTargets'] },
  )

export type FleetVersionCreate = z.infer<typeof fleetVersionCreate>

/** `POST /fleets/:id/versions/:versionId/decide` — the approval step.
 *
 *  Distinct outcomes, so distinct words: `approved` writes the version's terms
 *  onto the live contract and its tiers become the current price list;
 *  `rejected` leaves the contract exactly as it was. A rejection says why —
 *  a refusal with no reason cannot be acted on — while an approval may stand
 *  on its own. */
export const fleetVersionDecision = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    reason: z.string().max(1_000).optional(),
  })
  .strict()
  .refine((v) => v.decision !== 'rejected' || (v.reason ?? '').trim().length > 0, {
    message: 'A rejection needs a reason.',
    path: ['reason'],
  })

export type FleetVersionDecision = z.infer<typeof fleetVersionDecision>

/** A version's state. There is no `submitted` step: proposing a version *is*
 *  submitting it, and the only question left is the approval. */
export const fleetVersionStatus = z.enum(['draft', 'approved', 'rejected'])
export type FleetVersionStatus = z.infer<typeof fleetVersionStatus>

/** A proposed contract version is decided once. Changing an approved one means
 *  proposing the next version. */
export const FLEET_VERSION_STATUS_TRANSITIONS: Readonly<Record<FleetVersionStatus, readonly FleetVersionStatus[]>> = {
  draft: ['approved', 'rejected'],
  approved: [],
  rejected: [],
}

export const fleetVersionRow = appRow({
  fleetId: z.string(),
  /** 1 for the first revision of a fleet's history, then 2, 3 … */
  versionNo: z.number().int().min(1),
  status: fleetVersionStatus,
  summary: z.string(),
  contractType: z.string(),
  contractValue: z.string(),
  contractValueHalalas: z.number().int().min(0),
  start: z.string(),
  end: z.string(),
  renewal: z.string(),
  proposedBy: z.string(),
  proposedAt: z.string(),
  decidedBy: z.string(),
  decidedAt: z.string(),
  reason: z.string(),
  /** True for the newest **approved** version — the last set of terms an
   *  approver accepted. It is not a claim that the live row still carries them:
   *  a renewal or a direct edit moves the row on, and the history says so
   *  rather than the row being rewritten to match. */
  latestApproved: z.boolean(),
  tiers: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      label: z.string(),
      basis: fleetPricingBasis,
      price: z.string(),
      priceHalalas: z.number().int().min(0),
      fromUnits: z.number().int().nullable(),
      toUnits: z.number().int().nullable(),
    }),
  ),
  slaTargets: z.array(
    z.object({
      id: z.string(),
      repairClass: fleetRepairClass,
      maxDowntimeHours: z.number().int().min(1),
      breached: z.boolean(),
      overdueJobs: z.array(
        z.object({
          code: z.string(),
          vehicle: z.string(),
          hoursOpen: z.number().int().min(0),
        }),
      ),
    }),
  ),
})

export type FleetVersionRow = z.infer<typeof fleetVersionRow>

/** `GET /fleets/:id/metrics` — utilisation and SLA, measured from the records.
 *
 *  Utilisation is **now**, not a period: the fleet's vehicles that have a live
 *  job card against the fleet's vehicles that are reachable at all. A
 *  vehicle-days-in-service rate over a month is not computable here — a job
 *  card carries no delivery timestamp — so it is not reported, rather than
 *  approximated from an opening date. When no vehicle is linked to the fleet
 *  through its customers the rate is `configured: false` and says why. */
export const fleetMetricsRow = z.object({
  fleetId: z.string(),
  /** Vehicles reachable through the fleet's customer accounts. */
  totalVehicles: z.number().int().min(0),
  /** `fleets.vehicleCount` as the account states it, for comparison. */
  declaredVehicles: z.number().int().min(0),
  vehiclesInService: z.number().int().min(0),
  /** Vehicles in service as a share of the fleet's vehicles, in basis points.
   *  Null when no vehicle is reachable — a rate over zero is not zero. */
  utilisationBps: z.number().int().min(0).max(10_000).nullable(),
  /** False when the fleet links to no vehicle; `utilisationBps` is then null. */
  configured: z.boolean(),
  /** The newest SLA targets on record, with each one's verdict today. */
  slaTargets: z.array(
    z.object({
      repairClass: fleetRepairClass,
      maxDowntimeHours: z.number().int().min(1),
      breached: z.boolean(),
      overdueJobs: z.array(
        z.object({
          code: z.string(),
          vehicle: z.string(),
          hoursOpen: z.number().int().min(0),
        }),
      ),
    }),
  ),
  /** Live job cards for this fleet's vehicles, oldest first. */
  openJobs: z.array(
    z.object({
      code: z.string(),
      vehicle: z.string(),
      service: z.string(),
      status: z.string(),
      hoursOpen: z.number().int().min(0),
    }),
  ),
})

export type FleetMetricsRow = z.infer<typeof fleetMetricsRow>
