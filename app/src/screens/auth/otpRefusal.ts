/** What the code screens say when the server refuses a code or a resend.
 *
 *  `POST /auth/verify-otp` and `POST /auth/request-otp`
 *  (`server/src/auth/routes.ts`) answer in English, and one of the refusals
 *  carries a number inside the sentence ("That code is not correct. 2
 *  attempts left."), which no dictionary key can match. So the screen never
 *  shows the server's sentence: each refusal the route can give is mapped to a
 *  catalogue key, the count is lifted out as a value, and anything the route
 *  might add later falls back to a generic key rather than reaching an Arabic
 *  reader in English. */

import { REFUSAL_FALLBACK } from '@/lib/refusal-text'

export interface CodeRefusal {
  /** English source string, translated by the caller. */
  key: string
  /** Attempts the server says remain, when it said. */
  attemptsLeft?: number
}

const WRONG_CODE = /^That code is not correct\.\s*(\d+) attempts? left\.?$/

export function verifyRefusal(status: number, message: string | undefined): CodeRefusal {
  if (status === 0) return { key: 'The server could not be reached.' }
  if (status === 429) return { key: 'Too many attempts. Wait a minute and try again.' }
  const text = (message ?? '').trim()
  const wrong = WRONG_CODE.exec(text)
  if (wrong) return { key: 'That code is not correct.', attemptsLeft: Number(wrong[1]) }
  if (text.startsWith('That code has expired')) return { key: 'That code has expired. Request a new one.' }
  if (text.startsWith('Too many incorrect attempts')) return { key: 'Too many incorrect attempts. Request a new code.' }
  if (text.startsWith('There is no code outstanding')) {
    return { key: 'There is no code waiting for this number. Request a new code.' }
  }
  return { key: 'The code could not be verified. Try again.' }
}

export function resendRefusal(status: number): CodeRefusal {
  if (status === 0) return { key: 'The server could not be reached.' }
  if (status === 429) return { key: 'A new code can be requested when the timer ends.' }
  if (status === 503) return { key: 'No messaging provider is configured, so a new code cannot be sent.' }
  return { key: 'A new code could not be sent. Try again.' }
}

/** The second factor's ticket is spent — `redeem` in `server/src/auth/mfa.ts`.
 *  The password has to be entered again; no code can succeed against it. */
export const EXPIRED_TICKET = 'That sign-in has expired. Enter your password again.'

/** A refused `POST /auth/2fa/verify`, by the envelope's error code. */
const SECOND_FACTOR_REFUSAL: Readonly<Record<string, string>> = {
  network: 'The server could not be reached.',
  unauthenticated: 'That code is not correct.',
  rate_limited: 'Too many attempts. Wait a minute and try again.',
  external_dependency_unavailable: 'The server needs a provider that is not configured for this.',
}

/** What the second-factor screen says for a refused redemption, and whether
 *  the ticket is spent.
 *
 *  The route refuses in the shared envelope, and `authFailureReply` flattens
 *  every refusal of it to `unauthenticated`, so a wrong code and a spent
 *  ticket differ only in the server's own sentence. That one sentence is the
 *  only one shown as written — it is in the catalogue — because it changes
 *  what the person does next. Everything else is said from its code. */
export function secondFactorRefusal(result: { message: string; code: string }): { key: string; ticketExpired: boolean } {
  if (result.message === EXPIRED_TICKET) return { key: EXPIRED_TICKET, ticketExpired: true }
  return { key: SECOND_FACTOR_REFUSAL[result.code] ?? REFUSAL_FALLBACK, ticketExpired: false }
}
