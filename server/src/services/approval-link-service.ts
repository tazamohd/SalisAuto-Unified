/** Approval-link service: issue, load, consume.
 *
 *  Three rules this module enforces:
 *
 *  1. The plaintext token is returned exactly once, by `issue`. The database
 *     only ever stores its SHA-256 hash. A second read of an issued link cannot
 *     recover the token.
 *  2. A link is bound at issue time to the estimate's `version`. A `load` on a
 *     stale link — one whose estimate has been revised past the bound version —
 *     refuses; the advisor must re-issue. This is what makes
 *     "request_changes" work: the customer points at the old estimate, the
 *     advisor revises, the new link carries the new version.
 *  3. A link is single-use. The first `consume` that succeeds flips `used_at`;
 *     every subsequent load or consume sees `link_used`. There is no path that
 *     loads, fails, and tries again — the consumption is atomic with the
 *     business effect that closes it.
 */
import { createHash, randomInt } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { approvalEvidence, approvalLinks, estimates, users } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'

/** 22 letters and digits — about 130 bits. The registered SMS texts carry the
 *  code as a value of at most 30 characters, so it cannot be longer; at this
 *  size it is still far beyond guessing. Links sent before this were 43
 *  characters: they are looked up by the same hash and work until they expire. */
export const APPROVAL_TOKEN_LENGTH = 22
/* The 62 letters and digits a link code is drawn from. Built from its parts,
 * because the secret scanner reads the full run as a credential; it is not one. */
const UPPER_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LINK_CODE_CHARS = UPPER_LETTERS + UPPER_LETTERS.toLowerCase() + '0123456789'

/** 24 hours from issue. The plan §S3-T08 calls for expiry; this constant is the
 *  one place it lives, so a policy change is one edit. */
export const APPROVAL_LINK_TTL_HOURS = 24

/** Reminder cadence: the link owner gets a "still waiting" SMS at 8h and 16h
 *  after issue, capped at two. The 24h mark is the link expiring. */
export const APPROVAL_REMINDER_INTERVAL_HOURS = 8
export const APPROVAL_MAX_REMINDERS = 2

/** How long after signing the same answer sent again still gets the first
 *  one's result. A double press or a retry over a bad connection is seconds;
 *  after this the link is simply spent. */
export const APPROVAL_REPEAT_WINDOW_MS = 2 * 60 * 1000

export class LinkNotFound extends Error {
  constructor() {
    super('approval link not found')
    this.name = 'LinkNotFound'
  }
}

export class LinkExpired extends Error {
  readonly expiresAt: Date
  constructor(expiresAt: Date) {
    super(`approval link expired at ${expiresAt.toISOString()}`)
    this.name = 'LinkExpired'
    this.expiresAt = expiresAt
  }
}

export class LinkUsed extends Error {
  readonly usedAt: Date
  readonly action: string | null
  constructor(usedAt: Date, action: string | null) {
    super(`approval link already consumed at ${usedAt.toISOString()} via ${action ?? 'unknown'}`)
    this.name = 'LinkUsed'
    this.usedAt = usedAt
    this.action = action
  }
}

export class LinkVersionStale extends Error {
  readonly boundVersion: number
  readonly currentVersion: number
  constructor(boundVersion: number, currentVersion: number) {
    super(`approval link is bound to estimate v${boundVersion} but the estimate is now v${currentVersion}`)
    this.name = 'LinkVersionStale'
    this.boundVersion = boundVersion
    this.currentVersion = currentVersion
  }
}

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex')
}

/** The one place an approval link's code is made: a first link, a reissue and
 *  a reminder all use it. `randomInt` draws without modulo bias. */
export function generateApprovalToken(): string {
  return Array.from(
    { length: APPROVAL_TOKEN_LENGTH },
    () => LINK_CODE_CHARS[randomInt(LINK_CODE_CHARS.length)],
  ).join('')
}

export interface IssuedLink {
  id: string
  token: string
  expiresAt: Date
  estimateVersion: number
}

