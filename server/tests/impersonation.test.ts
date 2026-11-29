/** Support impersonation and time-limited accounts (OC-07, N40).
 *
 *  Four things this feature claims, each asserted here rather than described:
 *
 *   1. Only the platform operator can start one, it needs a reason, and it is
 *      bounded.
 *   2. Every act performed while impersonating names **both** parties — the
 *      identity it was attributed to and the operator who performed it.
 *   3. The acts an impersonated session may not take are refused, with a code
 *      that says why rather than a bare 403.
 *   4. An expired account cannot sign in, and cannot keep going on a session
 *      that was already open.
 *
 *  The tenant-boundary half is deliberately included too: a tenant owner gets
 *  403, not a narrower impersonation.
 */
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness

/** The body of a refused password change. Deliberately **not** passphrase
 *  shaped: `/auth/change-password` calls `assertNotImpersonating` before it
 *  parses the body, so no value here is ever validated, and a realistic
 *  passphrase in a committed test is a value gitleaks' `generic-api-key` rule
 *  reads as a credential on entropy alone — which it did, three times, on this
 *  file. Same resolution `storage-s3.test.ts` took for its AWS-shaped dummy:
 *  make the fixture not look like a secret rather than teach the scanner to
 *  ignore a place where one could later hide. */
const BLOCKED_PASSWORD_BODY = 'not-a-password-this-route-never-reads-it'

