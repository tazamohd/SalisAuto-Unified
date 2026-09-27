/** Writers for the pack AC registers (BLK-013 wave 2): service bays and the
 *  licence facts on OEM tools.
 *
 *  Spread into `WRITERS`, so the generic router supplies RBAC, tenant RLS,
 *  audit and optimistic concurrency. What is specific is here, and follows the
 *  compliance writers' rules:
 *
 *  1. Every status move is checked against the register's transition table in
 *     `packages/contract/src/entities/workshop-ops.ts` — 422 `rule_violated`
 *     otherwise.
 *  2. A record starts at the start: creates take no `status`.
 *  3. Values a transition implies are derived, never accepted as input.
 */
import {
  SERVICE_BAY_TRANSITIONS,
  oemToolCreate,
  oemToolUpdate,
  serviceBayCreate,
  serviceBayUpdate,
  transitionAllowed,
  type TransitionTable,
} from '@salis/contract'
import { ruleViolated } from './http/errors'
import type { Writer } from './writers'

function checkTransition<S extends string>(table: TransitionTable<S>, from: S, to: S, what: string): void {
  if (!(to in table)) throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  if (!transitionAllowed(table, from, to)) {
    throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
  }
}

function movingTo(input: Record<string, unknown>, existing: Record<string, unknown> | null): string | null {
  if (!existing || !('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

export const WORKSHOP_OPS_WRITERS: Readonly<Record<string, Writer>> = {
  /* Bays: `active ↔ out_of_service → retired`. The label is fixed once
   * created (the update schema omits it) because bookings point at it. */
  serviceBays: {
    create: serviceBayCreate,
    update: serviceBayUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.status = 'active'
        return value
      }
      const to = movingTo(value, existing)
      if (to) checkTransition(SERVICE_BAY_TRANSITIONS, existing.status as never, to as never, 'service bay')
      return value
    },
  },

  /* Shifts: `planned → published → cancelled`. `publishedAt` is the moment it
   * was published. A cancelled shift is not edited; one for the wrong person
   * is cancelled and recorded again. */
  oemTools: {
    create: oemToolCreate,
    update: oemToolUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.status = 'pending'
        value.vehicleCount = 0
      }
      if ('expiresOn' in value && value.expiresOn !== undefined) value.expiresLabel = null
      return value
    },
  },
}

