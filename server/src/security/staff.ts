/** Refuses the portal scopes on the workshop's own routes. */
import type { Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { STAFF_VIEW_ONLY } from '../http/refusals'

/** A signed-in outsider — a supplier, a fleet's manager or an insurer's
 *  assessor (`external`), or a customer (`self`) — may hold a staff module's
 *  letter for its own portal's reads: a supplier holds `procurement:v`, a
 *  customer `jobcards:v`, `estimates:v` and `invoices:v`. That letter does not
 *  open the workshop's own view, whatever its rows would narrow to. Checked
 *  before anything is looked up, so the answer never says a record exists. */
export function requireStaff(principal: Pick<Principal, 'scope'>): void {
  if (principal.scope === 'external' || principal.scope === 'self') throw forbidden(STAFF_VIEW_ONLY)
}