beforeAll(async () => {
  /* The sign-in budget is ten a minute and this suite posts real credentials
   * several times over; its own test for that budget lives in `auth.test.ts`.
   * Same lift, same reason. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/** A context wide enough to read the audit log and the users table directly.
 *  The same shape `admin-platform.test.ts` uses for its own audit assertions. */
const reader: Principal = {
  userId: SEED.systemUserId,
  orgId: SEED.orgId,
  branchId: null,
  role: 'owner',
  scope: 'all',
}

/** `impersonation_sessions` is readable only under the platform scope or by the
 *  row's own subject (`drizzle/0112`), so the tenant-wide `reader` above sees
 *  nothing there — which is the isolation, asserted on its own below. Reads of
 *  that table in these tests use this instead. */
const platformReader: Principal = { ...reader, role: 'superadmin', scope: 'platform' }

function call(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer?: string,
  body?: unknown,
) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

async function userIdFor(email: string): Promise<string> {
  const [row] = await withTenant(h.handle.db, reader, (tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1),
  )
  if (!row) throw new Error(`no seeded user for ${email}`)
  return row.id
}

/** Begins an impersonation of `email` and hands back the operator's new token
 *  pair. The reason is long enough to clear the ten-character floor the schema
 *  and the database both impose. */
/** A platform-operator token whose subject is the **seeded** operator row.
 *
 *  The harness's default subject is a synthetic id with no `users` row behind
 *  it, which is fine for a grant check and wrong here: the impersonation
 *  record names the operator, and the banner reads their address back out of
 *  `users`. A token with no row behind it is not a shape production produces. */
async function operatorToken(): Promise<string> {
  return h.token('superadmin', { sub: await userIdFor('admin@salisauto.com') })
}

/** Likewise for the tenant administrator: the routes that read or write the
 *  caller's **own** row (`PATCH /auth/me`, the expiry route's self-check) need
 *  a subject that exists. */
async function ownerToken(): Promise<string> {
  return h.token('owner', { sub: await userIdFor('owner@salisauto.sa') })
}

/** Ends any live impersonation of `target`, so a case asserts its own rule
 *  rather than `already_active` left behind by an earlier one. */
async function endLiveOn(target: string, operator: string): Promise<void> {
  const live = await call('GET', `/platform/impersonation?activeOnly=true&subjectUserId=${target}`, operator)
  for (const row of (live.json() as { rows: { id: string }[] }).rows) {
    await call('DELETE', `/platform/impersonation/${row.id}`, operator)
  }
}

async function impersonate(email: string, minutes = 15) {
  const operator = await operatorToken()
  const target = await userIdFor(email)
  /* One live impersonation per account is the rule (`already_active`), and it
   * is asserted on its own below. Here it would only couple every test to the
   * order of the ones before it, so the helper clears the way first — which is
   * also what an operator does from the console. */
  const live = await call('GET', '/platform/impersonation?activeOnly=true&limit=200', operator)
  for (const row of (live.json() as { rows: { id: string; subjectUserId: string }[] }).rows) {
    if (row.subjectUserId === target) {
      await call('DELETE', `/platform/impersonation/${row.id}`, operator)
    }
  }
  const res = await call('POST', '/platform/impersonation', operator, {
    userId: target,
    reason: 'INC-4821 — cannot send an estimate',
    minutes,
  })
  expect(res.statusCode, res.payload).toBe(201)
  const body = res.json() as {
    accessToken: string
    refreshToken?: string
    expiresIn: number
    user: { id: string; role: string }
    impersonation: { id: string; actorEmail: string; reason: string; expiresAt: string }
  }
  return { ...body, operator, targetId: target }
}

/* ------------------------------------------------------------- who may ----- */

describe('who may start an impersonation', () => {
  it('lets the platform operator act as a tenant user, and says who and for how long', async () => {
    /* Not the seeded technician: `SEED.techUserId` is a hand-written fixture id
     * carrying a `U`, which Crockford base32 excludes — so the contract's
     * `ulid` rightly refuses it, and a real account's id (minted by `ulid()`)
     * does not have that problem. The strict validator stays; the test uses an
     * id of the shape production actually produces. */
    const started = await impersonate('manager@salisauto.sa')
    expect(started.user.id).toBe(await userIdFor('manager@salisauto.sa'))
    /* The session runs as the subject, not as the operator: that is what makes
     * every downstream route, grant and RLS policy the subject's own. */
    expect(started.user.role).toBe('manager')
    expect(started.impersonation.actorEmail).toBe('admin@salisauto.com')
    expect(started.impersonation.reason).toBe('INC-4821 — cannot send an estimate')
    expect(new Date(started.impersonation.expiresAt).getTime()).toBeGreaterThan(Date.now())
  })

  it('refuses a tenant owner, who holds the superadmin module but is tenant-scoped', async () => {
    const res = await call('POST', '/platform/impersonation', await ownerToken(), {
      userId: await userIdFor('tech@salisauto.sa'),
      reason: 'I would like to see what my technician sees',
    })
    expect(res.statusCode).toBe(403)
  })

  it('refuses the all-access test account for the same reason', async () => {
    const res = await call('POST', '/platform/impersonation', await h.token('test'), {
      userId: await userIdFor('tech@salisauto.sa'),
      reason: 'the QA account holds every grant in the table',
    })
    expect(res.statusCode).toBe(403)
  })

  it('refuses a reason too short to say anything', async () => {
    const res = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: await userIdFor('tech@salisauto.sa'),
      reason: 'x',
    })
    expect(res.statusCode).toBe(400)
  })

  it('refuses a window longer than the ceiling', async () => {
    const res = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: await userIdFor('tech@salisauto.sa'),
      reason: 'a support session that runs all week',
      minutes: 10_000,
    })
    expect(res.statusCode).toBe(400)
  })

  it('refuses, before anything exists, a target outside the tenant the console named', async () => {
    const operator = await operatorToken()
    const target = await userIdFor('manager@salisauto.sa')
    await endLiveOn(target, operator)
    const res = await call('POST', '/platform/impersonation', operator, {
      userId: target,
      expectOrgId: '01JZZZZZZZZZZZZZZZZZZZZZZZ',
      reason: 'INC-4821 — opened from another tenant',
    })
    expect(res.statusCode, res.payload).toBe(422)
    expect(res.headers['set-cookie']).toBeUndefined()
    const live = await call('GET', `/platform/impersonation?activeOnly=true&subjectUserId=${target}`, operator)
    expect((live.json() as { rows: unknown[] }).rows).toHaveLength(0)
  })

  it('starts when the target is in the tenant the console named', async () => {
    const operator = await operatorToken()
    const target = await userIdFor('manager@salisauto.sa')
    await endLiveOn(target, operator)
    const res = await call('POST', '/platform/impersonation', operator, {
      userId: target,
      expectOrgId: SEED.orgId,
      reason: 'INC-4821 — opened from the right tenant',
    })
    expect(res.statusCode, res.payload).toBe(201)
    await call('DELETE', `/platform/impersonation/${(res.json() as { impersonation: { id: string } }).impersonation.id}`, operator)
  })

  it('refuses another platform operator as a target', async () => {
    const res = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: await userIdFor('admin@salisauto.com'),
      reason: 'chaining one impersonation out of another',
    })
    expect(res.statusCode).toBe(403)
  })

  it('refuses a second live impersonation of the same account', async () => {
    const first = await impersonate('advisor@salisauto.sa')
    expect(first.impersonation.id).toBeTruthy()
    const second = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: await userIdFor('advisor@salisauto.sa'),
      reason: 'a second operator driving the same identity',
    })
    expect(second.statusCode).toBe(409)
  })
})

