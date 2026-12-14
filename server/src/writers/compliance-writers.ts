/** Writers for the compliance registers (BLK-013 wave 2, pack AF).
 *
 *  Kept in their own module and spread into `WRITERS` so the seven registers
 *  read as one piece. The generic router supplies RBAC, tenant RLS, audit and
 *  optimistic concurrency; what is specific to these registers is here:
 *
 *  1. **Every status move is checked against the register's transition table**
 *     (`packages/contract/src/entities/compliance.ts`). A move not listed is a
 *     422 `rule_violated` — the screen's buttons read the same table, but this
 *     is the rule.
 *  2. **A record starts at the start.** Create schemas accept no `status`; the
 *     initial state is written here.
 *  3. **Transition timestamps are derived** from the move — `metAt`,
 *     `verifiedAt`/`verifiedBy`, `closedAt`, `confirmedAt`, `activatedAt`,
 *     `endedAt` — and cleared when a record moves back out of the state they
 *     date, so a date is always a date something happened.
 *  4. **Names are read, not posted** — who raised or reported something comes
 *     from the principal; a customer's or supplier's name from its row; a
 *     tool's code from the tool.
 *
 *  Codes (`CMP-7K3QX9`) are random rather than counted. A count would run
 *  under RLS, and a branch-scoped manager sees only their own branch's rows —
 *  so two branches would count to the same next number and collide on the
 *  organization-wide unique `(org_id, code)` index. Random codes do not depend
 *  on what the caller can see; the unique index still guards the one-in-a-
 *  billion collision, as a 409.
 */
import { randomBytes } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import {
  CALIBRATION_EQUIPMENT_TRANSITIONS,
  COMPLIANCE_OBLIGATION_TRANSITIONS,
  CONTRACT_TRANSITIONS,
  NONCONFORMITY_TRANSITIONS,
  SAFETY_INCIDENT_TRANSITIONS,
  WASTE_DISPOSAL_TRANSITIONS,
  calibrationEquipmentCreate,
  calibrationEquipmentUpdate,
  calibrationRecordCreate,
  calibrationRecordUpdate,
  complianceObligationCreate,
  complianceObligationUpdate,
  contractCreate,
  contractUpdate,
  nonconformityCreate,
  nonconformityUpdate,
  safetyIncidentCreate,
  safetyIncidentUpdate,
  transitionAllowed,
  wasteDisposalCreate,
  wasteDisposalUpdate,
  type TransitionTable,
} from '@salis/contract'
import { todayIso } from '../modules/compliance-reports/compliance-reports.derive'
import { calibrationEquipment, customers, jobCards, suppliers } from '../db/schema'
import { notFound, ruleViolated } from '../http/errors'
import type { Tx } from '../db/tenant'
import type { Writer } from './writers'

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** `PREFIX-XXXXXX`, six Crockford base-32 characters (about 10⁹ codes). */
export function randomCode(prefix: string): string {
  const bytes = randomBytes(6)
  let out = ''
  for (const byte of bytes) out += CROCKFORD[byte % 32]
  return `${prefix}-${out}`
}

/** Refuses a status move the table does not list. `from` is the stored status,
 *  or the initial state on create. */
function checkTransition<S extends string>(
  table: TransitionTable<S>,
  from: S,
  to: S,
  what: string,
): void {
  if (!(to in table)) throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  if (!transitionAllowed(table, from, to)) {
    throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
  }
}

