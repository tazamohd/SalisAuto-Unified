import { MAX_PAGE_SIZE, useCollection, useEntity, type RowOf } from '@/data/useCollection'
import type { JobRow } from './stages'

export type JobVehicleRow = RowOf<'vehicles'>
export type JobCustomerRow = RowOf<'customers'>

/** How a job card's customer and vehicle are resolved — the one rule every
 *  stage screen shares, so two of a customer's cars can never be confused.
 *
 *  By **id** when the card carries it (`customerId`, `vehicleId`, the links
 *  `drizzle/0138` put on the card): the record is fetched by that id and no
 *  name is consulted. Two vehicles with the same owner and the same label are
 *  two records with two ids, and only the id says which one the card means.
 *
 *  By **name** only for an older card that was opened with a name and a label
 *  and never linked — and then only when exactly one record on file fits. A
 *  name two records share matches neither: one person's phone number or VIN
 *  must not appear on another's job card. The name search runs at the
 *  page-size ceiling, so a record past row 25 is still found.
 *
 *  The server writes against the card's own `vehicle_id` alone
 *  (`POST /jobs/:id/transition`), so a name match here is for showing the
 *  record — never for choosing whose mileage moves. `linked` says which of
 *  the two the screen is looking at. */
export function useJobVehicle(job?: JobRow): {
  vehicle: JobVehicleRow | undefined
  linked: boolean
  ambiguous: boolean
  loading: boolean
  error: Error | null
  refetch: () => unknown
} {
  const id = job?.vehicleId ?? undefined
  const byName = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const linked = useEntity('vehicles', id)
  const search = useCollection('vehicles', byName, { enabled: Boolean(job?.cust) && !id })
  if (id) {
    return {
      vehicle: linked.data as JobVehicleRow | undefined,
      linked: true,
      ambiguous: false,
      loading: linked.isLoading,
      error: (linked.error as Error | null) ?? null,
      refetch: () => linked.refetch(),
    }
  }
  const matches = ((search.data ?? []) as readonly JobVehicleRow[]).filter(
    (row) => row.make === job?.veh && row.owner === job?.cust,
  )
  return {
    vehicle: matches.length === 1 ? matches[0] : undefined,
    linked: false,
    ambiguous: matches.length > 1,
    loading: search.isLoading,
    error: (search.error as Error | null) ?? null,
    refetch: () => search.refetch(),
  }
}

/** The same rule for the customer the card names. */
export function useJobCustomer(job?: JobRow): {
  customer: JobCustomerRow | undefined
  linked: boolean
  ambiguous: boolean
  loading: boolean
  error: Error | null
  refetch: () => unknown
} {
  const id = job?.customerId ?? undefined
  const byName = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const linked = useEntity('customers', id)
  const search = useCollection('customers', byName, { enabled: Boolean(job?.cust) && !id })
  if (id) {
    return {
      customer: linked.data as JobCustomerRow | undefined,
      linked: true,
      ambiguous: false,
      loading: linked.isLoading,
      error: (linked.error as Error | null) ?? null,
      refetch: () => linked.refetch(),
    }
  }
  const matches = ((search.data ?? []) as readonly JobCustomerRow[]).filter((row) => row.name === job?.cust)
  return {
    customer: matches.length === 1 ? matches[0] : undefined,
    linked: false,
    ambiguous: matches.length > 1,
    loading: search.isLoading,
    error: (search.error as Error | null) ?? null,
    refetch: () => search.refetch(),
  }
}