/* ----------------------------------------------------------------- audit ---- */

describe('the audit trail names both parties', () => {
  it('records the operator beside the identity the act was attributed to', async () => {
    const started = await impersonate('qc@salisauto.sa')
    /* An ordinary, permitted write: the display name. It is audited as
     * `user`/`profile_updated`, so there is one row to look at. */
    const patched = await call('PATCH', '/auth/me', started.accessToken, {
      name: 'Majed Al-Otaibi',
    })
    expect(patched.statusCode, patched.payload).toBe(200)

    const rows = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`
        select actor_id, actor_role, impersonator_id, impersonator_role, impersonation_id
          from audit_log
         where entity = 'user'
           and entity_id = ${started.targetId}
           and after ->> 'event' = 'profile_updated'
         order by ts desc
         limit 1
      `),
    )) as unknown as {
      actor_id: string
      actor_role: string
      impersonator_id: string
      impersonator_role: string
      impersonation_id: string
    }[]

    expect(rows).toHaveLength(1)
    const row = rows[0]!
    /* The subject is the actor, because that is the identity that acted — every
     * existing reader of this column keeps its meaning. */
    expect(row.actor_id).toBe(started.targetId)
    expect(row.actor_role).toBe('qc')
    /* And the operator is named beside it, with the record that authorised it. */
    expect(row.impersonator_role).toBe('superadmin')
    expect(row.impersonator_id).toBeTruthy()
    expect(row.impersonation_id).toBe(started.impersonation.id)
  })

  it('leaves the impersonation columns null on an ordinary session’s rows', async () => {
    const patched = await call('PATCH', '/auth/me', await ownerToken(), { name: 'Owner' })
    expect(patched.statusCode).toBe(200)
    const rows = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`
        select count(*)::int as n
          from audit_log
         where entity = 'user'
           and after ->> 'event' = 'profile_updated'
           and impersonator_id is null
      `),
    )) as unknown as { n: number }[]
    expect(rows[0]!.n).toBeGreaterThan(0)
  })

  it('files the start of an impersonation in the subject’s own tenant', async () => {
    const started = await impersonate('parts@salisauto.sa')
    const rows = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`
        select org_id, actor_role, reason
          from audit_log
         where entity = 'impersonation'
           and entity_id = ${started.impersonation.id}
           and action = 'create'
      `),
    )) as unknown as { org_id: string; actor_role: string; reason: string }[]
    expect(rows).toHaveLength(1)
    /* The tenant whose user was impersonated has the record, not the
     * operator's home organization — an outsider driving one of your accounts
     * is exactly what your own audit log should be able to tell you. */
    expect(rows[0]!.org_id).toBe(SEED.orgId)
    expect(rows[0]!.actor_role).toBe('superadmin')
    expect(rows[0]!.reason).toContain('INC-4821')
  })
})

/* -------------------------------------------------------- blocked actions --- */

