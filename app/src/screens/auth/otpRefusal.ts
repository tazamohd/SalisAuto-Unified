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

/** What the second-factor prompt says when `POST /auth/2fa/verify` refuses.
 *  Keyed on the envelope code and the route's two sentences
 *  (`server/src/auth/mfa.ts`), never the sentence itself, for the same reason
 *  as `verifyRefusal`. An expired ticket cannot be retried here: the password
 *  has to be entered again for a new one. */
export function twoFactorRefusal(result: { code: string; message: string }): CodeRefusal & { expired: boolean } {
  if (result.code === 'network') return { key: 'The server could not be reached.', expired: false }
  if (result.code === 'rate_limited') return { key: 'Too many attempts. Wait a minute and try again.', expired: false }
  if (result.message.trim().startsWith('That sign-in has expired')) {
    return { key: 'That sign-in has expired. Enter your password again.', expired: true }
  }
  if (result.code === 'unauthenticated') return { key: 'That code is not correct.', expired: false }
  return { key: 'The code could not be verified. Try again.', expired: false }
}
