import type { RoleId } from '@/data/types'

/** What a sign-in attempt (password, phone code, SSO, second factor)
 *  produced, as `SessionProvider` hands it to a screen. */
export type SignInResult =
  | {
      ok: true
      role: RoleId
      /** An administrator reset this account's password, so the server will
       *  refuse every route but the change-password one until it is replaced
       *  (OC-05/T13). The caller lands the user on `/force-password-change`
       *  instead of a dashboard they cannot load. */
      mustChangePassword: boolean
    }
  | {
      ok: false
      /** The server's English sentence. Not for display: a screen says the
       *  refusal from `code` in the reader's language. */
      message: string
      /** The envelope's error code (`unauthenticated`, `rate_limited`, …),
       *  `network` when the server could not be reached, `unsupported` on a
       *  build with no API. */
      code: string
      /** Seconds until the server's brute-force lockout lifts: present only
       *  when it answered 429 with a `retry-after`, never assumed. */
      lockedForSeconds?: number
      /** The password was right and the account has an authenticator
       *  enrolled: no session exists yet. Present only with code
       *  `mfa_required`; the five-minute ticket `verifySecondFactor` redeems
       *  at `POST /auth/2fa/verify`. */
      mfaToken?: string
    }

/** `POST /auth/login` answers 200 with no tokens when the account has an
 *  authenticator enrolled (`server/src/auth/routes.ts`): the sign-in is not
 *  finished, so nothing may be adopted as a session. Returns the refusal that
 *  carries the ticket to the code prompt, or null for an ordinary token pair. */
export function secondFactorChallenge(body: unknown): SignInResult | null {
  const challenge = body as { mfaRequired?: unknown; mfaToken?: unknown } | null
  if (challenge?.mfaRequired !== true || typeof challenge.mfaToken !== 'string') return null
  return {
    ok: false,
    message: 'Enter the code from your authenticator app.',
    code: 'mfa_required',
    mfaToken: challenge.mfaToken,
  }
}