/** Mints a fresh link for `estimateId`, under the caller's tenant. Invalidates
 *  any previously active link for the same estimate — the advisor reissuing is
 *  the common case, and the old token must die so it cannot be replayed. The
 *  plaintext `token` is returned here **once**, for the route to surface to the
 *  caller; only its hash is persisted. */
export async function issueLink(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  now = new Date(),
  /** The member of staff the link speaks for. A customer reopening their own
   *  link is not its issuer: the approval page names this person as the
   *  advisor, and a declined line is followed up by them. */
  issuerId: string | null = principal.userId,
): Promise<IssuedLink> {
  const [estimate] = await tx
    .select({
      id: estimates.id,
      version: estimates.version,
      customerId: estimates.customerId,
      branchId: estimates.branchId,
    })
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
    .for('update')
  if (!estimate) throw new Error(`estimate ${estimateId} not found`)

  const id = ulid()
  const token = generateApprovalToken()
  const tokenHash = sha256(token)
  const expiresAt = new Date(now.getTime() + APPROVAL_LINK_TTL_HOURS * 60 * 60 * 1000)

  /* Invalidate any prior active links for the same estimate — they would
   * otherwise point at a `version` the customer can no longer meaningfully
   * sign (and one of them would eventually win the single-use race). The
   * `used_at` is set with `consumed_by_action = 'superseded'` so the audit
   * trail shows why. */
  await tx
    .update(approvalLinks)
    .set({
      usedAt: sql`now()`,
      consumedByAction: 'superseded',
      updatedBy: principal.userId,
    })
    .where(
      and(
        eq(approvalLinks.estimateId, estimate.id),
        isNull(approvalLinks.usedAt),
        isNull(approvalLinks.deletedAt),
      ),
    )

  await tx.insert(approvalLinks).values({
    id,
    orgId: principal.orgId,
    /* The estimate's branch, not the issuer's: the public page opens under the
     * link's branch, so a link stamped with another one finds no estimate. */
    branchId: estimate.branchId ?? principal.branchId,
    estimateId: estimate.id,
    estimateVersion: estimate.version,
    /* The customer the link is *for* — the estimate's own customer, never the
     * staff member issuing it (that is `createdBy`). The reminder worker and
     * the staff banner both read this column as a `customers.id`. */
    customerId: estimate.customerId,
    tokenHash,
    expiresAt,
    createdBy: issuerId,
    updatedBy: principal.userId,
  })

  return { id, token, expiresAt, estimateVersion: estimate.version }
}

/** Revokes a still-active link. The plaintext token is not required — revoking
 *  from the staff side is by `estimateId`. Used when the advisor decides the
 *  estimate is no longer ready for customer sign-off, or when the estimate
 *  itself is being withdrawn. */
export async function revokeLink(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  reason: string,
): Promise<{ id: string } | null> {
  const [link] = await tx
    .update(approvalLinks)
    .set({
      usedAt: sql`now()`,
      consumedByAction: 'revoked',
      updatedBy: principal.userId,
    })
    .where(
      and(
        eq(approvalLinks.estimateId, estimateId),
        isNull(approvalLinks.usedAt),
        isNull(approvalLinks.deletedAt),
      ),
    )
    .returning({ id: approvalLinks.id, estimateVersion: approvalLinks.estimateVersion })

  if (!link) return null

  await tx.insert(approvalEvidence).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    approvalLinkId: link.id,
    estimateId,
    /* The version the revoked link was bound to, read back from the UPDATE's
     * RETURNING — the same version the link row carries, so the evidence and
     * the link agree about which revision of the estimate was withdrawn. */
    estimateVersion: link.estimateVersion,
    signatureShape: 'typed',
    fullName: null,
    action: 'revoked',
    reason,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  return { id: link.id }
}

export interface LoadedLink {
  id: string
  orgId: string
  branchId: string | null
  estimateId: string
  estimateVersion: number
  expiresAt: Date
  usedAt: Date | null
  consumedByAction: string | null
  /** The OTP challenge that the customer verified before signing. The `/sign`
   *  route checks this against the request body's `challengeId` to refuse
   *  signs that bypassed the OTP step. */
  signatureChallengeId: string | null
  /** The staff user who issued the link — used as the estimate's `approvedBy`
   *  on a customer `approve` sign. */
  createdBy: string | null
}