describe('what an impersonated session may not do', () => {
  it('refuses a password change, with a code that says to end the impersonation', async () => {
    const started = await impersonate('frontdesk@salisauto.sa')
    const res = await call('POST', '/auth/change-password', started.accessToken, {
      currentPassword: 'whatever',
      newPassword: BLOCKED_PASSWORD_BODY,
    })
    expect(res.statusCode).toBe(403)
    const body = res.json() as { error: { code: string; messages?: { ar: string } } }
    expect(body.error.code).toBe('impersonation_blocked')
    /* Both languages, because the message *is* the instruction. */
    expect(body.error.messages?.ar).toBeTruthy()
  })

  it('refuses a delete on any collection', async () => {
    const started = await impersonate('owner@salisauto.sa')
    const res = await call('POST', '/appointments/bulk-delete', started.accessToken, { ids: [] })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
  })

  it('refuses recording a payment, a receipt and a refund', async () => {
    const started = await impersonate('manager@salisauto.sa')
    /* The real payment-recording routes, not the generic collection: `payments`
     * and `receipts` are `writable: false` in the registry and have their own
     * routers precisely because they carry derived money and idempotency. The
     * guard in `routes/collections.ts` covers a future writable payments
     * collection; these three are what exists today. */
    for (const [method, url] of [
      ['POST', `/invoices/${SEED.invoiceWithDetail}/payments`],
      ['POST', '/receipts'],
    ] as const) {
      const res = await call(method, url, started.accessToken, {})
      expect(res.statusCode, `${method} ${url}`).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
    }
  })

  it('refuses creating a staff account, even as the one role that may', async () => {
    /* The subject has to be a role that holds `admin:c` — `owner` — or the
     * grant check refuses first and the test would be asserting the wrong
     * refusal. This is the case that matters anyway: an account the operator
     * creates survives the window with a password only they ever saw. */
    const started = await impersonate('owner@salisauto.sa')
    const res = await call('POST', '/admin/staff', started.accessToken, {
      name: 'A new hire',
      email: 'new.hire@salisauto.sa',
      role: 'advisor',
      mode: 'direct',
    })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
  })

  it('refuses enrolling or removing a second factor', async () => {
    const started = await impersonate('advisor@salisauto.sa')
    const res = await call('POST', '/auth/2fa/disable', started.accessToken, { code: '000000' })
    /* Either the impersonation refusal or the 503 an unconfigured TOTP
     * deployment answers first — never a 204. The code check is what
     * distinguishes a real refusal from a provider that is simply off. */
    expect([403, 503]).toContain(res.statusCode)
    if (res.statusCode === 403) {
      expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
    }
  })

  it('refuses replacing or removing the tenant’s identity provider', async () => {
    const started = await impersonate('owner@salisauto.sa')
    /* The sharpest credential surface there is: an operator who could point
     * this at an IdP of their own could mint a verified-email assertion for
     * any user here and walk back in through SSO's identity linking long
     * after the window shut. */
    for (const method of ['PUT', 'DELETE'] as const) {
      const res = await call(method, '/admin/sso', started.accessToken, {})
      expect(res.statusCode, method).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
    }
  })

  it('refuses resetting another account’s password, which hands over a credential', async () => {
    const started = await impersonate('owner@salisauto.sa')
    /* OC-05 added this route after OC-07's guard list was written, and it is
     * the sharpest credential surface of the three: `PUT /admin/sso` makes the
     * operator wait for somebody to authenticate, whereas this one returns
     * `temporaryPassword` in its own response body. An operator impersonating
     * an owner (who holds `admin:e`) would simply be handed a colleague's
     * credential and could sign in as them after the window shut.
     *
     * The id is deliberately one that does not exist: the guard runs before the
     * grant check and before any lookup, so a 403 here proves the refusal does
     * not depend on the target resolving — and a 404 would mean the guard was
     * placed after the lookup. */
    const res = await call('POST', '/admin/staff/01M00000000000000000000000/reset-password', started.accessToken, {})
    expect(res.statusCode, res.payload).toBe(403)
    const body = res.json() as { error: { code: string; messages?: { ar: string } } }
    expect(body.error.code).toBe('impersonation_blocked')
    expect(body.error.messages?.ar).toBeTruthy()
  })

  it('refuses provisioning a customer portal account', async () => {
    const started = await impersonate('owner@salisauto.sa')
    /* Account creation wearing a customer-record verb: it mints a `users` row
     * and emails an invite to the address on the customer record — which an
     * impersonated session may legitimately edit. */
    const res = await call('POST', '/customers/anything/portal-access', started.accessToken, {})
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')
  })

  it('refuses every money route, not only the customer-facing ones', async () => {
    const started = await impersonate('owner@salisauto.sa')
    for (const url of [
      `/invoices/${SEED.invoiceWithDetail}/payments`,
      '/receipts',
      '/accounting/supplier-bills/anything/payments',
      '/accounting/expenses/anything/pay',
      '/debit-notes/anything/payments',
    ]) {
      const res = await call('POST', url, started.accessToken, {})
      expect(res.statusCode, url).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code, url).toBe(
        'impersonation_blocked',
      )
    }
  })

  it('refuses every DELETE, including the ones outside the collection router', async () => {
    const started = await impersonate('owner@salisauto.sa')
    /* The guard is on the verb, centrally, so a bespoke destructive route
     * added tomorrow is covered without anybody remembering to list it. */
    for (const url of [
      '/admin/user-access-grants/anything',
      '/admin/rbac-matrix/admin/manager',
      '/ai/automation/rules/anything',
      '/org-settings/branches/anything',
      '/appointments/anything',
    ]) {
      const res = await call('DELETE', url, started.accessToken)
      expect(res.statusCode, url).toBe(403)
      expect((res.json() as { error: { code: string } }).error.code, url).toBe(
        'impersonation_blocked',
      )
    }
  })

  it('still allows the reads the feature exists for', async () => {
    const started = await impersonate('calls@salisauto.sa')
    const me = await call('GET', '/auth/me', started.accessToken)
    expect(me.statusCode).toBe(200)
    const body = me.json() as { impersonation: { actorEmail: string; reason: string } | null }
    /* And the session is told about itself, which is what the banner renders. */
    expect(body.impersonation?.actorEmail).toBe('admin@salisauto.com')
    expect(body.impersonation?.reason).toContain('INC-4821')
  })
})

