/** What the `/auth/*` sign-in routes answer, and how the session provider
 *  reports an answer to a screen.
 *
 *  Types and readers, and no transport: `SessionProvider` owns the exchange
 *  and `adopt`. Its own file for the 1,000-line budget `check-ux-ratchet`
 *  holds every source file to, like `auth-fetch.ts` and `phone-auth.ts`. */
import { phoneSignInChoice, type PhoneSignInChoice } from '@contract/auth'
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
      /** Present only with `code: 'organization_choice'`: the texted code was
       *  right, no session exists yet, and the number holds an account in each
       *  of these. `withPhoneSteps` turns it into this step's outcome. */
      orgChoice?: PhoneSignInChoice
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

/** What a phone code answers: any one-factor answer, or the organizations the
 *  number holds an account in. */
export type PhoneSignInResult = PasswordSignInResult | ({ ok: true } & PhoneSignInChoice)

export function withPhoneSteps(result: SignInResult): PhoneSignInResult {
  return !result.ok && result.orgChoice ? { ok: true, ...result.orgChoice } : withSecondFactor(result)
}

/** The step a 200 from a sign-in route still owes, or null when it carries a
 *  session. `/login` and `/verify-otp` answer 200 with a ticket and no tokens
 *  when a second factor or a choice of organization is owed: no session exists
 *  yet, so such an answer must never be adopted as one. */
export function owedStep(body: unknown): Extract<SignInResult, { ok: false }> | null {
  const answer = body as { mfaRequired?: unknown; mfaToken?: unknown; orgChoiceRequired?: unknown } | null
  if (answer?.mfaRequired === true && typeof answer.mfaToken === 'string' && answer.mfaToken) {
    return { ok: false, message: 'A second factor is required.', code: 'second_factor', mfaToken: answer.mfaToken }
  }
  if (answer?.orgChoiceRequired !== true) return null
  const choice = phoneSignInChoice.safeParse(body)
  return choice.success
    ? { ok: false, message: 'An organization must be chosen.', code: 'organization_choice', orgChoice: choice.data }
    : { ok: false, message: 'The server answered in a form this app cannot read.', code: 'unreadable' }
}
