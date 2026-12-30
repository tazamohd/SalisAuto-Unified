/** Support impersonation and time-limited accounts (OC-07, N40).
 *
 *  Two features, one file, because they are the same question asked twice:
 *  *for how long may this identity be used, and by whom*.
 *
 *  **Impersonation** lets platform support act as a named tenant user in order
 *  to see what that person sees. Three properties make it something other than
 *  a back door, and all three are shapes here rather than conventions:
 *
 *   1. It is **bounded**. `minutes` is required to be inside
 *      `IMPERSONATION_MAX_MINUTES`; there is no "until I log out".
 *   2. It is **explained**. `reason` is mandatory and long enough to say
 *      something — a support ticket reference, not the letter "x". It is
 *      stored on the row and on every audit entry the session produces.
 *   3. It is **visible and reversible**. `ImpersonationBanner` is the shape
 *      the app renders unmissably for the whole session, carrying the one
 *      control that ends it.
 *
 *  **Time-limited accounts** are the same bound on an ordinary account:
 *  `users.expires_at`. A contractor, an auditor, a locum service advisor — an
 *  account that stops working on a date decided when it was created, rather
 *  than one somebody has to remember to disable.
 */
import { z } from 'zod'
import { ulid } from '../primitives'

/* --------------------------------------------------------- impersonation */

/** The longest any impersonation may run: four hours.
 *
 *  Long enough for a support session that needs a tenant to be on the call,
 *  short enough that a forgotten one ends by itself the same working day. The
 *  ceiling is enforced by this schema, by the database CHECK
 *  (`drizzle/0112`), and again at every refresh — the window is re-read from
 *  the row, so extending it needs a new impersonation with its own reason
 *  rather than a long-lived one nobody re-authorised. */
export const IMPERSONATION_MAX_MINUTES = 240

/** What the console offers when the operator does not choose: long enough to
 *  reproduce a complaint, short enough to be unremarkable. */
export const IMPERSONATION_DEFAULT_MINUTES = 30

/** `POST /platform/impersonation` — begin acting as `userId`.
 *
 *  `reason` has a real floor, not a token one. Ten characters is the shortest
 *  thing that can name a ticket or a caller ("INC-4821", "owner on call"), and
 *  the reason is the only part of the record a reader cannot reconstruct from
 *  the rest of it.
 *
 *  No `orgId`: the target user's id names its organization, and accepting an
 *  org from the caller would let a mismatched pair name a user in one tenant
 *  while filing the record under another.
 *
 *  `expectOrgId` is not that. It files nothing and chooses nothing: when it is
 *  sent and the target user is not in that organization, the start is refused
 *  before any session, token or record exists. A console opened on one tenant
 *  sends it so a pasted id from another tenant cannot open a session at all. */
export const impersonationStart = z
  .object({
    userId: ulid,
    expectOrgId: ulid.optional(),
    reason: z
      .string()
      .trim()
      .min(10, 'Say why this impersonation is needed — at least 10 characters.')
      .max(500),
    minutes: z.coerce
      .number()
      .int()
      .min(1)
      .max(
        IMPERSONATION_MAX_MINUTES,
        `An impersonation may not run longer than ${IMPERSONATION_MAX_MINUTES} minutes.`,
      )
      .default(IMPERSONATION_DEFAULT_MINUTES),
  })
  .strict()
export type ImpersonationStart = z.infer<typeof impersonationStart>

/** Why an impersonation stopped.
 *
 *  `ended` is the one-click end — by the operator, or from the banner in the
 *  impersonated session itself. `expired` is the window running out, which
 *  nobody has to do anything to cause. `revoked` is the account or its tenant
 *  being cut off underneath the session (a suspension, a disabled account, an
 *  account expiry), so the record says the impersonation did not simply
 *  finish. Every state is named; an unknown stored value is read as nothing
 *  rather than guessed at. */
export const impersonationEndReason = z.enum(['ended', 'expired', 'revoked'])
export type ImpersonationEndReason = z.infer<typeof impersonationEndReason>

/** One impersonation, as `GET /platform/impersonation` lists it.
 *
 *  Names both sides — that is the whole point of the record: the operator who
 *  acted (`actorUserId`, `actorEmail`) and the person acted as
 *  (`subjectUserId`, `subjectEmail`), plus the tenant the subject belongs to.
 *  `active` is derived from `endedAt` and `expiresAt` together, so a window
 *  that ran out without anybody ending it does not read as live. */
