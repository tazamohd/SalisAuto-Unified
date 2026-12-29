/** A staff member's own phone sign-in number (`users.phone`).
 *
 *  `POST /auth/verify-otp` with the login purpose matches `users.phone`
 *  exactly, so whoever holds the number stored here can open the account.
 *  Three rules follow:
 *
 *  - **Only the account's holder sets it.** Every method acts on the caller's
 *    own row; nothing here takes a user id. An administrator typing a number
 *    for someone else is deliberately not possible.
 *  - **Password, then code, then the write.** The current password is checked
 *    before a code goes out, so a stolen session alone cannot add a way back
 *    in. The number is stored only after the code sent to it is answered.
 *  - **The code is bound** to this account, this number and this purpose
 *    (`sign_in_number`), the way `customer-pin.ts` binds its own. A code asked
 *    for one number cannot save another, a sign-in code cannot save a number,
 *    and this code cannot sign anyone in.
 *
 *  Customers are refused. Their number is the one sign-up proved and the one
 *  their PIN and passkey changes are checked against (`phoneOf` in
 *  `customer-pin.ts` relies on no route letting a customer session move it).
 *
 *  The full number appears in no message, audit line or log here. */
import { and, eq, isNull, ne } from 'drizzle-orm'
import {
  normalizeLoginPhone,
  type SignInNumberCodeRequest,
  type SignInNumberCodeSent,
  type SignInNumberConfirmation,
  type SignInNumberStatus,
} from '@salis/contract'
import type { Database } from '../db/client'
import { driverErrorOf } from '../db/driver-error'
import { users } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import type { AuthConfig } from './config'
import { withAuthPlane } from './context'
import { maskPhone } from './customer-pin'
import {
  assertCanDeliver,
  canDeliver,
  issueBoundChallengeOnAuthPlane,
  reportCodeUsed,
  verifyBoundChallengeOnAuthPlane,
  type OtpTransport,
} from './otp'
import { verifyPassword } from './password'
import type { LoginThrottle, RequestFacts } from './service'

const PURPOSE = 'sign_in_number'

/** Every refusal, in both languages: the screen shows the server's own words. */
const REFUSALS = {
  customer_account: {
    status: 403,
    code: 'forbidden',
    field: undefined,
    en: 'A customer account keeps the number it registered with.',
    ar: 'يحتفظ حساب العميل بالرقم الذي سُجّل به.',
  },
  wrong_password: {
    status: 400,
    code: 'invalid_credentials',
    field: 'currentPassword',
    en: 'That current password is incorrect.',
    ar: 'كلمة المرور الحالية غير صحيحة.',
  },
  invalid_phone: {
    status: 400,
    code: 'bad_request',
    field: 'phone',
    en: 'Enter a valid mobile number, including the country code.',
    ar: 'أدخل رقم جوال صحيحاً مع رمز الدولة.',
  },
  same_number: {
    status: 409,
    code: 'conflict',
    field: 'phone',
    en: 'That is already your sign-in number.',
    ar: 'هذا هو رقم الدخول الحالي لديك.',
  },
  number_taken: {
    status: 409,
    code: 'conflict',
    field: 'phone',
    en: 'That number is already used in this workshop. Use a different one.',
    ar: 'هذا الرقم مستخدم بالفعل في هذه الورشة. استخدم رقماً آخر.',
  },
  no_number: {
    status: 404,
    code: 'not_found',
    field: undefined,
    en: 'There is no sign-in number to remove.',
    ar: 'لا يوجد رقم دخول لإزالته.',
  },
  wrong_code: {
    status: 400,
    code: 'invalid_credentials',
    field: 'code',
    en: 'That code is not correct. The number was not saved.',
    ar: 'الرمز غير صحيح. لم يُحفظ الرقم.',
  },
  expired_code: {
    status: 400,
    code: 'invalid_credentials',
    field: 'code',
    en: 'That code has expired. Request a new one.',
    ar: 'انتهت صلاحية هذا الرمز. اطلب رمزاً جديداً.',
  },
  exhausted_code: {
    status: 400,
    code: 'invalid_credentials',
    field: 'code',
    en: 'Too many incorrect attempts. Request a new code.',
    ar: 'محاولات خاطئة كثيرة. اطلب رمزاً جديداً.',
  },
  /* A code for another number, another account or another purpose, or one
   * already used. Which of them is not said. */
  unknown_code: {
    status: 400,
    code: 'invalid_credentials',
    field: 'code',
    en: 'That code is not valid for this number. Request a new one.',
    ar: 'هذا الرمز غير صالح لهذا الرقم. اطلب رمزاً جديداً.',
  },
} as const

