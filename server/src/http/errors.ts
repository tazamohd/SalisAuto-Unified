/** The failure taxonomy, in one place.
 *
 *  Two rules that matter more than the rest:
 *
 *  - A cross-tenant read is a **404**, never a 403. A 403 confirms the record
 *    exists, which is the disclosure the isolation was protecting against.
 *  - An unexpected error never reaches the client as a stack trace or a driver
 *    message. It is logged with a request id, and the client gets that id.
 */
import { HTTP_STATUS_FOR_CODE, type ErrorCode } from '@salis/contract'

export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly field?: string
  /** Both languages of the message, for the refusals that carry one (the
   *  government-access errors, where the reason is the whole point). */
  readonly messages?: { en: string; ar: string }
  /** Extra context for the log line only — never serialised to the client. */
  readonly detail?: Record<string, unknown>

  constructor(
    code: ErrorCode,
    message: string,
    options: { field?: string; detail?: Record<string, unknown>; messages?: { en: string; ar: string } } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = HTTP_STATUS_FOR_CODE[code]
    this.field = options.field
    this.messages = options.messages
    this.detail = options.detail
  }

  toBody(requestId?: string) {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.field ? { field: this.field } : {}),
        ...(this.messages ? { messages: this.messages } : {}),
        ...(requestId ? { requestId } : {}),
      },
    }
  }
}

export const badRequest = (message: string, field?: string) =>
  new ApiError('bad_request', message, { field })

/** The field a validation issue names, for the `field` of a 400 — so a form
 *  can point at the control that caused it. Where the issue sits, or, for a
 *  key a strict object refused, the first of those keys: Zod 4 reports an
 *  unknown key at the root (an empty `path`, the keys in `keys`), so the path
 *  alone leaves a form with nothing to point at. */
export function issueField(
  issue: { path: PropertyKey[]; keys?: PropertyKey[]; code?: string } | undefined,
): string | undefined {
  if (!issue) return undefined
  const where = issue.path.join('.')
  if (where) return where
  const unknown = issue.code === 'unrecognized_keys' ? issue.keys?.[0] : undefined
  return unknown === undefined ? undefined : String(unknown)
}

export const unauthenticated = (message = 'Authentication is required.') =>
  new ApiError('unauthenticated', message)

/** A refusal is always worded in both languages: a screen shows the reader's
 *  half, and one with no Arabic used to reach an Arabic reader in English.
 *  `message` is what an API caller and the log read when that is more precise
 *  than the reader's wording (it may name the role and the module). */
export const forbidden = (messages: { en: string; ar: string }, message = messages.en) =>
  new ApiError('forbidden', message, { messages })

/** Used for a genuinely absent record **and** for one that exists in another
 *  tenant. The two cases are indistinguishable to the caller on purpose. */
export const notFound = (what = 'Record') => new ApiError('not_found', `${what} not found.`)

/** `messages` carries both languages when the refusal is one a user acts on
 *  (an account the ledger has used cannot be deleted, finance F1-01). */
export const conflict = (message: string, messages?: { en: string; ar: string }) =>
  new ApiError('conflict', message, messages ? { messages } : {})

export const versionConflict = (
  message = 'This record changed since you loaded it.',
  messages?: { en: string; ar: string },
) => new ApiError('version_conflict', message, messages ? { messages } : {})

export const ruleViolated = (message: string, field?: string, messages?: { en: string; ar: string }) =>
  new ApiError('rule_violated', message, { field, ...(messages ? { messages } : {}) })

export const approvalRequired = (message: string, messages?: { en: string; ar: string }) =>
  new ApiError('approval_required', message, messages ? { messages } : {})

export const validationFailed = (message: string, field?: string) =>
  new ApiError('validation_failed', message, { field })

/** The caller is acting as another user (OC-07) and this is one of the acts an
 *  impersonated session may not take. Built by
 *  `security/impersonation.ts`, which carries both languages of the reason;
 *  this is the taxonomy entry so the code lives with every other one. */
export const impersonationBlockedError = (
  message: string,
  messages?: { en: string; ar: string },
) => new ApiError('impersonation_blocked', message, { messages })

/** The account has passed its `expires_at` (OC-07). 401, like every other
 *  "this credential no longer works", but its own code: signing in again does
 *  not help, and a client that said so would be lying. */
export const accountExpired = (message: string) => new ApiError('account_expired', message)

/** An integration exists but is not configured — no access was granted, no
 *  credentials were issued, or the authority cannot be reached. 503, and the
 *  reason in both languages, because "this check cannot be run" is a different
 *  thing to tell a user than "this check failed". */
export const externalDependencyUnavailable = (
  message: string,
  messages?: { en: string; ar: string },
) => new ApiError('external_dependency_unavailable', message, { messages })

/** The tenant's access policy could not be read, so the request is refused
 *  rather than answered with the authority the policy may have taken away.
 *
 *  503, and its own code rather than `forbidden`: a 403 would say "your role
 *  does not allow this", which is a decision nobody made. Nothing was decided
 *  here — the policy is unreadable right now, and the same request succeeds
 *  once it can be read again. The reason travels in both languages because the
 *  screen's only honest message is the reason. */
export const accessPolicyUnavailable = (
  message = 'The access policy for this organization could not be read, so the request was refused.',
  messages?: { en: string; ar: string },
  detail?: Record<string, unknown>,
) => new ApiError('access_policy_unavailable', message, { messages, detail })
