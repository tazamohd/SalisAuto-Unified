/** SALIS §12, rule 2 — the fleet-contract gate.
 *
 *  A transaction (invoice, estimate or job card) raised for a fleet customer
 *  may only be created while the fleet's service contract is usable today
 *  (`canUseContract`). The lifecycle and the renew action already exist
 *  (`modules/fleets/fleets.service.ts`, `FLEET_CONTRACT_STATUS_TRANSITIONS`); nothing read
 *  `contract_status` / `contract_end_date` *at the moment a transaction was
 *  raised*, so an expired or suspended fleet could still be billed. This is
 *  that missing read, shared by every create route that links a transaction to
 *  a customer so none can drift from the others.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { checkContractUsable } from '@salis/contract/rules'
import { customers, fleets } from './db/schema'
import { ruleViolated } from './http/errors'
import type { Tx } from './db/tenant'

/** Refuses a transaction raised against a fleet customer whose service
 *  contract is not usable on `on` (default: now).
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

  const [customer] = await tx
    .select({ fleetId: customers.fleetId })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  if (!customer?.fleetId) return

  const [fleet] = await tx
    .select({
      status: fleets.contractStatus,
      startDate: fleets.contractStartDate,
      endDate: fleets.contractEndDate,
    })
    .from(fleets)
    .where(and(eq(fleets.id, customer.fleetId), isNull(fleets.deletedAt)))
    .limit(1)
  if (!fleet) return

  const failure = checkContractUsable(
    { status: fleet.status, startDate: fleet.startDate, endDate: fleet.endDate },
    on,
  )
  if (failure) throw ruleViolated(failure.message, failure.field)
}
