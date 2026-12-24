/** Customer sign-off at delivery — the write path (Sprint 2, P0 backlog item
 *  4).
 *
 *  Same reasoning as `./inspection-api.ts`: capturing the signature is an
 *  action the generic collection route refuses on purpose
 *  (`POST /delivery-signoffs` 400s — see
 *  `packages/contract/src/entities/deliverySignoff.ts`), so this module
 *  calls the bespoke multipart route through `apiCall`, the same `request()`
 *  and bearer token `data/repository.ts` uses for every collection request. The
 *  checklist and odometer, once known, travel through the ordinary generic
 *  `PATCH` instead — `data/useCollection.ts`'s `useUpdate`, not this module.
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type { DeliverySignoffRow } from '@/data/repository'
import type { Language } from '@/data/types'

/** What to tell the reader about a refused write: the server's own wording in
 *  their language when it sent both, else its message, else `fallback`. */
export function serverMessage(cause: unknown, language: Language, fallback: string): string {
  if (!(cause instanceof RepositoryError)) return fallback
  return (cause.messages ? cause.messages[language] : cause.message) || fallback
}

function unsupportedError(action: string): RepositoryError {
  return new RepositoryError(
    'unsupported',
    `The fixture repository cannot ${action}. Set VITE_API_URL to run against the API.`
  )
}

/** `POST /job-cards/:id/delivery-signoff` — multipart, the only request in
 *  this module that is not JSON, because a signature image's bytes have no
 *  JSON representation worth sending. Refused with a conflict if a signature
 *  was already captured for this job card. */
export async function uploadDeliverySignature(jobCardId: string, signature: Blob): Promise<DeliverySignoffRow> {
  if (!isLive) return Promise.reject(unsupportedError('capture a delivery signature'))
  const form = new FormData()
  form.append('file', signature, 'signature.png')
  return apiCall<DeliverySignoffRow>('POST', `job-cards/${encodeURIComponent(jobCardId)}/delivery-signoff`, {
    body: form,
  })
}

/** One row of `GET /service-reminders`, as much of it as the delivery desk
 *  reads: what the vehicle needs next, due at a mileage, on a date, or both. */
export interface ServiceReminderRow {
  id: string
  vehicleId: string
  serviceType: string
  dueKm: number | null
  dueDate: string | null
  status: string
}

/** `GET /service-reminders?vehicleId=` — the vehicle's reminders, `due` first.
 *  The route evaluates the date half of the rule before it reads, so what it
 *  returns as due is due. The fixture build has no such route and is refused
 *  the same way the signature upload is, never answered with an empty list. */
export async function fetchServiceReminders(vehicleId: string): Promise<readonly ServiceReminderRow[]> {
  if (!isLive) return Promise.reject(unsupportedError('read service reminders'))
  const body = await apiCall<{ rows?: ServiceReminderRow[] }>(
    'GET',
    `service-reminders?vehicleId=${encodeURIComponent(vehicleId)}`
  )
  return body.rows ?? []
}
