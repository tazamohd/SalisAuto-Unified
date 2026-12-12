/** `POST /customers/:id/portal-access` (Phase B) — the staff-initiated way a
 *  customer gets a login, beside the public phone-OTP self-signup this
 *  module never touches.
 *
 *  Not a registered collection action, so — exactly as `screens/hr/api.ts`
 *  and `screens/admin/api.ts` document — there is no base URL that turns
 *  `createHttpRepository` into it. It is sent with `apiCall`, through the same
 *  `request()` and bearer token `repository.ts` attaches to every request.
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'

export interface PortalAccessGrant {
  user: { id: string; email: string; name: string; role: string }
  expiresAt: string
}

export async function grantCustomerPortalAccess(customerId: string): Promise<PortalAccessGrant> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture build cannot perform this action. Set VITE_API_URL to run against the API.',
    )
  }
  return apiCall<PortalAccessGrant>('POST', `customers/${encodeURIComponent(customerId)}/portal-access`)
}