export const impersonationRow = z.object({
  id: ulid,
  orgId: ulid,
  orgName: z.string(),
  actorUserId: ulid,
  actorEmail: z.string(),
  subjectUserId: ulid,
  subjectEmail: z.string(),
  subjectRole: z.string(),
  reason: z.string(),
  startedAt: z.string(),
  expiresAt: z.string(),
  endedAt: z.string().nullable(),
  endedReason: impersonationEndReason.nullable(),
  active: z.boolean(),
})
export type ImpersonationRow = z.infer<typeof impersonationRow>

/** What an impersonated session is told about itself — `GET /auth/me`, and the
 *  login response that started it.
 *
 *  Deliberately the operator's own identity rather than an anonymous "support
 *  is acting as you": a person whose account is being driven by somebody else
 *  is entitled to know who. `expiresAt` is what the banner counts down, so the
 *  session can show the window closing instead of ending without warning. */
export const impersonationBanner = z.object({
  id: ulid,
  actorEmail: z.string(),
  actorName: z.string(),
  reason: z.string(),
  expiresAt: z.string(),
})
export type ImpersonationBanner = z.infer<typeof impersonationBanner>

/** The actions an impersonated session may not take, whatever the impersonated
 *  user's own role grants.
 *
 *  The dividing line is **not** sensitivity, it is reversibility and identity.
 *  Support acting as a service advisor to see why an estimate will not send is
 *  the feature working; support changing that advisor's password, moving money
 *  or destroying a record is not something the advisor can undo, audit trail
 *  or no audit trail — and in the password case it would hand the operator
 *  the account outright, after the impersonation window closed.
 *
 *  Each member names what a refusal means so the message can say it, in both
 *  languages, rather than a bare 403 that leaves the operator guessing whether
 *  they lack a grant.
 *
 *  Enforced on the server (`security/impersonation.ts`), which is the
 *  boundary; the app reads the same list to disable the controls, which is a
 *  courtesy. */
export const IMPERSONATION_BLOCKED = [
  'credentials',
  'payments',
  'delete',
  'account_lifecycle',
] as const
export type ImpersonationBlocked = (typeof IMPERSONATION_BLOCKED)[number]

export const IMPERSONATION_BLOCK_MESSAGES: Readonly<
  Record<ImpersonationBlocked, { en: string; ar: string }>
> = {
  credentials: {
    en: 'Credentials cannot be changed while acting as another user. End the impersonation first.',
    ar: 'لا يمكن تغيير بيانات الدخول أثناء العمل بهوية مستخدم آخر. أنهِ انتحال الهوية أولاً.',
  },
  payments: {
    en: 'Payments cannot be taken or refunded while acting as another user. End the impersonation first.',
    ar: 'لا يمكن تحصيل المدفوعات أو ردّها أثناء العمل بهوية مستخدم آخر. أنهِ انتحال الهوية أولاً.',
  },
  delete: {
    en: 'Records cannot be deleted while acting as another user. End the impersonation first.',
    ar: 'لا يمكن حذف السجلات أثناء العمل بهوية مستخدم آخر. أنهِ انتحال الهوية أولاً.',
  },
  account_lifecycle: {
    en: 'Accounts cannot be created, closed or re-dated while acting as another user. End the impersonation first.',
    ar: 'لا يمكن إنشاء الحسابات أو إغلاقها أو تعديل تواريخ انتهائها أثناء العمل بهوية مستخدم آخر. أنهِ انتحال الهوية أولاً.',
  },
}

/* ------------------------------------------------- time-limited accounts */

/** `PATCH /admin/staff/:id/expiry` — set, move or clear an account's expiry.
 *
 *  `expiresAt: null` is "no expiry", and is the only way back to a permanent
 *  account; it is not the same as omitting the field, which this schema does
 *  not allow, because "I forgot to send it" and "make this permanent" must not
 *  be the same request.
 *
 *  A date in the past is accepted on purpose. Cutting an account off *now* is
 *  the thing an administrator reaches for when somebody leaves mid-shift, and
 *  refusing it would send them to the status field instead, which revokes
 *  nothing. The server revokes that account's sessions when the expiry it
 *  sets has already passed. */
export const userExpirySet = z
  .object({
    expiresAt: z.string().datetime({ offset: true }).nullable(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
export type UserExpirySet = z.infer<typeof userExpirySet>

/** Is this account past its expiry at `now`?
 *
 *  One function, read by the login path, the per-request hook and the app, so
 *  "expired" cannot come to mean three slightly different things. A null
 *  expiry never expires; the comparison is inclusive of the instant itself —
 *  an account that expires at 17:00 does not work at 17:00. */
export function accountExpired(
  expiresAt: string | Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false
  const at = expiresAt instanceof Date ? expiresAt : new Date(expiresAt)
  if (Number.isNaN(at.getTime())) return false
  return at.getTime() <= now.getTime()
}
