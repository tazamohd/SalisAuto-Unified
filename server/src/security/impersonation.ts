/** The two guards impersonation needs (OC-07, N40).
 *
 *  **`requireImpersonationOperator`** — who may start, read or end one. Both
 *  halves must hold, exactly as `requirePlatformOperator` beside it needs
 *  both: the data scope must be `platform` (derived from the role by
 *  `principalFromClaims`, never read off the token, so a forged `scope` claim
 *  changes nothing) and the role must hold the `impersonation` module grant
 *  for the action. Today that is exactly `superadmin`.
 *
 *  It is deliberately **not** `requirePlatformOperator`. The design matrix
 *  gives `owner` and `test` `superadmin: vcedax`, and `rbac-parity.test.ts`
 *  pins `PERMS` to that matrix — so gating on the platform module would have
 *  let a tenant owner act as any of their own staff and produce requests
 *  attributed to them. The `impersonation` column is empty for both, which is
 *  the second and independent reason the scope test already gives.
 *
 *  **`assertNotImpersonating`** — what an impersonated session may not do.
 *  This is the half that matters once an impersonation is running, because
 *  from that point on every route sees an ordinary tenant principal carrying
 *  the subject's own role: the subject's grants are the ceiling, which is
 *  right, and the audit trail names both parties, which is necessary. Neither
 *  is sufficient. An audit row saying support changed somebody's password is a
 *  record of the account having been taken, not a control against it.
 *
 *  The line is **reversibility and identity**, not sensitivity. Reading a
 *  tenant's figures through the subject's eyes is the feature working as
 *  designed; the four groups in `IMPERSONATION_BLOCKED` are the acts the
 *  subject could not undo and, in the credentials case, would hand the
 *  operator the account outright — after the window closed and the record
 *  stopped applying.
 *
 *  Both refusals name what they are, so a screen can tell "ask for a grant"
 *  apart from "end the impersonation and do this as yourself". They are
 *  different instructions and only one of them works.
 */
import {
  IMPERSONATION_BLOCK_MESSAGES,
  canImpersonate,
  type Action,
  type ImpersonationBlocked,
} from '@salis/contract'
import type { Principal } from '../db/tenant'
import { forbidden, impersonationBlockedError, type ApiError } from '../http/errors'

export const IMPERSONATION_REFUSAL = {
  en: 'Acting as a tenant user is limited to the platform operator.',
  ar: 'العمل بهوية مستخدم في منشأة مقصور على مشغّل المنصة.',
}

/** Throws unless `principal` may `act` on impersonations.
 *
 *  403, not 404, and identical for every target id — the refusal is about the
 *  endpoint, not about whether a particular user exists, so there is no id
 *  oracle. Same reasoning as `requirePlatformOperator`. */
export function requireImpersonationOperator(principal: Principal, act: Action): void {
  if (principal.scope !== 'platform' || !canImpersonate(principal.role, act)) {
    throw forbidden(IMPERSONATION_REFUSAL)
  }
  /* An impersonated session can never satisfy the test above — its principal
   * carries the subject's role and scope, not the operator's — so this is
   * belt and braces rather than the control. It is here anyway because the one
   * way it could ever be reached is a future `superadmin`-as-`superadmin`
   * impersonation, and chaining one impersonation out of another is the shape
   * that makes a trail unreadable: the record would name an operator who was
   * themselves being driven by somebody the row does not mention. */
  if (principal.impersonation) throw forbidden(IMPERSONATION_REFUSAL)
}

/** The refusal an impersonated session gets for a blocked action: 403 with its
 *  own code and the reason in both languages, because the message *is* the
 *  instruction. */
export function impersonationBlocked(what: ImpersonationBlocked): ApiError {
  const messages = IMPERSONATION_BLOCK_MESSAGES[what]
  return impersonationBlockedError(messages.en, messages)
}

/** Throws when `principal` is impersonating, and does nothing at all
 *  otherwise.
 *
 *  Written as a guard taking the whole principal rather than a boolean, so a
 *  call site reads as the rule it is enforcing (`assertNotImpersonating(p,
 *  'payments')`) and so the ordinary case — every request that is not an
 *  impersonation — costs one property read and no branch a caller has to get
 *  right. */
export function assertNotImpersonating(
  principal: Principal,
  what: ImpersonationBlocked,
): void {
  if (!principal.impersonation) return
  throw impersonationBlocked(what)
}

/** Is this principal acting as somebody else? For the handful of places that
 *  need the answer rather than the refusal — `/auth/me`'s banner, and the
 *  audit writer. */
export function isImpersonating(principal: Principal): boolean {
  return principal.impersonation !== undefined
}
