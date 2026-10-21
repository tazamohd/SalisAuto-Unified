/** Reading the responsible payer off a vehicle's party roles (V5-05).
 *
 *  A driver is not necessarily the owner and the owner is not necessarily the
 *  payer, so "who do we bill for this car?" is a question about the party roles
 *  in `vehicle_parties`, not about `vehicles.customer_id`. The job card and the
 *  invoice read the answer from here: the live `responsible_payer`, or the
 *  `legal_owner` when none is set.
 *
 *  Every lookup runs on the caller's transaction, so FORCE'd RLS keeps it to
 *  the caller's own tenant — another organization's parties are invisible, the
 *  same way they are to every other read on the request path. */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { customers, organizations, vehicleParties } from './db/schema'
import type { Tx } from './db/tenant'

/** The party a role resolves to, before it is turned into billing fields. */
export interface ResolvedParty {
  role: string
  partyType: string
  partyId: string
  partyName: string | null
}

/** Who a job card or invoice for this vehicle should be billed to: the live
 *  `responsible_payer`, falling back to the `legal_owner`. Several parties may
 *  be recorded against either role (co-owners, a succession of payers), so a
 *  single current one is chosen deterministically — the latest by start date,
 *  then by creation — and the payer always wins over the owner. `null` when the
 *  vehicle has neither role recorded, which is the signal to leave the caller's
 *  own customer fields untouched. */
export async function resolveResponsibleParty(tx: Tx, vehicleId: string): Promise<ResolvedParty | null> {
  const rows = await tx
    .select({
      role: vehicleParties.role,
      partyType: vehicleParties.partyType,
      partyId: vehicleParties.partyId,
      partyName: vehicleParties.partyName,
    })
    .from(vehicleParties)
    .where(
      and(
        eq(vehicleParties.vehicleId, vehicleId),
        sql`${vehicleParties.role} in ('responsible_payer','legal_owner')`,
        eq(vehicleParties.active, true),
        isNull(vehicleParties.deletedAt),
      ),
    )
    /* `responsible_payer` sorts before `legal_owner` alphabetically, so it
     *  wins the role tie; within a role the most recent row leads. */
    .orderBy(
      sql`case ${vehicleParties.role} when 'responsible_payer' then 0 else 1 end`,
      desc(vehicleParties.startDate),
      desc(vehicleParties.createdAt),
    )
    .limit(1)
  return rows[0] ?? null
}

/** The resolved payer as the `customerId` / `customerName` a job card or invoice
 *  carries. A `customer` party yields its id and name (the stored label, or the
 *  customer's current name read under RLS); an `organization` party bills by
 *  name with no customer id, the way the system already stores an insurer by
 *  name. `null` when the vehicle names no payer or owner. */
export async function resolvePayerForBilling(
  tx: Tx,
  vehicleId: string,
): Promise<{ customerId: string | null; customerName: string } | null> {
  const party = await resolveResponsibleParty(tx, vehicleId)
  if (!party) return null
  if (party.partyType === 'customer') {
    let name = party.partyName ?? ''
    if (!name) {
      const [row] = await tx
        .select({ name: customers.name })
        .from(customers)
        .where(and(eq(customers.id, party.partyId), isNull(customers.deletedAt)))
        .limit(1)
      name = row?.name ?? ''
    }
    return { customerId: party.partyId, customerName: name }
  }
  let name = party.partyName ?? ''
  if (!name) {
    const [row] = await tx
      .select({ name: organizations.name })
      .from(organizations)
      .where(and(eq(organizations.id, party.partyId), isNull(organizations.deletedAt)))
      .limit(1)
    name = row?.name ?? ''
  }
  return { customerId: null, customerName: name }
}
