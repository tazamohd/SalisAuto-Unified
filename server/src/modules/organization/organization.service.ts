/** Organization rules: reading the caller's own tenant's registration
 *  identity.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the row; the route presents it with the deployment's VAT
 *  rate. Queries live in `organization.repository.ts`. The read is
 *  deliberately ungated; the "why" is written at the top of
 *  `routes/organization.ts`.
 */
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import * as repo from './organization.repository'

/** The caller's own organization: name, kind and registration numbers. */
export async function ownIdentity(tx: Tx, principal: Principal) {
  const row = await repo.findIdentity(tx, principal.orgId)
  if (!row) throw notFound('Organization')
  return row
}