/** The status a patch moves to, or `null` when it does not move one. */
function movingTo(input: Record<string, unknown>, existing: Record<string, unknown> | null): string | null {
  if (!existing || !('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

/** A value from the patch if it carries one, else from the stored row. */
function merged<T = unknown>(
  key: string,
  input: Record<string, unknown>,
  existing: Record<string, unknown> | null,
): T | null {
  if (key in input && input[key] !== undefined) return input[key] as T
  return (existing?.[key] as T | undefined) ?? null
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

async function loadJobCardByCode(tx: Tx, code: string): Promise<{ id: string; code: string }> {
  const [row] = await tx
    .select({ id: jobCards.id, code: jobCards.code })
    .from(jobCards)
    .where(and(eq(jobCards.code, code), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Job card')
  return row
}

export const COMPLIANCE_WRITERS: Readonly<Record<string, Writer>> = {
  /* Obligations: `open → in_progress → met | waived`, reopenable. `metAt` is
   * the day it moved to `met`, and clears if it is reopened. */
  complianceObligations: {
    create: complianceObligationCreate,
    update: complianceObligationUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.code = randomCode('CMP')
        value.status = 'open'
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(COMPLIANCE_OBLIGATION_TRANSITIONS, existing.status as never, to as never, 'compliance obligation')
        value.metAt = to === 'met' ? new Date() : null
      }
      return value
    },
  },

  /* Nonconformities (CAPA). Entering `action` needs a recorded corrective
   * action, and entering `verified` needs a recorded root cause as well — an
   * action cannot be verified against a cause nobody wrote down. Verification
   * records who verified and when; moving back to `action` clears both. */
  qualityNonconformities: {
    create: nonconformityCreate,
    update: nonconformityUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if ('jobCardCode' in value) {
        const code = value.jobCardCode
        if (code == null || code === '') {
          value.jobCardCode = null
          value.jobCardId = null
        } else {
          const job = await loadJobCardByCode(ctx.tx, String(code))
          value.jobCardId = job.id
          value.jobCardCode = job.code
        }
      }
      if (!existing) {
        value.code = randomCode('NCR')
        value.status = 'raised'
        value.raisedByName = ctx.principal.name ?? null
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(NONCONFORMITY_TRANSITIONS, existing.status as never, to as never, 'nonconformity')
        if ((to === 'action' || to === 'verified') && !hasText(merged('correctiveAction', value, existing))) {
          throw ruleViolated('Record the corrective action before moving it on.', 'correctiveAction')
        }
        if (to === 'verified' && !hasText(merged('rootCause', value, existing))) {
          throw ruleViolated('Record the root cause before verifying the action.', 'rootCause')
        }
        if (to === 'verified') {
          value.verifiedAt = new Date()
          value.verifiedBy = ctx.principal.userId
        } else if (to === 'action' || to === 'investigating') {
          value.verifiedAt = null
          value.verifiedBy = null
        }
        value.closedAt = to === 'closed' ? new Date() : null
      }
      return value
    },
  },

  /* Waste consignments. `collected` needs the collection date, `confirmed`
   * needs the manifest reference: a disposal confirmed with no manifest is the
   * undocumented disposal this register exists to expose. */
  wasteDisposals: {
    create: wasteDisposalCreate,
    update: wasteDisposalUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      const collectedOn = merged<string>('collectedOn', value, existing)
      if (collectedOn && String(collectedOn).slice(0, 10) > todayIso()) {
        throw ruleViolated('A collection date cannot be in the future.', 'collectedOn')
      }
      if (!existing) {
        value.code = randomCode('WST')
        value.status = 'pending_collection'
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(WASTE_DISPOSAL_TRANSITIONS, existing.status as never, to as never, 'waste disposal')
        if (to === 'collected' && !collectedOn) {
          throw ruleViolated('Record the day the carrier collected it.', 'collectedOn')
        }
        if (to === 'confirmed' && !hasText(merged('manifestRef', value, existing))) {
          throw ruleViolated('Record the waste manifest reference before confirming.', 'manifestRef')
        }
        value.confirmedAt = to === 'confirmed' ? new Date() : null
      }
      return value
    },
  },

  /* Safety incidents. The branch is the reporter's own (the generic router
   * writes it from the token, and `r_branch` holds it there). `occurredAt`
   * cannot be in the future; entering `actions` needs the corrective actions
   * recorded; `closedAt` is the day it closed. */
  safetyIncidents: {
    create: safetyIncidentCreate,
    update: safetyIncidentUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.occurredAt !== undefined) {
        const occurred = new Date(String(value.occurredAt))
        if (occurred.getTime() > Date.now() + 60_000) {
          throw ruleViolated('An incident cannot have happened in the future.', 'occurredAt')
        }
        value.occurredAt = occurred
      }
      if (!existing) {
        value.code = randomCode('INC')
        value.status = 'reported'
        value.reportedByName = ctx.principal.name ?? null
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(SAFETY_INCIDENT_TRANSITIONS, existing.status as never, to as never, 'safety incident')
        if (to === 'actions' && !hasText(merged('correctiveActions', value, existing))) {
          throw ruleViolated('Record the corrective actions before moving it on.', 'correctiveActions')
        }
        value.closedAt = to === 'closed' ? new Date() : null
      }
      return value
    },
  },

  /* Equipment. The asset tag is the caller's when given, else random. The
   * interval is whatever a person recorded — nothing here supplies one. */
  calibrationEquipment: {
    create: calibrationEquipmentCreate,
    update: calibrationEquipmentUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        if (!value.code) value.code = randomCode('EQP')
        value.status = 'active'
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(CALIBRATION_EQUIPMENT_TRANSITIONS, existing.status as never, to as never, 'piece of equipment')
      }
      return value
    },
  },

  /* Calibration records. The tool must be one of this tenant's and not
   * retired; the date cannot be in the future; the tool's code is read from
   * it. */
  calibrationRecords: {
    create: calibrationRecordCreate,
    update: calibrationRecordUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.calibratedOn !== undefined && String(value.calibratedOn) > todayIso()) {
        throw ruleViolated('A calibration date cannot be in the future.', 'calibratedOn')
      }
      if (!existing) {
        const [tool] = await ctx.tx
          .select({ id: calibrationEquipment.id, code: calibrationEquipment.code, status: calibrationEquipment.status })
          .from(calibrationEquipment)
          .where(and(eq(calibrationEquipment.id, String(value.equipmentId)), isNull(calibrationEquipment.deletedAt)))
          .limit(1)
        if (!tool) throw notFound('Equipment')
        if (tool.status === 'retired') {
          throw ruleViolated('That equipment is retired; it is not calibrated any more.', 'equipmentId')
        }
        value.equipmentCode = tool.code
      }
      return value
    },
  },

  /* Contracts. A customer or supplier counterparty must be one of this
   * tenant's, and its name is read from it; an `other` counterparty needs a
   * name. The end date cannot precede the start. `activatedAt` is the day it
   * was signed, `endedAt` the day it expired or was terminated. */
  contracts: {
    create: contractCreate,
    update: contractUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      const start = merged<string>('startDate', value, existing)
      const end = merged<string>('endDate', value, existing)
      if (start && end && String(end).slice(0, 10) < String(start).slice(0, 10)) {
        throw ruleViolated('A contract cannot end before it starts.', 'endDate')
      }
      if (!existing) {
        const kind = value.counterpartyType
        if (kind === 'customer') {
          if (!value.customerId) throw ruleViolated('Choose the customer.', 'customerId')
          const [row] = await ctx.tx
            .select({ id: customers.id, name: customers.name })
            .from(customers)
            .where(and(eq(customers.id, String(value.customerId)), isNull(customers.deletedAt)))
            .limit(1)
          if (!row) throw notFound('Customer')
          value.counterpartyName = row.name
          value.supplierId = null
        } else if (kind === 'supplier') {
          if (!value.supplierId) throw ruleViolated('Choose the supplier.', 'supplierId')
          const [row] = await ctx.tx
            .select({ id: suppliers.id, name: suppliers.name })
            .from(suppliers)
            .where(and(eq(suppliers.id, String(value.supplierId)), isNull(suppliers.deletedAt)))
            .limit(1)
          if (!row) throw notFound('Supplier')
          value.counterpartyName = row.name
          value.customerId = null
        } else {
          if (!hasText(value.counterpartyName)) {
            throw ruleViolated('Name the counterparty.', 'counterpartyName')
          }
          value.counterpartyName = String(value.counterpartyName).trim()
          value.customerId = null
          value.supplierId = null
        }
        value.code = randomCode('CTR')
        value.status = 'draft'
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(CONTRACT_TRANSITIONS, existing.status as never, to as never, 'contract')
        if (to === 'active') value.activatedAt = new Date()
        if (to === 'expired' || to === 'terminated') value.endedAt = new Date()
      }
      return value
    },
  },
}
