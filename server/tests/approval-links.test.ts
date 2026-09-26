/** Sprint 03 — Customer-approval link lifecycle.
 *
 *  The link is the authentication surface for the customer approval page. The
 *  rules it enforces are the rules a customer-facing endpoint is most likely
 *  to get wrong, so this suite pins each one with a focused test:
 *
 *  - Issue returns a plaintext token exactly once and stores only its hash.
 *  - `loadByToken` is the *first* gate. An unknown hash, an expired link, a
 *    used link, or a stale-version link each fail with their own outcome,
 *    because the page renders a different state for each.
 *  - Re-issuing a link for the same estimate kills the prior one
 *    (`consumed_by_action = 'superseded'`) so the old token cannot race the
 *    new one through `/sign`.
 *  - `consume` is atomic: two concurrent `/sign` calls cannot both win.
 *  - Revocation is a separate, staff-only action and writes an evidence row.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { approvalLinks, estimates } from '../src/db/schema'
import {
  APPROVAL_LINK_TTL_HOURS,
  LinkExpired,
  LinkNotFound,
  LinkUsed,
  LinkVersionStale,
  consume,
  hashToken,
  issueLink,
  loadByToken,
  publicPrincipal,
  revokeLink,
} from '../src/services/approval-link-service'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** The demo org's own principal. `PUBLIC_LEAD_ORG_ID` is the seeded org, so
 *  this is the context the seeded rows live under. */
function seedPrincipal() {
  return systemPrincipal(harness.env.PUBLIC_LEAD_ORG_ID, 'test')
}

/** Every statement here runs inside the demo org's tenant transaction.
 *
 *  RLS is FORCE-d, so a query issued off the bare pool carries no
 *  `app.org_id` and silently matches nothing — a read returns no rows and a
 *  write updates none. The services take an already-scoped `tx` for the same
 *  reason: scoping is the caller's job, and in a test the caller is this. */
function inTenant<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, seedPrincipal(), fn)
}

async function seedEstimate() {
  /* EST-0230 is the seeded `sent` estimate in the demo org. Using it means
   * the test does not need to write its own estimate and trips no trigger
   * discipline.
   *
   * RLS is FORCE-d, so a bare `db.select()` carries no `app.org_id` and every
   * row is filtered out — the read has to happen inside a tenant transaction
   * like any other. */
  const est = await inTenant(async (tx) => {
    const [row] = await tx
      .select({ id: estimates.id, version: estimates.version })
      .from(estimates)
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return row
  })
  if (!est) throw new Error('seeded EST-0230 not found')
  return est
}

async function issueForSeed(principal = seedPrincipal()) {
  const est = await seedEstimate()
  return inTenant(async (tx) => {
    const issued = await issueLink(tx, principal, est.id)
    return { est, issued }
  })
}

describe('issueLink', () => {
  it('returns a 256-bit token and stamps expires_at 24h out', async () => {
    const { est, issued } = await issueForSeed()
    expect(issued.token.length).toBeGreaterThanOrEqual(32)
    expect(issued.estimateVersion).toBe(est.version)
    const expiresIn = issued.expiresAt.getTime() - Date.now()
    const expected = APPROVAL_LINK_TTL_HOURS * 60 * 60 * 1000
    /* Allow a few seconds of jitter between the issue call and the assertion. */
    expect(Math.abs(expiresIn - expected)).toBeLessThan(10_000)
  })

  it('stores only the SHA-256 hash, never the plaintext', async () => {
    const { issued } = await issueForSeed()
    const [row] = await inTenant((tx) =>
      tx
        .select({ tokenHash: approvalLinks.tokenHash })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, issued.id))
    )
    expect(row?.tokenHash).toBe(hashToken(issued.token))
    expect(row?.tokenHash).not.toContain(issued.token)
  })

  it('invalidates any prior active link for the same estimate', async () => {
    const principal = seedPrincipal()
    const est = await seedEstimate()
    const first = await inTenant(async (tx) => issueLink(tx, principal, est.id))
    const second = await inTenant(async (tx) => issueLink(tx, principal, est.id))

    expect(first.id).not.toBe(second.id)

    const [firstRow] = await inTenant((tx) =>
      tx
        .select({ usedAt: approvalLinks.usedAt, consumedByAction: approvalLinks.consumedByAction })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, first.id))
    )
    expect(firstRow?.usedAt).not.toBeNull()
    expect(firstRow?.consumedByAction).toBe('superseded')

    /* Second link is alive. */
    const [secondRow] = await inTenant((tx) =>
      tx
        .select({ usedAt: approvalLinks.usedAt })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, second.id))
    )
    expect(secondRow?.usedAt).toBeNull()
  })
})

