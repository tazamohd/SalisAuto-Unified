import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { vehicleCostApi, type VehicleCostQuery } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from './writes'

/** What the fleet account, its bulk-maintenance plan and its monthly
 *  statement share, so the three screens read one fleet the same way.
 *
 *  - Each screen fetches the fleet row itself, with `useRecord('fleets', ref,
 *    { naturalKey })`: by id, falling back to a server search on the name (the
 *    fleet list links by `?name=`), never page 1 of the list, where a fleet
 *    past row 25 vanished on reload (DEF-002). The call stays in the screen's
 *    own body because that is where `build-registry.mjs` reads a screen's
 *    data source from.
 *  - Its vehicles are joined the one way the schema allows, lifted out of
 *    `FleetContract` unchanged: a fleet reaches its vehicles through its
 *    customers (`customers.fleetId → vehicles.customerId`). The customer
 *    filter runs server-side once the fleet id is known; the fixtures carry
 *    no `fleetId` on customers, so this resolves to an honest empty list
 *    there. */

/** Entity metadata is typed on `Repository` itself now (F-020); the rest
 *  below are columns `fleets`/`customers` carry that have no F-020 entry of
 *  their own yet (`vehicles`' `customerId` does — see `VehicleRow`). */
export type FleetRow = RowOf<'fleets'> & {
  contractType?: string
  contractValue?: string
  start?: string
  end?: string
  renewal?: string
  contact?: string
  contactPhone?: string
}
type Customer = RowOf<'customers'> & { fleetId?: string | null }
export type FleetVehicle = RowOf<'vehicles'>

/** The `?id=` (or legacy `?name=`) the fleet screens are linked with. */
export function useFleetRef(): string {
  const [params] = useSearchParams()
  return params.get('id') ?? params.get('name') ?? ''
}

/** Where each of the fleet's screens lives, keyed by the same reference. The
 *  id when the row has one, so a renamed fleet still resolves. */
export function fleetHref(screen: 'account' | 'plan' | 'statement', fleet: FleetRow): string {
  const id = rowId(fleet)
  const query = id ? `id=${encodeURIComponent(id)}` : `name=${encodeURIComponent(fleet.name)}`
  const path = screen === 'account' ? '/fleet-contract' : screen === 'plan' ? '/fleet-plan' : '/fleet-invoice'
  return `${path}?${query}`
}

/** The fleet's vehicles, through its customers: the vehicles owned by a
 *  customer that carries the fleet's id, or that are recorded under one of
 *  those customers' names.
 *
 *  Each screen makes the two reads itself, as
 *  `useCollection('customers', fleetCustomersQuery(fleetId), { enabled })` and
 *  `useCollection('vehicles', undefined, { enabled })` with `enabled` set once
 *  the fleet row has given its id — an unfiltered customer read would match
 *  every customer, and so every vehicle, to this fleet. The reads stay in the
 *  screen for the same reason the fleet read does: `build-registry.mjs` takes
 *  a screen's data sources from its own body. */
export function fleetCustomersQuery(fleetId: string | undefined) {
  return fleetId ? { filter: { fleetId } } : undefined
}

export function joinFleetVehicles(
  customers: readonly RowOf<'customers'>[] | undefined,
  vehicles: readonly RowOf<'vehicles'>[] | undefined,
): readonly FleetVehicle[] {
  const fleetCustomers = (customers ?? []) as readonly Customer[]
  const custNames = new Set(fleetCustomers.map((c) => c.name))
  const custIds = new Set(fleetCustomers.map((c) => rowId(c)).filter(Boolean) as string[])
  return ((vehicles ?? []) as readonly FleetVehicle[]).filter(
    (v) => (v.customerId != null && custIds.has(v.customerId)) || custNames.has(v.owner),
  )
}

/** `YYYY-MM` for the month a date falls in, in the device's own calendar. */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** A `YYYY-MM` month as the inclusive `from`/`to` days `GET /vehicle-costs`
 *  takes. Day zero of the next month is the last day of this one, so a short
 *  month needs no table. */
export function monthWindow(month: string): { from: string; to: string } {
  const [year, mon] = month.split('-').map(Number)
  const lastDay = new Date(year, mon, 0).getDate()
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` }
}

/** Whether the role may read `GET /vehicle-costs`, which the server gates on
 *  all five of these: the vehicles, the money, the premiums (insurance and
 *  the accounting file behind it) and the fleet membership. Asked first so a role without them is told so, rather than
 *  shown a 403 as if the server had failed. */
export function useCanReadFleetCosts(): boolean {
  const { can } = useSession()
  return can('vehicles', 'v') && can('invoices', 'v') && can('insurance', 'v') && can('accounting', 'v') && can('customers', 'v')
}

/** One fleet's costs over a window, from `GET /vehicle-costs?fleetId=` — every
 *  figure summed by the server over the fleet's vehicles, never here. Idle
 *  without an API, without a fleet id, or for a role that cannot read it. */
export function useFleetCosts(fleetId: string | undefined, range: Omit<VehicleCostQuery, 'fleetId'>, allowed: boolean) {
  return useQuery({
    queryKey: ['fleet-costs', fleetId ?? '', range.from ?? '', range.to ?? ''],
    queryFn: () => vehicleCostApi!.report({ ...range, fleetId }),
    enabled: vehicleCostApi !== null && Boolean(fleetId) && allowed,
    retry: false,
  })
}
