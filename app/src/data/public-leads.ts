import { API_URL, RepositoryError } from './repository'
import { apiCall } from './api-call'

/** `POST /public/leads` — the one public write in the product (F-025):
 *  unauthenticated, rate-limited, landing in a single server-configured org.
 *
 *  Every public lead form (Contact, Book a Demo, Request a Demo, and the
 *  section library's `LeadOutcome`) submits through this one function. It is
 *  an anonymous call: no bearer token and no cookies, even when a staff member
 *  is signed in on the same browser, because a signed-out visitor's message
 *  has nothing to do with whoever else uses the machine.
 *
 *  The answer is a verdict the form words for itself, not a thrown error:
 *  each form has its own sentence for a rate limit, a refusal with nothing to
 *  say, and an unreachable server. */

/** The fixture build ships no backend; a set `VITE_API_URL` is the live API.
 *  With no backend a valid submission has nowhere to go, and the forms say so
 *  rather than faking a success. */
export const PUBLIC_LEADS_LIVE = API_URL !== ''

export interface PublicLead {
  name: string
  email: string
  phone?: string
  company?: string
  message?: string
  /** Which form it came from — "Website", "Website — Book a Demo", … */
  source: string
  /** The visitor's agreement to be contacted.
   *
   *  Required, and the literal `true`: the intake contract refuses anything
   *  else, so a caller of this helper cannot file a marketing contact without
   *  the agreement behind it. */
  consent: true
}

export type PublicLeadResult =
  | { ok: true }
  | {
      ok: false
      /** `rate_limited`: 429 — the rate-limit plugin answers with its own
       *  envelope, not the API's, so the status is what counts.
       *  `refused`: any other refusal (validation, …).
       *  `unreachable`: the request never got an answer. */
      reason: 'rate_limited' | 'refused' | 'unreachable'
      /** The server's own message for a refusal, when it sent one. */
      message: string | null
    }

export async function submitPublicLead(lead: PublicLead): Promise<PublicLeadResult> {
  try {
    /* 202 Accepted `{ status: 'accepted' }` is a bare acknowledgement with
     * nothing to read back, so the body is taken as text and never parsed. */
    await apiCall<string>('POST', 'public/leads', {
      body: { ...lead, consent: true },
      anonymous: true,
      responseType: 'text',
      fallbackMessage: '',
    })
    return { ok: true }
  } catch (error) {
    if (error instanceof RepositoryError && error.status !== 0 && error.code !== 'network') {
      if (error.status === 429) return { ok: false, reason: 'rate_limited', message: null }
      return { ok: false, reason: 'refused', message: error.message || null }
    }
    return { ok: false, reason: 'unreachable', message: null }
  }
}