export type SignInNumberRefusal = keyof typeof REFUSALS

export class SignInNumberRefused extends Error {
  readonly status: number
  readonly code: string
  readonly field: string | undefined
  readonly messages: { en: string; ar: string }
  constructor(readonly reason: SignInNumberRefusal) {
    const refusal = REFUSALS[reason]
    super(refusal.en)
    this.name = 'SignInNumberRefused'
    this.status = refusal.status
    this.code = refusal.code
    this.field = refusal.field
    this.messages = { en: refusal.en, ar: refusal.ar }
  }
}

const CODE_REFUSAL = {
  wrong_code: 'wrong_code',
  expired: 'expired_code',
  exhausted: 'exhausted_code',
  no_challenge: 'unknown_code',
} as const

export function createSignInNumberService(deps: {
  db: Database
  config: AuthConfig
  transport: OtpTransport
  throttle: LoginThrottle
}) {
  const { db, config, transport, throttle } = deps

  function requireStaff(principal: Principal): void {
    if (principal.role === 'customer' || principal.customerId) throw new SignInNumberRefused('customer_account')
  }

  async function ownRow(principal: Principal) {
    const [row] = await withTenant(db, principal, (tx) =>
      tx
        .select({ phone: users.phone, passwordHash: users.passwordHash })
        .from(users)
        .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
        .limit(1),
    )
    return row
  }

  /** The current password, on the shared sign-in lockout: a stolen session
   *  must not be a place to guess it without limit. Namespaced, so it neither
   *  spends nor clears the budget kept against the email address. */
  async function provePassword(principal: Principal, password: string) {
    const keys = { account: `sign-in-number|${principal.userId}` }
    await throttle.reserve(keys)
    const row = await ownRow(principal)
    if (!(await verifyPassword(password, row?.passwordHash ?? null, config)) || !row) {
      throw new SignInNumberRefused('wrong_password')
    }
    await throttle.succeed(keys)
    return row
  }

  /** Is `phone` held by another live account in the caller's organization?
   *
   *  On the auth plane because a technician's or an advisor's own data scope
   *  may not show them every account, and a holder they cannot see still
   *  counts. Pinned to the caller's organization; only yes or no leaves. */
  async function takenInOrganization(principal: Principal, phone: string): Promise<boolean> {
    const rows = await withAuthPlane(db, (tx) =>
      tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.orgId, principal.orgId),
            eq(users.phone, phone),
            ne(users.id, principal.userId),
            isNull(users.deletedAt),
          ),
        )
        .limit(1),
    )
    return rows.length > 0
  }

  async function store(
    principal: Principal,
    phone: string | null,
    facts: RequestFacts,
  ): Promise<{ stored: boolean }> {
    return withTenant(db, principal, async (tx) => {
      const [before] = await tx
        .select({ phone: users.phone })
        .from(users)
        .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
        .limit(1)
        .for('update')
      if (!before || (phone === null && before.phone === null)) return { stored: false }
      await tx
        .update(users)
        .set({ phone, updatedBy: principal.userId })
        .where(eq(users.id, principal.userId))
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'user',
        entityId: principal.userId,
        /* Masked on both sides: enough to answer "was that me?", never enough
         * to read a number out of the log. */
        after: {
          event:
            phone === null
              ? 'sign_in_number_removed'
              : before.phone === null
                ? 'sign_in_number_added'
                : 'sign_in_number_changed',
          ...(phone === null ? {} : { number: maskPhone(phone) }),
          ...(before.phone === null ? {} : { previousNumber: maskPhone(before.phone) }),
        },
        ...facts,
      })
      return { stored: true }
    })
  }

  return {
    async status(principal: Principal): Promise<SignInNumberStatus> {
      requireStaff(principal)
      const row = await ownRow(principal)
      return { number: row?.phone ? maskPhone(row.phone) : null, canSendCode: canDeliver(transport, 'sms') }
    },

    /** Proves the password and texts a code to the new number. Stores no
     *  number: that is `confirm`'s job. */
    async requestCode(principal: Principal, input: SignInNumberCodeRequest): Promise<SignInNumberCodeSent> {
      requireStaff(principal)
      /* First of all, so with no SMS service nothing at all is written, the
       * password attempt included. `GET` says the same, so it discloses
       * nothing. */
      assertCanDeliver(transport, 'sms', null)
      const phone = normalizeLoginPhone(input.phone)
      if (!phone) throw new SignInNumberRefused('invalid_phone')
      const row = await provePassword(principal, input.currentPassword)
      if (row.phone === phone) throw new SignInNumberRefused('same_number')
      if (await takenInOrganization(principal, phone)) throw new SignInNumberRefused('number_taken')
      /* Now that the number is known: a number this environment may not
       * message is refused before a challenge is written, so no resend
       * cooldown starts for a code that was never sent. */
      assertCanDeliver(transport, 'sms', phone)
      const challenge = await issueBoundChallengeOnAuthPlane(
        db,
        { destination: phone, binding: { purpose: PURPOSE, subjectId: principal.userId } },
        config,
      )
      await transport.send({
        channel: 'sms',
        destination: phone,
        code: challenge.code,
        purpose: 'verification',
        locale: input.locale,
      })
      return {
        challengeId: challenge.id,
        expiresAt: challenge.expiresAt.toISOString(),
        destination: maskPhone(phone),
        resendAfterSeconds: config.OTP_RESEND_SECONDS,
      }
    },

    /** Answers the code and stores the number it was sent to. */
    async confirm(
      principal: Principal,
      input: SignInNumberConfirmation,
      facts: RequestFacts,
    ): Promise<SignInNumberStatus> {
      requireStaff(principal)
      const phone = normalizeLoginPhone(input.phone)
      if (!phone) throw new SignInNumberRefused('unknown_code')
      const verdict = await verifyBoundChallengeOnAuthPlane(
        db,
        {
          challengeId: input.challengeId,
          code: input.code,
          destination: phone,
          purpose: PURPOSE,
          subjectId: principal.userId,
        },
        config,
      )
      reportCodeUsed(transport, verdict)
      if (verdict.kind !== 'verified') throw new SignInNumberRefused(CODE_REFUSAL[verdict.kind])
      try {
        await store(principal, phone, facts)
      } catch (error) {
        /* Somebody else in the organization stored it between the two steps:
         * `users_org_phone_idx` decides, and the answer is the ordinary one. */
        const driver = driverErrorOf(error)
        if (driver?.code === '23505' && (driver.constraint_name ?? driver.constraint) === 'users_org_phone_idx') {
          throw new SignInNumberRefused('number_taken')
        }
        throw error
      }
      return { number: maskPhone(phone), canSendCode: canDeliver(transport, 'sms') }
    },

    /** Takes the number away, on the password alone: it closes a way in, and
     *  the phone it names may be the thing that was lost. */
    async remove(principal: Principal, currentPassword: string, facts: RequestFacts): Promise<void> {
      requireStaff(principal)
      await provePassword(principal, currentPassword)
      const { stored } = await store(principal, null, facts)
      if (!stored) throw new SignInNumberRefused('no_number')
    },
  }
}

export type SignInNumberService = ReturnType<typeof createSignInNumberService>