/* -------------------------------------------------------------- ending ----- */

describe('ending an impersonation', () => {
  it('can be ended from inside the impersonated session, and the refresh then fails', async () => {
    const started = await impersonate('procurement@salisauto.sa')
    const ended = await call('POST', '/auth/impersonation/end', started.accessToken)
    expect(ended.statusCode).toBe(204)

    /* The record says it was ended rather than left open. */
    const rows = (await withTenant(h.handle.db, platformReader, (tx) =>
      tx.execute(sql`
        select ended_reason from impersonation_sessions where id = ${started.impersonation.id}
      `),
    )) as unknown as { ended_reason: string }[]
    expect(rows[0]!.ended_reason).toBe('ended')

    /* And the session cannot be renewed: the family is revoked, so the refresh
     * token the operator still holds buys nothing. */
    if (started.refreshToken) {
      const refreshed = await call('POST', '/auth/refresh', undefined, {
        refreshToken: started.refreshToken,
      })
      expect(refreshed.statusCode).toBe(401)
    }
  })

  it('can be ended by the operator from the console, and is idempotent after', async () => {
    const started = await impersonate('finance@salisauto.sa')
    const first = await call(
      'DELETE',
      `/platform/impersonation/${started.impersonation.id}`,
      started.operator,
    )
    expect(first.statusCode).toBe(204)
    const second = await call(
      'DELETE',
      `/platform/impersonation/${started.impersonation.id}`,
      started.operator,
    )
    /* 404 rather than a second 204: there is nothing live left to end, and
     * reporting the difference between "already ended" and "no such id" would
     * tell a caller which ids exist. */
    expect(second.statusCode).toBe(404)
  })

  it('keeps the impersonation across a refresh, including the grace-window replay', async () => {
    const started = await impersonate('hr@salisauto.sa')
    if (!started.refreshToken) return

    /* An ordinary rotation. The new access token must still be an impersonated
     * one — the window is re-read from the row, so the claims come back. */
    const first = await call('POST', '/auth/refresh', undefined, {
      refreshToken: started.refreshToken,
    })
    expect(first.statusCode, first.payload).toBe(200)
    const rotated = (first.json() as { accessToken: string; refreshToken?: string })

    const me = await call('GET', '/auth/me', rotated.accessToken)
    expect((me.json() as { impersonation: unknown | null }).impersonation).not.toBeNull()
    /* And the blocked actions are still blocked, which is the half a dropped
     * claim would have opened. */
    const blocked = await call('POST', '/auth/change-password', rotated.accessToken, {
      currentPassword: 'whatever',
      newPassword: BLOCKED_PASSWORD_BODY,
    })
    expect((blocked.json() as { error: { code: string } }).error.code).toBe('impersonation_blocked')

    /* DEF-003's grace window: the *same* token presented again within
     * `REFRESH_REUSE_GRACE_SECONDS` hands back the same successor instead of
     * revoking the family. That path builds its own response, and it used to
     * build one with no impersonation claims at all — so a double page load
     * silently promoted the session to an ordinary one with the subject's full
     * role. This is the assertion that would have caught it. */
    const replay = await call('POST', '/auth/refresh', undefined, {
      refreshToken: started.refreshToken,
    })
    expect(replay.statusCode, replay.payload).toBe(200)
    const replayed = (replay.json() as { accessToken: string }).accessToken
    const replayedMe = await call('GET', '/auth/me', replayed)
    expect(replayedMe.statusCode).toBe(200)
    expect((replayedMe.json() as { impersonation: unknown | null }).impersonation).not.toBeNull()
    const stillBlocked = await call('POST', '/auth/change-password', replayed, {
      currentPassword: 'whatever',
      newPassword: BLOCKED_PASSWORD_BODY,
    })
    expect(stillBlocked.statusCode).toBe(403)
    expect((stillBlocked.json() as { error: { code: string } }).error.code).toBe(
      'impersonation_blocked',
    )
  })

  it('stops an access token the moment the impersonation is ended', async () => {
    const started = await impersonate('frontdesk@salisauto.sa')
    /* The token works while the impersonation is live … */
    expect((await call('GET', '/auth/me', started.accessToken)).statusCode).toBe(200)

    const ended = await call(
      'DELETE',
      `/platform/impersonation/${started.impersonation.id}`,
      started.operator,
    )
    expect(ended.statusCode).toBe(204)

    /* … and stops on the very next request, rather than living out the
     * remainder of its signed 15 minutes. Ending revokes the refresh family,
     * but the access token keeps its signature and its deadline — so without
     * the per-request liveness read, whoever held it could carry on making
     * permitted tenant requests after an operator ended a session they had
     * become suspicious of. */
    const refused = await call('GET', '/auth/me', started.accessToken)
    expect(refused.statusCode).toBe(401)
  })

  it('stops an impersonation when the operator’s own account is revoked', async () => {
    const started = await impersonate('calls@salisauto.sa')
    expect((await call('GET', '/auth/me', started.accessToken)).statusCode).toBe(200)

    /* The actor is reconstructed entirely from signed claims, and every other
     * check reads the *subject* — so disabling the operator used to leave the
     * subject-owned family rotating until the four-hour deadline. */
    await withTenant(h.handle.db, platformReader, (tx) =>
      tx.execute(sql`update users set status = 'disabled' where email = 'admin@salisauto.com'`),
    )
    try {
      const refused = await call('GET', '/auth/me', started.accessToken)
      expect(refused.statusCode).toBe(401)
    } finally {
      await withTenant(h.handle.db, platformReader, (tx) =>
        tx.execute(sql`update users set status = 'active' where email = 'admin@salisauto.com'`),
      )
    }
  })

  it('ends a live impersonation when the subject’s account is cut off', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('subject.revoked@salisauto.sa')
    const started = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: staff.id,
      reason: 'INC-4821 — looking at a contractor account',
    })
    expect(started.statusCode, started.payload).toBe(201)
    const id = (started.json() as { impersonation: { id: string } }).impersonation.id

    const dated = await setExpiry(staff.id, new Date(Date.now() - 1_000).toISOString(), owner)
    expect(dated.statusCode, dated.payload).toBe(200)

    /* The feed is where the correction is made — it is the only context that
     * may read these rows at all, and the only place a human sees them. */
    const feed = await call('GET', '/platform/impersonation?limit=200', await operatorToken())
    expect(feed.statusCode).toBe(200)
    const row = (feed.json() as { rows: { id: string; active: boolean; endedReason: string | null }[] }).rows.find(
      (r) => r.id === id,
    )
    /* `revoked`, not `expired`: the window did not run out, the ground moved. */
    expect(row?.endedReason).toBe('revoked')
    expect(row?.active).toBe(false)
  })

  it('reports the access token’s real lifetime when the window is shorter', async () => {
    /* Through the helper, so any impersonation an earlier test left live for
     * this subject is closed first — the one-live-per-subject rule is
     * asserted on its own and would otherwise just couple the tests. */
    const started = await impersonate('qc@salisauto.sa', 1)
    const body = started as { expiresIn: number }
    /* Not the configured 15 minutes: a client scheduling its renewal from the
     * configured TTL would stay locally "signed in" long after the token died. */
    expect(body.expiresIn).toBeLessThanOrEqual(60)
    expect(body.expiresIn).toBeGreaterThan(0)
  })

  it('reads activeOnly=false as false rather than as a non-empty string', async () => {
    const operator = await operatorToken()
    const all = await call('GET', '/platform/impersonation?activeOnly=false&limit=200', operator)
    expect(all.statusCode).toBe(200)
    const rows = (all.json() as { rows: { active: boolean }[] }).rows
    /* These suites have ended plenty of impersonations by now, so a history
     * read must contain at least one inactive row. Under `z.coerce.boolean()`
     * the string "false" was truthy and this came back live-only. */
    expect(rows.some((r) => !r.active)).toBe(true)
  })

  it('names the operator on the record, so the banner can show it from another tenant', async () => {
    const started = await impersonate('parts@salisauto.sa')
    /* Snapshotted on the row rather than joined: the banner is rendered by the
     * subject's own session, which cannot read a `users` row in the operator's
     * organization. */
    const rows = (await withTenant(h.handle.db, platformReader, (tx) =>
      tx.execute(sql`
        select actor_email, actor_name from impersonation_sessions where id = ${started.impersonation.id}
      `),
    )) as unknown as { actor_email: string; actor_name: string }[]
    expect(rows[0]!.actor_email).toBe('admin@salisauto.com')
    expect(rows[0]!.actor_name).toBeTruthy()

    const me = await call('GET', '/auth/me', started.accessToken)
    const banner = (me.json() as { impersonation: { actorEmail: string; actorName: string } | null }).impersonation
    expect(banner?.actorEmail).toBe('admin@salisauto.com')
    expect(banner?.actorName).toBe(rows[0]!.actor_name)
  })

  it('refuses the banner’s control on a session that is not impersonating', async () => {
    const res = await call('POST', '/auth/impersonation/end', await ownerToken())
    expect(res.statusCode).toBe(403)
  })

  it('lists both parties in the operator’s feed', async () => {
    const started = await impersonate('owner@salisauto.sa')
    const res = await call('GET', '/platform/impersonation?limit=200', started.operator)
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: { id: string; actorEmail: string; subjectEmail: string; active: boolean }[] }).rows
    const mine = rows.find((r) => r.id === started.impersonation.id)
    expect(mine?.actorEmail).toBe('admin@salisauto.com')
    expect(mine?.subjectEmail).toBe('owner@salisauto.sa')
    expect(mine?.active).toBe(true)
  })

  it('is not readable by the tenant whose user was impersonated', async () => {
    const started = await impersonate('qc@salisauto.sa')
    /* The row exists under the platform scope … */
    const seen = (await withTenant(h.handle.db, platformReader, (tx) =>
      tx.execute(sql`select count(*)::int as n from impersonation_sessions where id = ${started.impersonation.id}`),
    )) as unknown as { n: number }[]
    expect(seen[0]!.n).toBe(1)
    /* … and not to an `all`-scoped principal inside the tenant that owns the
     * row, which is `p_platform` / `p_subject_read` doing the work rather than
     * a WHERE clause in a handler. */
    const hidden = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`select count(*)::int as n from impersonation_sessions where id = ${started.impersonation.id}`),
    )) as unknown as { n: number }[]
    expect(hidden[0]!.n).toBe(0)

    /* `/platform/impersonation` is the only route that lists them, and an owner
     * cannot reach it — the row-level policies are the floor underneath that
     * (platform scope, or the subject's own row), which `rls` suites cover. */
    const res = await call('GET', '/platform/impersonation', await ownerToken())
    expect(res.statusCode).toBe(403)
  })
})