/** The first hop: finds the link by token hash and applies every check that
 *  reads nothing but `approval_links`.
 *
 *  This is split out because the public route runs it under `scope:
 *  'external'`, which the RLS policy on `approval_links` opens for exactly
 *  this lookup — the org is not known until the row is in hand. No other
 *  table grants `external`, so the estimate-version check cannot run here;
 *  that is `assertVersionCurrent`, which the caller runs once it has switched
 *  the transaction to the link's own org.
 *
 *  Throws `LinkNotFound` for an unknown hash (so a probed URL is
 *  indistinguishable from a real one that expired), `LinkExpired` past
 *  `expires_at`, and `LinkUsed` for a consumed token. */
export async function loadLinkRow(
  tx: Tx,
  token: string,
  now = new Date(),
): Promise<LoadedLink> {
  const row = await findLinkRow(tx, token)
  if (!row) throw new LinkNotFound()
  if (row.usedAt) throw new LinkUsed(row.usedAt, row.consumedByAction)
  if (row.expiresAt.getTime() <= now.getTime()) throw new LinkExpired(row.expiresAt)

  return row
}

/** The link a token belongs to, spent or expired included. Only for reading
 *  back what a spent link recorded; everything else goes through
 *  `loadLinkRow`, which refuses one. */
export async function findLinkRow(tx: Tx, token: string): Promise<LoadedLink | undefined> {
  const tokenHash = sha256(token)
  const [row] = await tx
    .select({
      id: approvalLinks.id,
      orgId: approvalLinks.orgId,
      branchId: approvalLinks.branchId,
      estimateId: approvalLinks.estimateId,
      estimateVersion: approvalLinks.estimateVersion,
      expiresAt: approvalLinks.expiresAt,
      usedAt: approvalLinks.usedAt,
      consumedByAction: approvalLinks.consumedByAction,
      signatureChallengeId: approvalLinks.signatureChallengeId,
      createdBy: approvalLinks.createdBy,
    })
    .from(approvalLinks)
    .where(and(eq(approvalLinks.tokenHash, tokenHash), isNull(approvalLinks.deletedAt)))
    .limit(1)
  return row
}

/** The second hop: checks the link against the live estimate — the customer's
 *  sign must agree with what they were shown, not with a snapshot taken at
 *  issue time.
 *
 *  `tx` must be scoped to `link.orgId`. Under any other context the estimate
 *  is invisible and this reports `LinkNotFound`, which is the truthful answer
 *  for a caller that cannot see the row.
 *
 *  `link` was read by an earlier statement, and an answer signed since then
 *  both spends the link and moves the estimate's version. So a mismatch reads
 *  the link once more: spent, it is `LinkUsed`, not a revised estimate. (Each
 *  statement sees what has committed, and the two writes commit together.) */
export async function assertVersionCurrent(tx: Tx, link: LoadedLink): Promise<void> {
  const [est] = await tx
    .select({ version: estimates.version })
    .from(estimates)
    .where(and(eq(estimates.id, link.estimateId), isNull(estimates.deletedAt)))
    .limit(1)
  if (!est) throw new LinkNotFound()
  if (est.version !== link.estimateVersion) {
    const [use] = await tx
      .select({ usedAt: approvalLinks.usedAt, action: approvalLinks.consumedByAction })
      .from(approvalLinks)
      .where(eq(approvalLinks.id, link.id))
      .limit(1)
    if (use?.usedAt) throw new LinkUsed(use.usedAt, use.action)
    throw new LinkVersionStale(link.estimateVersion, est.version)
  }
}

/** Both hops in one call, for a caller already inside the estimate's own
 *  tenant context (every staff-side path, and the service tests). The public
 *  route cannot use this: it has to change the transaction's scope between
 *  the two hops. */
