import { z } from 'zod'
import { normalizePhone } from '../primitives'

/** The public OTP endpoints retain their original verification-only behaviour
 * unless the caller explicitly names the login purpose. Registration and
 * estimate-approval flows use different endpoints and cannot opt into this. */
export const authOtpRequest = z.object({
  /** How the code travels. `sms` and `whatsapp` both go to a phone number and
   *  both store a phone (`sms`) challenge, so either verifies the same way;
   *  `email` goes to an address. */
  channel: z.enum(['email', 'sms', 'whatsapp']),
  destination: z.string().trim().min(3).max(254),
  locale: z.enum(['ar', 'en']).optional(),
  purpose: z.literal('login').optional(),
})
export type AuthOtpRequest = z.infer<typeof authOtpRequest>
export type OtpDeliveryChannel = AuthOtpRequest['channel']

/** `GET /auth/providers` → `otpChannels`: which delivery channels this
 *  deployment can carry a code on right now. A channel is `false` until its
 *  provider credentials are set on the server; the app's picker offers only
 *  the `true` ones and says why the others are unavailable. */
export const otpChannelAvailability = z.object({
  sms: z.boolean(),
  whatsapp: z.boolean(),
  email: z.boolean(),
})
export type OtpChannelAvailability = z.infer<typeof otpChannelAvailability>

export const authOtpVerification = z.object({
  destination: z.string().trim().min(3).max(254),
  otp: z.string().trim().regex(/^\d{6}$/, 'A one-time code is six digits.'),
  purpose: z.literal('login').optional(),
})
export type AuthOtpVerification = z.infer<typeof authOtpVerification>

/** One organization a proven phone number holds an account in. */
export const phoneSignInOption = z
  .object({
    orgId: z.string().min(1).max(26),
    name: z.string().min(1).max(200),
    /** Null when the organization recorded none; the app then shows `name`. */
    nameAr: z.string().max(200).nullable(),
    /** The account's role there: it tells a person's work account from the one
     *  they hold as a customer. */
    role: z.string().min(1).max(32),
  })
  .strict()
export type PhoneSignInOption = z.infer<typeof phoneSignInOption>

/** `POST /auth/verify-otp` (`purpose: 'login'`) when the code was right and the
 *  number holds an account in more than one organization. No session exists
 *  yet: `choiceToken` is a five-minute, single-use ticket. */
export const phoneSignInChoice = z.object({
  orgChoiceRequired: z.literal(true),
  choiceToken: z.string().min(20).max(4096),
  organizations: z.array(phoneSignInOption).min(2),
})
export type PhoneSignInChoice = z.infer<typeof phoneSignInChoice>

/** `POST /auth/verify-otp/organization` — the ticket and the organization
 *  picked from its list. Answers what a password sign-in does: a session, or
 *  the second-factor ticket. */
export const phoneSignInSelection = z
  .object({
    choiceToken: z.string().min(20).max(4096),
    orgId: z.string().trim().min(1).max(26),
  })
  .strict()
export type PhoneSignInSelection = z.infer<typeof phoneSignInSelection>

/** What an invitation tells the person holding the link about the account it
 *  opens: the display name of the organization the account belongs to and the
 *  role the administrator assigned. Both come from the account's own row
 *  (`users.org_id`, `users.role`) joined to `organizations` — never from the
 *  link, which carries only a challenge. The Arabic name is null when the
 *  organization has not recorded one; the screen then falls back to the
 *  Latin name rather than inventing a translation. Nothing else about the
 *  organization (slug, registration or tax number, plan, members) is sent:
 *  the holder of an invite link has signed nothing yet, and the object is
 *  strict so a further fact cannot be added to it by accident. */
export const inviteMembership = z
  .object({
    organizationName: z.string().trim().min(1).max(200),
    organizationNameAr: z.string().trim().min(1).max(200).nullable(),
    role: z.string().trim().min(1).max(32),
  })
  .strict()
export type InviteMembership = z.infer<typeof inviteMembership>

/** `GET /auth/invite/:token` — who the invite is for and where it would land
 *  them, so the acceptance screen can say both before anyone commits to a
 *  password. */
export const invitePreview = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().min(3).max(254),
  membership: inviteMembership,
})
export type InvitePreview = z.infer<typeof invitePreview>

/** `POST /auth/invite/:token/accept` — the acknowledgement, plus the
 *  membership exactly as it was written: read back from the account row the
 *  acceptance activated, so the screen's confirmation and the database cannot
 *  disagree. */
export const inviteAcceptance = z.object({
  message: z.string().min(1),
  membership: inviteMembership,
})
export type InviteAcceptance = z.infer<typeof inviteAcceptance>

/** Canonical E.164 form for a login phone number — the same function as
 *  `normalizePhone` in `primitives.ts`, which is what the `customers` table
 *  stores since `drizzle/0185`. Kept under this name for its existing callers. */
export const normalizeLoginPhone = normalizePhone

/* ------------------------------------------------------------------------
 * A staff member's own sign-in number (`/auth/sign-in-number`).
 *
 * The number phone sign-in matches (`users.phone`). Only the account's own
 * holder sets it, and only by proving the password and then a code sent to the
 * new number: a number nobody has proven must never become a way to sign in. */

/** `GET /auth/sign-in-number`, and the answer to a confirmed change. */
export const signInNumberStatus = z.object({
  /** Masked, all but the last three digits; null when none is set. */
  number: z.string().nullable(),
  /** Whether this deployment can text a code right now. */
  canSendCode: z.boolean(),
})
export type SignInNumberStatus = z.infer<typeof signInNumberStatus>

export const signInNumberCodeRequest = z
  .object({
    currentPassword: z.string().min(1).max(200),
    phone: z.string().trim().min(1).max(40),
    locale: z.enum(['ar', 'en']).optional(),
  })
  .strict()
export type SignInNumberCodeRequest = z.infer<typeof signInNumberCodeRequest>

export const signInNumberCodeSent = z.object({
  challengeId: z.string(),
  expiresAt: z.string(),
  /** Masked, like `signInNumberStatus.number`. */
  destination: z.string(),
  resendAfterSeconds: z.number().int(),
})
export type SignInNumberCodeSent = z.infer<typeof signInNumberCodeSent>

/** The number is sent again because the code is bound to it: a code asked for
 *  one number cannot save another. */
export const signInNumberConfirmation = z
  .object({
    challengeId: z.string().min(10).max(40),
    phone: z.string().trim().min(1).max(40),
    code: z.string().trim().regex(/^\d{6}$/, 'A one-time code is six digits.'),
  })
  .strict()
export type SignInNumberConfirmation = z.infer<typeof signInNumberConfirmation>

export const signInNumberRemoval = z.object({ currentPassword: z.string().min(1).max(200) }).strict()
export type SignInNumberRemoval = z.infer<typeof signInNumberRemoval>