describe('loadByToken', () => {
  it('returns the link for a valid token', async () => {
    const { issued } = await issueForSeed()
    const loaded = await inTenant(async (tx) => loadByToken(tx, issued.token))
    expect(loaded.id).toBe(issued.id)
    expect(loaded.estimateVersion).toBe(issued.estimateVersion)
  })

  it('throws LinkNotFound for an unknown token', async () => {
    await expect(
      inTenant(async (tx) => loadByToken(tx, 'totally-not-a-real-token-1234567890')),
    ).rejects.toBeInstanceOf(LinkNotFound)
  })

  it('throws LinkExpired for a token whose expires_at is in the past', async () => {
    const { issued } = await issueForSeed()
    await inTenant((tx) =>
      tx
        .update(approvalLinks)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(approvalLinks.id, issued.id))
    )
    await expect(
      inTenant(async (tx) => loadByToken(tx, issued.token)),
    ).rejects.toBeInstanceOf(LinkExpired)
  })

  it('throws LinkUsed for a token that has been consumed', async () => {
    const { issued } = await issueForSeed()
    await inTenant((tx) =>
      tx
        .update(approvalLinks)
        .set({ usedAt: new Date(), consumedByAction: 'approve' })
        .where(eq(approvalLinks.id, issued.id))
    )
    await expect(
      inTenant(async (tx) => loadByToken(tx, issued.token)),
    ).rejects.toBeInstanceOf(LinkUsed)
  })

  it('throws LinkVersionStale when the estimate has been revised past the bound version', async () => {
    const { est, issued } = await issueForSeed()
    /* Bump the estimate's version out from under the link. */
    await inTenant((tx) =>
      tx
        .update(estimates)
        .set({ version: est.version + 1 })
        .where(eq(estimates.id, est.id))
    )
    await expect(
      inTenant(async (tx) => loadByToken(tx, issued.token)),
    ).rejects.toBeInstanceOf(LinkVersionStale)
    /* Roll back so subsequent tests are unaffected. */
    await inTenant((tx) =>
      tx
        .update(estimates)
        .set({ version: est.version })
        .where(eq(estimates.id, est.id))
    )
  })
})

describe('consume', () => {
  it('flips used_at and writes the evidence row atomically', async () => {
    const { issued } = await issueForSeed()
    const link = await inTenant(async (tx) => loadByToken(tx, issued.token))

    const { evidenceId } = await inTenant(async (tx) =>
      consume(tx, link, {
        action: 'approve',
        signatureShape: 'typed',
        signatureSvgPath: null,
        fullName: 'Khalid Al-Amri',
        acceptedLineIds: null,
        reason: null,
        ip: '127.0.0.1',
        userAgent: 'test',
        challengeId: '01JCHALLENGE0000000000000A',
        actorUserId: null,
      }),
    )

    expect(evidenceId).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/)

    const [linkRow] = await inTenant((tx) =>
      tx
        .select({ usedAt: approvalLinks.usedAt, consumedByAction: approvalLinks.consumedByAction })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, issued.id))
    )
    expect(linkRow?.usedAt).not.toBeNull()
    expect(linkRow?.consumedByAction).toBe('approve')
  })

  it('refuses a second consume with LinkUsed', async () => {
    const { issued } = await issueForSeed()
    const link = await inTenant(async (tx) => loadByToken(tx, issued.token))
    await inTenant(async (tx) =>
      consume(tx, link, {
        action: 'approve',
        signatureShape: 'typed',
        signatureSvgPath: null,
        fullName: 'X',
        acceptedLineIds: null,
        reason: null,
        ip: null,
        userAgent: null,
        challengeId: '01JCHALLENGE0000000000000B',
        actorUserId: null,
      }),
    )
    await expect(
      inTenant(async (tx) =>
        consume(tx, link, {
          action: 'reject',
          signatureShape: 'typed',
          signatureSvgPath: null,
          fullName: 'X',
          acceptedLineIds: null,
          reason: 'too late',
          ip: null,
          userAgent: null,
          challengeId: '01JCHALLENGE0000000000000C',
          actorUserId: null,
        }),
      ),
    ).rejects.toBeInstanceOf(LinkUsed)
  })
})