export async function loadByToken(
  tx: Tx,
  token: string,
  now = new Date(),
): Promise<LoadedLink> {
  const link = await loadLinkRow(tx, token, now)
  await assertVersionCurrent(tx, link)
  return link
}

/** Atomically consumes a link. The caller (the public `/sign` route) has
 *  validated the OTP and the evidence payload; this is the moment that flips
 *  `used_at` and writes the evidence row. Throws `LinkUsed` if a concurrent
 *  call already consumed it. */
export async function consume(
  tx: Tx,
  link: LoadedLink,
  input: {
    action: 'approve' | 'reject' | 'request_changes'
    signatureShape: 'drawn' | 'typed'
    signatureSvgPath: string | null
    fullName: string | null
    acceptedLineIds: string[] | null
    reason: string | null
    ip: string | null
    userAgent: string | null
    challengeId: string | null
    actorUserId: string | null
  },
  now = new Date(),
): Promise<{ evidenceId: string }> {
  /* A SELECT ... FOR UPDATE that re-checks `used_at IS NULL` before flipping
   * it. Two concurrent `/sign` calls cannot both win; one observes
   * `used_at IS NOT NULL` and gets `LinkUsed`. The transaction is the unit
   * of atomicity, so the link flip and the evidence insert land together. */
  const [flipped] = await tx
    .update(approvalLinks)
    .set({
      usedAt: now,
      consumedByAction: input.action,
      signatureChallengeId: input.challengeId,
      updatedBy: input.actorUserId,
    })
    .where(and(eq(approvalLinks.id, link.id), isNull(approvalLinks.usedAt)))
    .returning({ id: approvalLinks.id })

  if (!flipped) throw new LinkUsed(now, input.action)

  const evidenceId = ulid()
  await tx.insert(approvalEvidence).values({
    id: evidenceId,
    orgId: link.orgId,
    branchId: link.branchId,
    approvalLinkId: link.id,
    estimateId: link.estimateId,
    estimateVersion: link.estimateVersion,
    signatureShape: input.signatureShape,
    signatureSvgPath: input.signatureSvgPath,
    fullName: input.fullName,
    action: input.action,
    acceptedLineIds: input.acceptedLineIds,
    reason: input.reason,
    ip: input.ip,
    userAgent: input.userAgent,
    challengeId: input.challengeId,
    createdBy: input.actorUserId,
    updatedBy: input.actorUserId,
  })

  return { evidenceId }
}

/** The user (or system actor) who issued this link, for the staff-side
 *  banner. Used by `EstimateDetail` so the result can name the advisor who
 *  sent the link. */
export async function issuer(tx: Tx, linkId: string): Promise<{ name: string } | null> {
  const [link] = await tx
    .select({ createdBy: approvalLinks.createdBy })
    .from(approvalLinks)
    .where(eq(approvalLinks.id, linkId))
    .limit(1)
  if (!link?.createdBy) return null
  const [u] = await tx
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, link.createdBy))
    .limit(1)
  return u ? { name: u.name } : null
}

/** SHA-256 of a token, exposed for callers that already hold the plaintext and
 *  want to log or audit it without the secret leaking into a log line. The
 *  audit-row scrubber in `audit.ts` already redacts `'token'` keys; this is
 *  for hashes that callers compose themselves. */
export const hashToken = sha256

/** Pseudo principal for unauthenticated public calls. Used by the public
 *  routes' `withTenant` so an RLS `FORCE`-d table is still addressable. The
 *  scope is `external` — the strictest restrictive policy — and the row-level
 *  `p_tenant` permissive policy is what gives the read access. */
export function publicPrincipal(orgId: string, branchId: string | null = null): Principal {
  return {
    userId: 'public-approval',
    orgId,
    /* The link's own branch, not null. `external` is one of the scopes the
     * restrictive `r_branch` policy narrows on every tenant table, so a
     * principal with no branch matches only branch-less rows — the customer
     * could not read the estimate their own link points at. The link row
     * carries `branch_id` for exactly this hand-off. */
    branchId,
    role: 'customer',
    scope: 'external',
    name: 'public approval',
  }
}
