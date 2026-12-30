/** One-time codes: issuing, throttling and verification.
 *
 *  Three things this module refuses to do:
 *
 *  - **Store a code.** `otp_challenges.code_hash` holds a SHA-256 of the code,
 *    never the code. A plaintext OTP column is a credential at rest with a
 *    ten-minute exploitation window and an unbounded retention period.
 *  - **Pretend a code was sent.** There is no SMS or email provider configured
 *    in any environment this has run in. The default transport therefore
 *    *fails*, visibly, with a 503 naming what is missing. A development
 *    transport writes the code to the server log and says on every send that it
 *    is a development transport. Nothing returns a cheerful 200 for a message
 *    that was never sent.
 *  - **Allow unlimited guesses.** A six-digit code is 10^6, which is minutes of
 *    guessing without a limit. Attempts are counted on the row and the
 *    challenge dies at the cap.
 *
 *  The 60-second resend throttle is `handoff/README.md` §6b and
 *  `API_ENDPOINTS.md` `POST /public/customers/resend-otp`.
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, inArray, isNotNull, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { otpChallenges } from '../db/schema'
import type { Database } from '../db/client'
import type { Tx } from '../db/tenant'
import { withAuthPlane } from './context'
import type { AuthConfig } from './config'
import { ApiError } from '../http/errors'

export const OTP_LENGTH = 6

/** `email` and `sms` are delivery channels; `reset` and `invite` are
 *  recovery-token challenges whose destination is a user id rather than an
 *  address — `reset` for an existing account regaining access, `invite` for
 *  a staff account created `pending` and waiting to set its first
 *  password.
 *
 *  `approval` is a *row* channel, not a transport: the code is still delivered
 *  by SMS, but the row is kept apart from login codes so that neither can be
 *  spent as the other (DEF-004). An approval row always carries a binding
 *  (`purpose` + `subject_id`), which the database enforces (0034). The name is
 *  eight characters because `otp_challenges.channel` is varchar(8). */
export type OtpChannel = 'email' | 'sms' | 'reset' | 'invite' | 'approval'

/** What a bound challenge is proof of. A customer's signature on one estimate;
 *  the policyholder confirming they are on the line before PDPL consent is
 *  recorded on one repair case; or the policyholder signing off a finished
 *  repair (`routes/repair-cases.ts`); or a customer proving they hold their
 *  phone before setting or changing their PIN, or trusting a device for PIN
 *  sign-in (`customer_pin`, subject = the account's user id —
 *  `auth/customer-pin.ts`); or a member of staff proving they hold the phone
 *  they want to sign in with (`sign_in_number`, subject = the account's user
 *  id — `auth/sign-in-number.ts`). Separate purposes so no code can be spent
 *  as another. */
export type OtpPurpose =
  | 'estimate_approval'
  | 'repair_case_consent'
  | 'repair_case_signoff'
  | 'customer_pin'
  | 'sign_in_number'

/** The channels a *login* code lives on. `verifyChallenge` without an explicit
 *  channel is restricted to these, so `/auth/verify-otp` can never match an
 *  approval, reset or invite row by destination. */
const LOGIN_CHANNELS: readonly OtpChannel[] = ['email', 'sms']

/** Why a code is being sent — picks the wording of the message, never the
 *  security of the code. */
export type OtpMessagePurpose =
  | 'login'
  | 'registration'
  | 'verification'
  | 'approval'
  | 'repair_consent'
  | 'repair_signoff'
  | 'sign_in_change'

/** How a code to a *phone* travels. The row channel stays `sms` whichever is
 *  used — a phone code is a phone code, and `verifyChallenge`'s login-channel
 *  restriction (DEF-004) is unchanged — so this is a delivery preference only,
 *  never something a code is checked against. */
export type PhoneDelivery = 'sms' | 'whatsapp'

/** The delivery channels a person can pick between for a code. */
export type OtpDeliveryChannel = 'email' | PhoneDelivery

export interface OtpMessage {
  channel: OtpChannel
  destination: string
  code: string
  /** Phone codes only: SMS or WhatsApp. Absent, the deployment's default
   *  (`OTP_SMS_CHANNEL`) applies. Ignored for every non-phone channel. */
  via?: PhoneDelivery
  purpose?: OtpMessagePurpose
  /** With `purpose: 'approval'`: the total being approved, VAT included, and
   *  the workshop asking. The registered text names both. */
  approval?: { totalHalalas: number; workshop: string }
  /** The language the message goes out in; the transport's default when
   *  absent (`MESSAGING_DEFAULT_LOCALE`). */
  locale?: 'ar' | 'en'
}

