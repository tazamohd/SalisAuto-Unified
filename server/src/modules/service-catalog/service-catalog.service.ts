/** Editing the services a workshop offers at booking: name, time and price.
 *
 *  The list is read by everyone who books (`appointments:v`, the collection's
 *  own module). Changing what a customer is quoted is a settings decision, so
 *  a write also needs `settings:e`: the owner and the manager. */
import type { Principal, Tx } from '../../db/tenant'
import { ApiError } from '../../http/errors'
import { requirePermission } from '../../security/permissions'
import * as repo from './service-catalog.repository'

export function requireCatalogEditor(principal: Principal): void {
  requirePermission(principal, 'settings', 'e')
}

/** Two services of one name could not be told apart on a booking that sends
 *  only the name, as the portal's does. */
export async function assertNameFree(tx: Tx, orgId: string, label: string, exceptId?: string): Promise<void> {
  if (!(await repo.nameTaken(tx, orgId, label, exceptId))) return
  const en = 'There is already a service with this name.'
  throw new ApiError('conflict', en, { field: 'label', messages: { en, ar: 'توجد خدمة بهذا الاسم بالفعل.' } })
}

/** The icon a service added here gets; the ones a garage opens with have
 *  their own (`DEFAULT_GARAGE_SERVICES`). */
export const NEW_SERVICE_ICON = 'Wrench'
