/** What the `/auth/*` sign-in routes answer, and how the session provider
 *  reports an answer to a screen.
 *
 *  Types and one reader, and no transport: `SessionProvider` owns the exchange
 *  and `adopt`. Its own file for the 1,000-line budget `check-ux-ratchet`
 *  holds every source file to, like `auth-fetch.ts` and `phone-auth.ts`. */
import type { RoleId } from '@/data/types'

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
      /** Present only with `code: 'second_factor'`: `POST /auth/login` or a
       *  phone-code `POST /auth/verify-otp` was answered with a ticket and no
       *  tokens, so the first factor was right and no session exists yet. Not
       *  a session any caller can land on — `withSecondFactor` turns it into
       *  a `SecondFactorChallenge` for the two exchanges that can owe one. */
      mfaToken?: string
    }

/** A password or phone-code sign-in when the account has an enrolled
 *  authenticator (`MfaChallenge`, `server/src/auth/service.ts`). The first
 *  factor was right and no session exists yet: `mfaToken` is the five-minute
 *  ticket `verifySecondFactor` redeems through `POST /auth/2fa/verify`. */
export type SecondFactorChallenge = { ok: true; mfaRequired: true; mfaToken: string }

/** What a one-factor sign-in answers — a password or a texted code: a
 *  session, a ticket, or a refusal. Passkey and SSO sign-ins never owe a
 *  second factor, so they keep `SignInResult`. */
export type PasswordSignInResult = SignInResult | SecondFactorChallenge

/** The exchange's answer, with a ticket reported as this step's outcome
 *  rather than as a refusal. */
export function withSecondFactor(result: SignInResult): PasswordSignInResult {
  return !result.ok && result.mfaToken ? { ok: true, mfaRequired: true, mfaToken: result.mfaToken } : result
}

/** The ticket in a 200 from `/auth/login` or `/auth/verify-otp`, or null for
 *  any other 200. A 200 that carries one has no tokens, so it must never be
 *  adopted as a session. */
export function mfaTicketOf(body: unknown): string | null {
  const answer = body as { mfaRequired?: unknown; mfaToken?: unknown } | null
  if (answer?.mfaRequired !== true || typeof answer.mfaToken !== 'string') return null
  return answer.mfaToken || null
}