export interface OtpTransport {
  readonly name: string
  readonly configured: boolean
  /** Delivers, or throws `TransportUnavailable`. Never returns quietly having
   *  done nothing. */
  send(message: OtpMessage): Promise<void>
  /** An informational message — an approval-link reminder, a job-done note.
   *  Optional, so a transport that only carries codes stays valid; throws
   *  `TransportUnavailable` when no provider is configured, exactly like
   *  `send`, so a worker never claims "reminder sent" for a message that was
   *  never delivered. */
  notify?(message: { channel: OtpChannel; destination: string; body: string }): Promise<void>
  /** Whether `send` on this channel has a provider to try. `false` means `send`
   *  would throw `TransportUnavailable` without attempting anything; omitted
   *  means the transport carries every channel it is configured for. */
  canSend?(channel: OtpChannel, via?: PhoneDelivery): boolean
  /** Throws when this environment may not message `destination` at all — a test
   *  environment held to its list of numbers. Omitted, any destination may be
   *  tried. `send` refuses the same ones; this is how a caller asks first. */
  assertRecipient?(channel: OtpChannel, destination: string): void
  /** The person entered the code sent to `destination` correctly. Lets a
   *  code-delivery provider (Twilio Verify) mark its verification approved.
   *  Optional, advisory, and must never throw: `reportCodeUsed` calls it
   *  without waiting. */
  codeUsed?(destination: string): Promise<void>
}

/** After a verdict, tell the transport a code was used — fire and forget.
 *  Call it right after a successful verification; the verdict is returned
 *  as-is, and nothing the provider answers can change it. */
export function reportCodeUsed(transport: OtpTransport, verdict: OtpVerdict): void {
  if (verdict.kind !== 'verified' || !transport.codeUsed) return
  void transport.codeUsed(verdict.destination).catch(() => undefined)
}

export class TransportUnavailable extends Error {
  readonly detail: string
  constructor(detail: string) {
    super('One-time codes cannot be delivered: this deployment has no messaging provider.')
    this.name = 'TransportUnavailable'
    this.detail = detail
  }
}

/** Refuses up front, before anything is written, when no provider could carry a
 *  code on `channel`, or when this environment may not message `destination`
 *  (null: not a usable address, which the caller answers itself). Callers that write a challenge and then send — the send
 *  must stay outside the transaction, since a live send opens its own ledger
 *  transaction on the pool — use this so a refusal known in advance does not
 *  leave behind a challenge whose `created_at` starts the resend cooldown for a
 *  code that was never sent, and hides the reason behind "too soon" on the next
 *  press. */
export function assertCanDeliver(
  transport: OtpTransport,
  channel: OtpChannel,
  destination: string | null,
  via?: PhoneDelivery,
): void {
  if (canDeliver(transport, channel, via)) {
    if (destination !== null) transport.assertRecipient?.(channel, destination)
    return
  }
  const what = channel === 'sms' && via ? via : channel
  throw new TransportUnavailable(
    `No messaging provider on this deployment can deliver ${what} codes. ` +
      'Set OTP_TRANSPORT and the provider credentials for that channel.',
  )
}

/** Whether a code could reach `destination` on `channel`: a provider carries
 *  the channel and this environment may message that address. The same answer
 *  `assertCanDeliver` gives, for callers that report it instead of refusing.
 *  Null (no usable address) is false. */
export function canDeliverTo(transport: OtpTransport, channel: OtpChannel, destination: string | null): boolean {
  if (destination === null) return false
  try {
    assertCanDeliver(transport, channel, destination)
    return true
  } catch (error) {
    if (error instanceof TransportUnavailable || error instanceof ApiError) return false
    throw error
  }
}

/** Whether `transport` has a provider to try for `channel` (and, for a phone,
 *  `via`). Says nothing about a particular destination. */
export function canDeliver(transport: OtpTransport, channel: OtpChannel, via?: PhoneDelivery): boolean {
  return transport.configured && transport.canSend?.(channel, via) !== false
}

/** Which delivery channels this deployment can carry a sign-in or
 *  verification code on right now — what the app's channel picker offers.
 *  Names a channel, never a credential. */
export function deliverableChannels(transport: OtpTransport): Record<OtpDeliveryChannel, boolean> {
  return {
    sms: canDeliver(transport, 'sms', 'sms'),
    whatsapp: canDeliver(transport, 'sms', 'whatsapp'),
    email: canDeliver(transport, 'email'),
  }
}