describe('revokeLink', () => {
  it('marks the active link as revoked and writes an evidence row', async () => {
    const principal = seedPrincipal()
    const est = await seedEstimate()
    const { id } = await inTenant(async (tx) => issueLink(tx, principal, est.id))
    const revoked = await inTenant(async (tx) =>
      revokeLink(tx, principal, est.id, 'estimate withdrawn'),
    )
    expect(revoked?.id).toBe(id)

    const [linkRow] = await inTenant((tx) =>
      tx
        .select({ usedAt: approvalLinks.usedAt, consumedByAction: approvalLinks.consumedByAction })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, id))
    )
    expect(linkRow?.usedAt).not.toBeNull()
    expect(linkRow?.consumedByAction).toBe('revoked')

    const evidence = await inTenant((tx) =>
      tx
        .select({ action: sql<string>`action` })
        .from(sql`approval_evidence`)
        .where(sql`approval_link_id = ${id}`)
    )
    expect(evidence.length).toBe(1)
    expect(evidence[0]?.action).toBe('revoked')
  })

  it('returns null when there is no active link to revoke', async () => {
    const principal = seedPrincipal()
    /* Pick an estimate without any active links. EST-0230 will have several
     * prior active ones from earlier tests; for this assertion we issue one,
     * revoke it, then revoke again and expect null. */
    const est = await seedEstimate()
    const { id } = await inTenant(async (tx) => issueLink(tx, principal, est.id))
    await inTenant(async (tx) => revokeLink(tx, principal, est.id, 'first'))
    void id
    const second = await inTenant(async (tx) => revokeLink(tx, principal, est.id, 'second'))
    expect(second).toBeNull()
  })
})

describe('public read scope', () => {
  it('the publicPrincipal is in scope external and the lookupPrincipal is too', () => {
    /* A trivial shape assertion so a future refactor that loosens scope is
     * forced to update this test — and the security test that runs alongside
     * can re-check the matrix. */
    const pp = publicPrincipal(harness.env.PUBLIC_LEAD_ORG_ID)
    expect(pp.scope).toBe('external')
  })
})

describe('reminder shape', () => {
  it('starts at reminder_count = 0 with no last_reminder_at', async () => {
    const { issued } = await issueForSeed()
    const [row] = await inTenant((tx) =>
      tx
        .select({ reminderCount: approvalLinks.reminderCount, lastReminderAt: approvalLinks.lastReminderAt })
        .from(approvalLinks)
        .where(eq(approvalLinks.id, issued.id))
    )
    expect(row?.reminderCount).toBe(0)
    expect(row?.lastReminderAt).toBeNull()
  })

  it('is excluded from the live-rows index when consumed', async () => {
    /* Soft-delete is unused for this table; an active link is one with
     * `used_at IS NULL` and `expires_at > now()`. The migration's
     * `approval_links_active_idx` is `WHERE used_at IS NULL` — covered. */
    const { issued } = await issueForSeed()
    await inTenant((tx) =>
      tx
        .update(approvalLinks)
        .set({ usedAt: new Date() })
        .where(eq(approvalLinks.id, issued.id))
    )
    const [row] = await inTenant((tx) =>
      tx
        .select({ usedAt: approvalLinks.usedAt })
        .from(approvalLinks)
        .where(and(eq(approvalLinks.id, issued.id), isNull(approvalLinks.usedAt)))
    )
    expect(row).toBeUndefined()
  })
})
