import { apiCall } from './api-call'

/* The writes the vehicle profile makes that are not collection CRUD, and the
 * car's service reminders with the row each one came from. Live builds only:
 * callers check `isLive`, and `apiCall` refuses without a server. */

export interface VehicleReminderRow {
  id: string
  vehicleId: string
  serviceType: string
  dueKm: number | null
  dueDate: string | null
  status: string
  createdFrom: string
  sourceId: string | null
}

/** The key the job card's "Next service" panel reads under as well. */
export const vehicleRemindersKey = (vehicleId: string) => ['service-reminders', 'vehicle', vehicleId] as const

export async function fetchVehicleReminders(vehicleId: string): Promise<readonly VehicleReminderRow[]> {
  const body = await apiCall<{ rows?: VehicleReminderRow[] }>('GET', 'service-reminders', { query: { vehicleId } })
  return body.rows ?? []
}

/** `POST /service-reminders` for a line the customer declined. */
export function remindOfDeclinedWork(input: {
  vehicleId: string
  sourceId: string
  serviceType: string
  dueKm?: number
  dueDate?: string
}): Promise<VehicleReminderRow> {
  return apiCall('POST', 'service-reminders', { body: { ...input, createdFrom: 'declined_job' } })
}

/** Moves the car to another customer from `date`, in one save on the server. */
export function transferVehicleOwner(
  vehicleId: string,
  input: { customerId: string; date: string },
): Promise<{ _id: string; customerId: string; owner: string; date: string }> {
  return apiCall('POST', `vehicles/${encodeURIComponent(vehicleId)}/transfer-owner`, { body: input })
}