/** The default. Refuses rather than pretending. */
export const unconfiguredTransport: OtpTransport = {
  name: 'unconfigured',
  configured: false,
  async send() {
    throw new TransportUnavailable(
      'Set OTP_TRANSPORT and the provider credentials for the channel you intend to use. ' +
        'Until then no code can be delivered and this endpoint will keep refusing.',
    )
  },
}

/** Development only: the code goes to the server log, and the log line says so. */
export function logTransport(log: (line: string) => void): OtpTransport {
  return {
    name: 'log',
    configured: true,
    async send({ channel, destination, code, via }) {
      const route = channel === 'sms' && via ? `${channel}/${via}` : channel
      log(
        `[development OTP transport] no messaging provider is configured; ` +
          `code ${code} for ${route}:${destination} was written to this log and sent nowhere else`,
      )
    },
    async notify({ channel, destination, body }) {
      log(
        `[development OTP transport] no messaging provider is configured; ` +
          `message for ${channel}:${destination} was written to this log and sent nowhere else: ${body}`,
      )
    },
  }
}

/** Test transport: keeps the last code per destination so a suite can complete
 *  the flow without reading a log. */
export interface MemoryTransport extends OtpTransport {
  codeFor(destination: string): string | undefined
  /** How the last code to `destination` was asked to travel (`sms`,
   *  `whatsapp`), or undefined when no preference was given. */
  viaFor(destination: string): PhoneDelivery | undefined
  /** Every informational message (`notify`) to `destination`, oldest first. */
  messagesFor(destination: string): string[]
  clear(): void
}

export function memoryTransport(): MemoryTransport {
  const sent = new Map<string, string>()
  const routes = new Map<string, PhoneDelivery | undefined>()
  const notes = new Map<string, string[]>()
  return {
    name: 'memory',
    configured: true,
    async send({ destination, code, via }) {
      sent.set(destination, code)
      routes.set(destination, via)
    },
    async notify({ destination, body }) {
      notes.set(destination, [...(notes.get(destination) ?? []), body])
    },
    codeFor: (destination) => sent.get(destination),
    viaFor: (destination) => routes.get(destination),
    messagesFor: (destination) => notes.get(destination) ?? [],
    clear: () => {
      sent.clear()
      routes.clear()
      notes.clear()
    },
  }
}

/** `live` is assembled outside this module — from the messaging and email
 *  providers (`integrations/otp-delivery.ts`) — and handed in, so the auth
 *  module does not depend on any provider. Without one, `live` refuses exactly
 *  like `unconfigured`. */
export function transportFor(config: AuthConfig, log: (line: string) => void, live?: OtpTransport): OtpTransport {
  switch (config.OTP_TRANSPORT) {
    case 'log':
      return logTransport(log)
    case 'memory':
      return memoryTransport()
    case 'live':
      return live ?? unconfiguredTransport
    default:
      return unconfiguredTransport
  }
}

export function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex')
}

function codesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

/** Cryptographic randomness, not `Math.random`. A predictable OTP is not a
 *  second factor. */
export function generateCode(): string {
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0')
}

