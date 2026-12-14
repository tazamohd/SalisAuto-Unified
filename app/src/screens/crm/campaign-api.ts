/** Dispatching a campaign — `POST /crm/campaigns/:id/send`.
 *
 *  Not a field update: the server hands the campaign to a messaging transport
 *  and only then flips its status, so this goes through its own call rather
 *  than `useUpdate('campaigns')`. The transport is unconfigured by default
 *  (§40, EXTERNAL_DEPENDENCY) — a screen meets that the same way
 *  `OBDDiagnostics.tsx` meets a bridge that is not deployed, via
 *  `isExternalDependency`, never a fabricated "Sent".
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'

/** The consent arithmetic a segment-targeted send reports back (the
 *  `CampaignSegmentSend` shape in the contract): counts only — recipient
 *  addresses are resolved on the server and never pass through the client. */
export interface CampaignSegmentSendSummary {
  segmentId: string
  channel: 'sms' | 'whatsapp'
  matched: number
  consented: number
  dispatched: number
}

/** The campaign row this action returns, in the shape `useCollection`
 *  presents it — enough to update the cache without a re-fetch. With
 *  `segmentId`, the server resolves that segment's consent-filtered audience
 *  for the campaign's channel at the moment of sending, and the result
 *  carries a `segment` summary of the arithmetic. */
export async function sendCampaign(
  id: string,
  options: { segmentId?: string; message?: string } = {},
): Promise<Record<string, unknown> & { segment?: CampaignSegmentSendSummary; dispatch?: { accepted: number; refused: number; mock: boolean } }> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture repository cannot dispatch a campaign. Set VITE_API_URL to run against the API.',
    )
  }
  const body: Record<string, string> = {}
  if (options.segmentId) body.segmentId = options.segmentId
  if (options.message) body.message = options.message
  const hasBody = Object.keys(body).length > 0

  return apiCall('POST', `crm/campaigns/${encodeURIComponent(id)}/send`, hasBody ? { body } : {})
}

/** The messaging provider is an external dependency (§40): the server ships it
 *  as adapter-plus-mock and refuses a live send with a 503
 *  `external_dependency_unavailable` until one is deployed. A screen meets
 *  that as the honest "not connected yet" state — never a failure toast and
 *  never a faked "Sent" — the same check `workshop/api.ts`'s
 *  `isExternalDependency` runs for the OBD bridge and the OTP transport. */
export function isMessagingUnavailable(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.status === 503 || (error.code as string) === 'external_dependency_unavailable')
  )
}