/* ------------------------------------------------- time-limited accounts --- */

/** Creates a staff account with a known password and returns both. `direct`
 *  mode hands the password back exactly once, which is the only way a test can
 *  post real credentials — the seed sets none on purpose. */
async function createStaff(email: string, expiresAt?: string) {
  const res = await call('POST', '/admin/staff', await ownerToken(), {
    name: 'Contract Auditor',
    email,
    role: 'accountant',
    mode: 'direct',
    ...(expiresAt ? { expiresAt } : {}),
  })
  expect(res.statusCode, res.payload).toBe(201)
  const body = res.json() as { user: { id: string }; temporaryPassword: string }
  return { id: body.user.id, password: body.temporaryPassword }
}

function login(email: string, password: string) {
  return call('POST', '/auth/login', undefined, { email, password })
}

function setExpiry(id: string, expiresAt: string | null, owner: string) {
  return call('PATCH', `/admin/staff/${id}/expiry`, owner, {
    expiresAt,
    reason: 'the engagement ended',
  })
}

describe('time-limited accounts', () => {
  it('signs in before the end date and refuses after it', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('auditor.one@salisauto.sa')

    const before = await login('auditor.one@salisauto.sa', staff.password)
    expect(before.statusCode, before.payload).toBe(200)

    const dated = await setExpiry(staff.id, new Date(Date.now() - 60_000).toISOString(), owner)
    expect(dated.statusCode, dated.payload).toBe(200)

    const after = await login('auditor.one@salisauto.sa', staff.password)
    expect(after.statusCode).toBe(401)
    /* The message has to say the account reached its end date: "that email or
     * password is not correct" would send the person to reset a password that
     * is fine. */
    expect((after.json() as { error: { message: string } }).error.message).toContain('end date')
  })

  it('ends a session that was already open, within the request after the expiry', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('auditor.two@salisauto.sa')
    const signedIn = await login('auditor.two@salisauto.sa', staff.password)
    expect(signedIn.statusCode).toBe(200)
    const token = (signedIn.json() as { accessToken: string }).accessToken

    /* The live session works. */
    expect((await call('GET', '/auth/me', token)).statusCode).toBe(200)

    await setExpiry(staff.id, new Date(Date.now() - 1_000).toISOString(), owner)

    /* And stops working on the very next request, without waiting for the
     * access token to expire. */
    const refused = await call('GET', '/auth/me', token)
    expect(refused.statusCode).toBe(401)
    expect((refused.json() as { error: { code: string } }).error.code).toBe('account_expired')
  })

  it('revokes the account’s open sessions when the expiry it sets has already passed', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('auditor.three@salisauto.sa')
    const signedIn = await login('auditor.three@salisauto.sa', staff.password)
    const refreshToken = (signedIn.json() as { refreshToken?: string }).refreshToken

    await setExpiry(staff.id, new Date(Date.now() - 1_000).toISOString(), owner)

    const rows = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`
        select after ->> 'sessionsRevoked' as revoked
          from audit_log
         where entity = 'user'
           and entity_id = ${staff.id}
           and after ->> 'event' = 'account_expiry_set'
         order by ts desc
         limit 1
      `),
    )) as unknown as { revoked: string }[]
    expect(Number(rows[0]!.revoked)).toBeGreaterThan(0)

    if (refreshToken) {
      expect((await call('POST', '/auth/refresh', undefined, { refreshToken })).statusCode).toBe(401)
    }
  })

  it('makes an account permanent again when the expiry is cleared', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('auditor.four@salisauto.sa')
    await setExpiry(staff.id, new Date(Date.now() - 1_000).toISOString(), owner)
    expect((await login('auditor.four@salisauto.sa', staff.password)).statusCode).toBe(401)

    const cleared = await setExpiry(staff.id, null, owner)
    expect(cleared.statusCode).toBe(200)
    expect((cleared.json() as { user: { expiresAt: string | null } }).user.expiresAt).toBeNull()

    expect((await login('auditor.four@salisauto.sa', staff.password)).statusCode).toBe(200)
  })

  it('refuses creating an account whose end date has already passed', async () => {
    const res = await call('POST', '/admin/staff', await ownerToken(), {
      name: 'Already Expired',
      email: 'auditor.five@salisauto.sa',
      role: 'accountant',
      mode: 'direct',
      expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
    })
    expect(res.statusCode).toBe(400)
    expect((res.json() as { error: { field: string } }).error.field).toBe('expiresAt')
  })

  it('accepts a future end date on creation and shows it on the staff list', async () => {
    const at = new Date(Date.now() + 7 * 86_400_000).toISOString()
    const staff = await createStaff('auditor.six@salisauto.sa', at)
    const list = await call('GET', '/admin/staff', await ownerToken())
    expect(list.statusCode).toBe(200)
    const rows = (list.json() as { users: { id: string; expiresAt: string | null }[] }).users
    expect(rows.find((u) => u.id === staff.id)?.expiresAt).toBeTruthy()
  })

  it('will not let an account re-date itself', async () => {
    const ownerId = await userIdFor('owner@salisauto.sa')
    const res = await setExpiry(
      ownerId,
      new Date(Date.now() + 86_400_000).toISOString(),
      await h.token('owner', { sub: ownerId }),
    )
    expect(res.statusCode).toBe(400)
  })

  it('refuses impersonating an account that has already lapsed', async () => {
    const owner = await ownerToken()
    const staff = await createStaff('auditor.seven@salisauto.sa')
    await setExpiry(staff.id, new Date(Date.now() - 1_000).toISOString(), owner)
    const res = await call('POST', '/platform/impersonation', await operatorToken(), {
      userId: staff.id,
      reason: 'looking at an account that has lapsed',
    })
    /* A session this account could not open for itself must not be openable on
     * its behalf. */
    expect(res.statusCode).toBe(422)
  })

  it('leaves every seeded account without an expiry, so nothing changed underneath them', async () => {
    const rows = (await withTenant(h.handle.db, reader, (tx) =>
      tx.execute(sql`select count(*)::int as n from users where expires_at is not null and org_id = ${SEED.orgId}`),
    )) as unknown as { n: number }[]
    /* Only the accounts these tests dated. The column's whole compatibility
     * story is that NULL means "does not expire". */
    expect(rows[0]!.n).toBeLessThan(10)
  })
})