export class ResendTooSoon extends Error {
  readonly retryAfterSeconds: number
  constructor(retryAfterSeconds: number) {
    super(`Another code can be requested in ${retryAfterSeconds}s.`)
    this.name = 'ResendTooSoon'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** Seconds still to wait before `destination` may be sent another code, or 0. */
export async function resendCooldown(
  tx: Tx,
  destination: string,
  config: AuthConfig,
  now = new Date(),
): Promise<number> {
  const [latest] = await tx
    .select({ createdAt: otpChallenges.createdAt })
    .from(otpChallenges)
    .where(eq(otpChallenges.destination, destination))
    .orderBy(desc(otpChallenges.createdAt))
    .limit(1)
  if (!latest) return 0
  /* `created_at` is the database's `now()` and `now` is this process's clock, so
   * the row can sit a fraction of a millisecond *ahead* of the caller — the
   * transaction that wrote it started just before the second request's clock
   * was read. `Math.floor` of a negative fraction is -1, not 0, so that
   * sub-millisecond skew used to be charged as a whole second and the answer
   * came back one second longer than the window it is counting: a 60-second
   * cooldown told the caller to wait 61, and `auth.test.ts` read that as the
   * server over-reporting its own throttle. A row that is not yet a second old
   * has had no time elapsed, so the elapsed time is floored at zero — the same
   * `Math.max(0, Math.floor(...))` the other elapsed-time calculations in this
   * codebase use. */
  const elapsed = Math.max(0, Math.floor((now.getTime() - latest.createdAt.getTime()) / 1000))
  const remaining = config.OTP_RESEND_SECONDS - elapsed
  return remaining > 0 ? remaining : 0
}

export interface IssuedChallenge {
  id: string
  code: string
  expiresAt: Date
}

/** Creates a challenge and returns the plaintext code **once**, for the
 *  transport to deliver. It is never returned to an HTTP client.
 *
 *  `binding` is required for, and only allowed on, the `approval` channel: a
 *  bound challenge names what it proves and about which record, and
 *  `verifyBoundChallenge` checks both. The mismatch is a programming error, so
 *  it throws a plain Error (a 500) rather than a user-facing refusal — and the
 *  0034 CHECKs would refuse the row anyway. The resend cooldown stays per
 *  destination across channels: it is an SMS-cannon guard, and one phone is
 *  one phone. */
export async function issueChallenge(
  tx: Tx,
  input: {
    channel: OtpChannel
    destination: string
    binding?: { purpose: OtpPurpose; subjectId: string }
  },
  config: AuthConfig,
  now = new Date(),
): Promise<IssuedChallenge> {
  if ((input.channel === 'approval') !== Boolean(input.binding)) {
    throw new Error(
      input.binding
        ? `An OTP binding is only valid on the 'approval' channel, not '${input.channel}'.`
        : "An 'approval' challenge must be bound to a purpose and a subject.",
    )
  }
  const cooldown = await resendCooldown(tx, input.destination, config, now)
  if (cooldown > 0) throw new ResendTooSoon(cooldown)

  const ttlMinutes =
    input.channel === 'reset'
      ? config.PASSWORD_RESET_TTL_MINUTES
      : input.channel === 'invite'
        ? config.INVITE_TTL_MINUTES
        : config.OTP_TTL_MINUTES
  const code = generateCode()
  const id = ulid()
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000)

  await tx.insert(otpChallenges).values({
    id,
    channel: input.channel,
    destination: input.destination,
    codeHash: hashCode(code),
    expiresAt,
    purpose: input.binding?.purpose ?? null,
    subjectId: input.binding?.subjectId ?? null,
  })

  return { id, code, expiresAt }
}

export type OtpVerdict =
  | { kind: 'verified'; challengeId: string; destination: string }
  | { kind: 'no_challenge' }
  | { kind: 'expired' }
  | { kind: 'exhausted' }
  | { kind: 'wrong_code'; attemptsLeft: number }

type ChallengeRow = typeof otpChallenges.$inferSelect

/** The shared tail of every verifier: expiry, the attempt cap, a constant-time
 *  compare that counts a wrong guess, and consumption on success. Selecting
 *  the row (and locking it `FOR UPDATE`) is the caller's job, because *which*
 *  row a code may be checked against is exactly what differs between them. */
async function settle(
  tx: Tx,
  challenge: ChallengeRow,
  code: string,
  config: AuthConfig,
  now: Date,
): Promise<OtpVerdict> {
  if (challenge.expiresAt.getTime() <= now.getTime()) return { kind: 'expired' }
  if (challenge.attempts >= config.OTP_MAX_ATTEMPTS) return { kind: 'exhausted' }

  if (!codesMatch(challenge.codeHash, hashCode(code))) {
    const attempts = challenge.attempts + 1
    await tx.update(otpChallenges).set({ attempts }).where(eq(otpChallenges.id, challenge.id))
    return { kind: 'wrong_code', attemptsLeft: Math.max(0, config.OTP_MAX_ATTEMPTS - attempts) }
  }

  /* Consumed on success — a code that works twice is a code an attacker can
   * use after watching it work once. */
  await tx
    .update(otpChallenges)
    .set({ verifiedAt: now, attempts: challenge.attempts + 1 })
    .where(eq(otpChallenges.id, challenge.id))
  return { kind: 'verified', challengeId: challenge.id, destination: challenge.destination }
}

/** Verifies `code` against the newest live *unbound* challenge for
 *  `destination` — the login path.
 *
 *  Two restrictions keep a code to its purpose (DEF-004):
 *
 *  - `purpose IS NULL` always, so a bound (approval) challenge is invisible
 *    here whatever channel is asked for.
 *  - With no `channel`, only the login channels (`email`, `sms`) are
 *    searched. Before, `/auth/verify-otp` passed no channel and matched the
 *    newest row of *any* channel for the destination — an unauthenticated
 *    caller who knew a customer's phone could spend or burn their pending
 *    estimate-approval code there. */
export async function verifyChallenge(
  tx: Tx,
  input: { destination: string; code: string; channel?: OtpChannel },
  config: AuthConfig,
  now = new Date(),
): Promise<OtpVerdict> {
  const [challenge] = await tx
    .select()
    .from(otpChallenges)
    .where(
      and(
        eq(otpChallenges.destination, input.destination),
        isNull(otpChallenges.verifiedAt),
        isNull(otpChallenges.purpose),
        input.channel
          ? eq(otpChallenges.channel, input.channel)
          : inArray(otpChallenges.channel, [...LOGIN_CHANNELS]),
      ),
    )
    .orderBy(desc(otpChallenges.createdAt))
    .limit(1)
    .for('update')

  if (!challenge) return { kind: 'no_challenge' }
  return settle(tx, challenge, input.code, config, now)
}

/** Verifies a *bound* challenge: the caller names the challenge by id, and it
 *  must be an `approval` row for exactly this purpose, this subject and this
 *  destination, still unconsumed. Anything else is `no_challenge` — and,
 *  deliberately, *no attempt is counted* on a mismatch, so presenting estimate
 *  A's challenge on estimate B neither signs B nor burns A (DEF-004). The
 *  lookup does not say which part failed to match; that would tell a prober
 *  which ids exist. */
export async function verifyBoundChallenge(
  tx: Tx,
  input: { challengeId: string; code: string; destination: string; purpose: OtpPurpose; subjectId: string },
  config: AuthConfig,
  now = new Date(),
): Promise<OtpVerdict> {
  const [challenge] = await tx
    .select()
    .from(otpChallenges)
    .where(
      and(
        eq(otpChallenges.id, input.challengeId),
        eq(otpChallenges.channel, 'approval'),
        eq(otpChallenges.purpose, input.purpose),
        eq(otpChallenges.subjectId, input.subjectId),
        eq(otpChallenges.destination, input.destination),
        isNull(otpChallenges.verifiedAt),
      ),
    )
    .limit(1)
    .for('update')

  if (!challenge) return { kind: 'no_challenge' }
  return settle(tx, challenge, input.code, config, now)
}

/** Read-only proof that a bound challenge was verified: the same row
 *  `verifyBoundChallenge` consumed — `approval` channel, this purpose, this
 *  subject, this destination — with `verified_at` set, and still inside its
 *  own expiry. Nothing is consumed and no attempt is counted, so a route can
 *  ask "did the code step run?" before it writes what the code authorises.
 *
 *  The expiry bound is what keeps a signature close to its code: a challenge
 *  verified an hour ago no longer authorises anything. As with verification,
 *  the lookup does not say which part failed to match. */
export async function isBoundChallengeVerified(
  tx: Tx,
  input: { challengeId: string; destination: string; purpose: OtpPurpose; subjectId: string },
  now = new Date(),
): Promise<boolean> {
  const [challenge] = await tx
    .select({ verifiedAt: otpChallenges.verifiedAt, expiresAt: otpChallenges.expiresAt })
    .from(otpChallenges)
    .where(
      and(
        eq(otpChallenges.id, input.challengeId),
        eq(otpChallenges.channel, 'approval'),
        eq(otpChallenges.purpose, input.purpose),
        eq(otpChallenges.subjectId, input.subjectId),
        eq(otpChallenges.destination, input.destination),
        isNotNull(otpChallenges.verifiedAt),
      ),
    )
    .limit(1)

  return challenge !== undefined && challenge.expiresAt.getTime() > now.getTime()
}

/** A recovery token is `<challengeId>.<code>`: the id names the row so the user
 *  can be found without the email being resubmitted, and the code is the secret.
 *  Only its digest is stored. */
export function recoveryToken(challenge: IssuedChallenge): string {
  return `${challenge.id}.${challenge.code}`
}

export function splitRecoveryToken(token: string): { id: string; code: string } | null {
  const index = token.indexOf('.')
  if (index <= 0 || index === token.length - 1) return null
  return { id: token.slice(0, index), code: token.slice(index + 1) }
}

/** Verifies a recovery token by id, which is how reset/invite differ from
 *  OTP: the destination is not resubmitted by the caller, it is read off the
 *  row. `channel` defaults to `'reset'`; pass `'invite'` for a staff-invite
 *  acceptance link so a reset token can never be replayed to activate an
 *  invite or vice versa. */
export async function verifyRecoveryToken(
  tx: Tx,
  token: string,
  config: AuthConfig,
  channel: 'reset' | 'invite' = 'reset',
  now = new Date(),
): Promise<OtpVerdict> {
  const parts = splitRecoveryToken(token)
  if (!parts) return { kind: 'no_challenge' }

  const [challenge] = await tx
    .select()
    .from(otpChallenges)
    .where(and(eq(otpChallenges.id, parts.id), eq(otpChallenges.channel, channel)))
    .limit(1)
    .for('update')

  if (!challenge || challenge.verifiedAt) return { kind: 'no_challenge' }
  return settle(tx, challenge, parts.code, config, now)
}

/** A read-only look at a recovery/invite token: does it exist, is it still
 *  live, and does the code actually match — without consuming it or counting
 *  an attempt. Used to show who a link is for (`GET /auth/invite/:token`)
 *  before the person commits to setting a password on it; the token is only
 *  consumed by `verifyRecoveryToken`, at accept time. */
export async function peekRecoveryToken(
  tx: Tx,
  token: string,
  config: AuthConfig,
  channel: 'reset' | 'invite' = 'reset',
  now = new Date(),
): Promise<{ destination: string } | null> {
  const parts = splitRecoveryToken(token)
  if (!parts) return null

  const [challenge] = await tx
    .select()
    .from(otpChallenges)
    .where(and(eq(otpChallenges.id, parts.id), eq(otpChallenges.channel, channel)))
    .limit(1)

  if (!challenge || challenge.verifiedAt) return null
  if (challenge.expiresAt.getTime() <= now.getTime()) return null
  if (challenge.attempts >= config.OTP_MAX_ATTEMPTS) return null
  if (!codesMatch(challenge.codeHash, hashCode(parts.code))) return null

  return { destination: challenge.destination }
}

/* ------------------------------------------------------- route-plane entry
 *
 * `otp_challenges` is authentication material with no tenant column, so the
 * database confines it to the platform scope (0166). Everything inside
 * `src/auth` already reaches it through `withAuthPlane`. Three route files
 * also issue or verify bound challenges — estimate approval, the public
 * approval link, and repair-case consent/sign-off — and they used to pass
 * their `withTenant` transaction straight in, which worked only because the
 * table had no policy. These wrappers are the door they use instead: they
 * open the auth plane themselves, so a route can never reach the table under
 * a tenant scope, and `src/auth` stays the only module that names
 * `withAuthPlane` (isolation.test.ts fences exactly that).
 *
 * The challenge runs in its own committed transaction, not the caller's:
 * a code that was issued and SMS-delivered must survive the tenant write
 * that follows failing, or the cooldown would not apply to the retry — the
 * same ordering `registerCustomer` already documents ("After the commit,
 * never inside it"). */

/** Issues a bound approval challenge on the auth plane, for routes. */
export async function issueBoundChallengeOnAuthPlane(
  db: Database,
  input: {
    destination: string
    binding: { purpose: OtpPurpose; subjectId: string }
  },
  config: AuthConfig,
): Promise<IssuedChallenge> {
  return withAuthPlane(db, (tx) =>
    issueChallenge(tx, { channel: 'approval', destination: input.destination, binding: input.binding }, config),
  )
}

/** Verifies a bound approval challenge on the auth plane, for routes. */
export async function verifyBoundChallengeOnAuthPlane(
  db: Database,
  input: { challengeId: string; code: string; destination: string; purpose: OtpPurpose; subjectId: string },
  config: AuthConfig,
): Promise<OtpVerdict> {
  return withAuthPlane(db, (tx) => verifyBoundChallenge(tx, input, config))
}

/** Asks the auth plane whether a bound challenge was verified, for routes. */
export function verifiedBoundChallengeOnAuthPlane(
  db: Database,
  input: { challengeId: string; destination: string; purpose: OtpPurpose; subjectId: string },
): Promise<boolean> {
  return withAuthPlane(db, (tx) => isBoundChallengeVerified(tx, input))
}

/** Live challenges for a destination, used by the tests and by the throttle. */
export async function liveChallengeCount(
  tx: Tx,
  destination: string,
  now = new Date(),
): Promise<number> {
  const rows = await tx
    .select({ id: otpChallenges.id })
    .from(otpChallenges)
    .where(
      and(
        eq(otpChallenges.destination, destination),
        isNull(otpChallenges.verifiedAt),
        gt(otpChallenges.expiresAt, now),
      ),
    )
  return rows.length
}
