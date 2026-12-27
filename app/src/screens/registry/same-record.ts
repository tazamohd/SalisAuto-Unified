/** Whose row is this? Job cards, estimates and bookings carry display names
 *  beside their links, and two customers can share a name as two cars can share
 *  a make. So a link decides whenever there is one, and a name is only read for
 *  a row that was saved without it. */
interface CustomerLink {
  customerId?: string | null
  name?: string | null
}

const same = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(a?.trim()) && a?.trim() === b?.trim()

export function sameCustomer(row: CustomerLink, customer: CustomerLink): boolean {
  if (row.customerId && customer.customerId) return row.customerId === customer.customerId
  return same(row.name, customer.name)
}

export interface CarLink {
  id: string | undefined
  label: string
  customerId?: string | null
  owner?: string | null
}

/** A card linked to a vehicle belongs to that vehicle alone. One saved with a
 *  label only is this car's when both the label and the customer agree. */
export function jobIsForCar(
  job: { vehicleId?: string | null; veh: string; customerId?: string | null; cust: string },
  car: CarLink,
): boolean {
  if (job.vehicleId) return job.vehicleId === car.id
  return labelledForCar({ label: job.veh, customerId: job.customerId, name: job.cust }, car)
}

export function labelledForCar(row: CustomerLink & { label: string }, car: CarLink): boolean {
  return same(row.label, car.label) && sameCustomer(row, { customerId: car.customerId, name: car.owner })
}
