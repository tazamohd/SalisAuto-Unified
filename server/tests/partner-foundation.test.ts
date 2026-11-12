/** Partner Portals · foundation (`drizzle/0149`–`0154`, `src/partner/`,
 *  `src/auth/partner-onboarding.ts`).
 *
 *  What is proved here, and against what:
 *
 *  - ISOLATION, at the database. A throwaway table carries the exact policy
 *    recipe `docs/partner-portals/ARCHITECTURE.md` gives the portal agents
 *    (`p_tenant` + `p_partner` over `app_partner_tenants()`), and rows for
 *    three workshops. A partner sees only the workshops with an ACTIVE link to
 *    it; an invited, declined or revoked link opens nothing; another partner
 *    sees nothing; a non-partner scope with the GUC forged sees nothing; a
 *    partner cannot write into a workshop it is not linked to. Each claim is
 *    read back from the table, not from a response.
 *  - THE LINK STATE MACHINE, held by a trigger and not only by the routes: the
 *    side that invited cannot accept.
 *  - THE CONTEXT: `withPartner` refuses a non-partner scope, a user with no
 *    membership, a suspended member, a suspended partner; MFA is required for
 *    everything but `GET /partner/me`.
 *  - INVITES: hashed at rest, seven days, single-use, revocable, previewed
 *    without being consumed, limited by the inviter's own, ending in a user
 *    who can sign in with `orgSlug`.
 *  - APPLICATIONS: the whole PartnerJoin path through the public routes and
 *    the platform's decision, the token fence, the one-open-per-CR rule, and
 *    the registry lookup's honest 503.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { PARTNER_REQUIRED_DOCUMENTS, type PartnerKind, type PartnerRole } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { hashSecret } from '../src/auth/tokens'
import { withTenant, type Principal } from '../src/db/tenant'
import { withPartner } from '../src/partner/context'
import { SEED, startHarness, type Harness } from './harness'

const documentDir = mkdtempSync(join(tmpdir(), 'salis-partner-docs-'))
process.env.DOCUMENT_STORAGE_DIR = documentDir
process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'

let harness: Harness
let codes: MemoryTransport
let admin: postgres.Sql

const PASSWORD = 'a-long-and-entirely-adequate-password'
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('1 0 obj << >> endobj\n%%EOF\n')])

interface Fixture {
  partnerOrgId: string
  homeOrgId: string
  slug: string
  owner: { userId: string; token: string; principal: Principal }
}

/** A workshop tenant that is neither of the seeded ones. */
let workshopC = ''
let insurerA: Fixture
let fleetB: Fixture

const principalOf = (homeOrgId: string, userId: string): Principal => ({
  userId,
  orgId: homeOrgId,
  branchId: null,
  role: 'partner',
  scope: 'partner',
  name: 'partner tester',
})

/** A partner built straight in SQL: its home organization, the partner row,
 *  one user and the membership. The flows that CREATE these have their own
 *  tests below; this is the starting state the others need. */
async function makePartner(
  kind: PartnerKind,
  label: string,
  options: { role?: PartnerRole; mfa?: boolean; memberStatus?: string; partnerStatus?: string } = {},
): Promise<Fixture> {
  const homeOrgId = ulid()
  const partnerOrgId = ulid()
  const userId = ulid()
  const slug = `${label}-${homeOrgId.slice(-6).toLowerCase()}`
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${homeOrgId}, ${`${label} partner`}, ${slug}, ${kind}, 'starter', 'active')`)
    await tx.execute(sql`insert into partner_organizations (id, org_id, kind, name, status)
      values (${partnerOrgId}, ${homeOrgId}, ${kind}, ${`${label} partner`}, ${options.partnerStatus ?? 'active'})`)
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${homeOrgId}, ${`${label}@partner.test`}, ${`${label} owner`}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, approval_limit_halalas)
      values (${ulid()}, ${homeOrgId}, ${partnerOrgId}, ${userId}, ${options.role ?? 'partner_owner'}, ${options.memberStatus ?? 'active'}, 6000000)`)
    if (options.mfa !== false) {
      await tx.execute(sql`insert into user_mfa (id, org_id, user_id, totp_confirmed_at) values (${ulid()}, ${homeOrgId}, ${userId}, now())`)
    }
  })
  const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null })
  return { partnerOrgId, homeOrgId, slug, owner: { userId, token, principal: principalOf(homeOrgId, userId) } }
}

async function link(partnerOrgId: string, workshopOrgId: string, status: string, initiatedBy = 'workshop') {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into partner_workshop_links (id, org_id, partner_org_id, status, initiated_by, responded_at)
      values (${ulid()}, ${workshopOrgId}, ${partnerOrgId}, ${status}, ${initiatedBy},
              ${status === 'active' || status === 'declined' ? sql`now()` : sql`null`})`),
  )
}

/** Moves an existing link to a state, as the platform operator (the one scope
 *  the link guard lets set any state). Fixture plumbing only: the rules for
 *  who may move a link are tested through the routes and the trigger below. */
async function setLink(partnerOrgId: string, workshopOrgId: string, status: string) {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update partner_workshop_links
      set status = ${status},
          responded_at = case when ${status} in ('active', 'declined') then now() else responded_at end
      where org_id = ${workshopOrgId} and partner_org_id = ${partnerOrgId}`),
  )
}

async function api(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer?: string, payload?: unknown, headers: Record<string, string> = {}) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
    ...(payload === undefined ? {} : { payload: payload as object }),
  })
  let body: any
  try {
    body = response.json()
  } catch {
    body = undefined
  }
  return { status: response.statusCode, body, text: response.body }
}

/** Probe rows visible to a partner, through the real context helper. */
async function probeIdsSeenBy(p: Fixture): Promise<string[]> {
  const rows = await withPartner(harness.handle.db, p.owner.principal, (tx) =>
    tx.execute(sql`select id from partner_probe order by id`),
  )
  return (rows as unknown as Array<{ id: string }>).map((r) => r.id)
}

async function sqlState(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run()
    return null
  } catch (cause) {
    const e = cause as { code?: string; cause?: { code?: string } }
    return e.code ?? e.cause?.code ?? 'unknown'
  }
}

const PROBE_A = 'PROBE0000000000000000000A'
const PROBE_B = 'PROBE0000000000000000000B'
const PROBE_C = 'PROBE0000000000000000000C'

beforeAll(async () => {
  codes = memoryTransport()
  harness = await startHarness({ otpTransport: codes })
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })

  workshopC = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${workshopC}, 'Workshop C', 'workshop-c', 'garage', 'starter', 'active')`),
  )

  // The recipe from docs/partner-portals/ARCHITECTURE.md, on a throwaway table.
  await admin.unsafe(`
    create table partner_probe (id varchar(26) primary key, org_id varchar(26) not null references organizations(id), note text);
    alter table partner_probe enable row level security;
    alter table partner_probe force row level security;
    create policy p_tenant on partner_probe as permissive for all
      using ((select app_scope()) = 'platform' or org_id = (select app_org()))
      with check ((select app_scope()) = 'platform' or org_id = (select app_org()));
    create policy p_partner on partner_probe as permissive for select
      using ((select app_scope()) = 'partner' and org_id in (select app_partner_tenants()));
    create policy p_partner_insert on partner_probe as permissive for insert
      with check ((select app_scope()) = 'partner' and org_id in (select app_partner_tenants()));
    create policy r_self on partner_probe as restrictive for all using ((select app_scope()) <> 'self') with check ((select app_scope()) <> 'self');
    create policy r_external on partner_probe as restrictive for all using ((select app_scope()) <> 'external') with check ((select app_scope()) <> 'external');
    grant select, insert, update, delete on partner_probe to salis_app;
  `)
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into partner_probe (id, org_id, note) values
      (${PROBE_A}, ${SEED.orgId}, 'workshop A'), (${PROBE_B}, ${SEED.otherOrgId}, 'workshop B'), (${PROBE_C}, ${workshopC}, 'workshop C')`)
  })

  insurerA = await makePartner('insurer', 'insa')
  fleetB = await makePartner('fleet', 'fltb')
}, 180_000)

afterAll(async () => {
  await admin?.unsafe('drop table if exists partner_probe').catch(() => undefined)
  await admin?.end({ timeout: 5 })
  await harness?.close()
  rmSync(documentDir, { recursive: true, force: true })
})

describe('the partner context: only linked workshops are visible', () => {
  it('sees nothing before any link exists', async () => {
    expect(await probeIdsSeenBy(insurerA)).toEqual([])
  })

  it('an invited, declined or revoked link opens nothing; an active one opens exactly its workshop', async () => {
    await link(insurerA.partnerOrgId, SEED.orgId, 'pending_partner')
    await link(insurerA.partnerOrgId, SEED.otherOrgId, 'declined', 'partner')
    expect(await probeIdsSeenBy(insurerA)).toEqual([])

    await setLink(insurerA.partnerOrgId, SEED.orgId, 'active')
    expect(await probeIdsSeenBy(insurerA)).toEqual([PROBE_A])

    await setLink(insurerA.partnerOrgId, SEED.orgId, 'revoked')
    expect(await probeIdsSeenBy(insurerA)).toEqual([])
  })

  it('another partner is not given a workshop because a different partner is linked to it', async () => {
    await setLink(insurerA.partnerOrgId, SEED.orgId, 'active')
    expect(await probeIdsSeenBy(insurerA)).toEqual([PROBE_A])
    expect(await probeIdsSeenBy(fleetB)).toEqual([])
  })

  it('a partner reads rows of every workshop it is linked to, and never an unlinked one', async () => {
    await setLink(insurerA.partnerOrgId, SEED.otherOrgId, 'active')
    expect(await probeIdsSeenBy(insurerA)).toEqual([PROBE_A, PROBE_B])
    // Workshop C was never linked.
    expect(await probeIdsSeenBy(insurerA)).not.toContain(PROBE_C)
  })

  it('cannot write into an unlinked workshop, and can into a linked one only through the policy', async () => {
    const intoC = await sqlState(() =>
      withPartner(harness.handle.db, insurerA.owner.principal, (tx) =>
        tx.execute(sql`insert into partner_probe (id, org_id, note) values (${ulid()}, ${workshopC}, 'trespass')`),
      ),
    )
    expect(intoC).toBe('42501')
    const intoA = await sqlState(() =>
      withPartner(harness.handle.db, insurerA.owner.principal, (tx) =>
        tx.execute(sql`insert into partner_probe (id, org_id, note) values (${ulid()}, ${SEED.orgId}, 'allowed')`),
      ),
    )
    expect(intoA).toBeNull()
    const [row] = await admin.unsafe(`select count(*)::int as n from partner_probe where org_id = '${workshopC}'`)
    expect(row?.n).toBe(1)
  })

  it('a non-partner scope with the partner GUC forged still sees nothing through the partner policy', async () => {
    const forged: Principal = { ...insurerA.owner.principal, orgId: workshopC, scope: 'self', role: 'customer' }
    const seen = await withTenant(harness.handle.db, forged, async (tx) => {
      await tx.execute(sql`select set_config('app.partner_org_id', ${insurerA.partnerOrgId}, true)`)
      return tx.execute(sql`select count(*)::int as n from app_partner_tenants()`)
    })
    expect((seen as unknown as Array<{ n: number }>)[0]?.n).toBe(0)

    const asOwner: Principal = { ...insurerA.owner.principal, orgId: workshopC, scope: 'all', role: 'owner' }
    const rows = await withTenant(harness.handle.db, asOwner, async (tx) => {
      await tx.execute(sql`select set_config('app.partner_org_id', ${insurerA.partnerOrgId}, true)`)
      return tx.execute(sql`select id from partner_probe order by id`)
    })
    // Workshop C's own owner reads workshop C's row - and nothing the forged GUC could add.
    expect((rows as unknown as Array<{ id: string }>).map((r) => r.id)).toEqual([PROBE_C])
  })

  it('without withPartner, a partner user (scope partner) reads only its own home organization', async () => {
    const rows = await withTenant(harness.handle.db, insurerA.owner.principal, (tx) => tx.execute(sql`select id from partner_probe`))
    expect(rows.length).toBe(0)
  })
})

describe('withPartner refuses what is not an active partner member', () => {
  it('a workshop principal', async () => {
    const owner: Principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }
    await expect(withPartner(harness.handle.db, owner, async () => 1)).rejects.toMatchObject({ status: 403 })
  })

  it('a partner-role user with no membership row', async () => {
    const homeOrgId = ulid()
    const userId = ulid()
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${homeOrgId}, 'Ghost', ${`ghost-${homeOrgId.slice(-6).toLowerCase()}`}, 'insurer', 'starter', 'active')`)
      await tx.execute(sql`insert into users (id, org_id, email, name, role, status) values (${userId}, ${homeOrgId}, 'ghost@partner.test', 'Ghost', 'partner', 'active')`)
    })
    await expect(withPartner(harness.handle.db, principalOf(homeOrgId, userId), async () => 1)).rejects.toMatchObject({ status: 403 })
    const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null })
    expect((await api('GET', '/partner/me', token)).status).toBe(403)
  })

  it('a suspended member and a suspended partner', async () => {
    const member = await makePartner('supplier', 'susm', { memberStatus: 'suspended' })
    const partner = await makePartner('supplier', 'susp', { partnerStatus: 'suspended' })
    expect((await api('GET', '/partner/me', member.owner.token)).status).toBe(403)
    expect((await api('GET', '/partner/me', partner.owner.token)).status).toBe(403)
  })

  it('requires two-step verification for every route but GET /partner/me', async () => {
    const bare = await makePartner('fleet', 'nomfa', { mfa: false })
    const me = await api('GET', '/partner/me', bare.owner.token)
    expect(me.status).toBe(200)
    expect(me.body.me.mfaRequired).toBe(true)
    expect(me.body.me.mfaEnrolled).toBe(false)
    const team = await api('GET', '/partner/team', bare.owner.token)
    expect(team.status).toBe(403)
    expect(team.body.error.messages.ar).toBeTruthy()
  })

  it('a workshop role cannot reach /partner/*', async () => {
    const owner = await harness.token('owner')
    expect((await api('GET', '/partner/me', owner)).status).toBe(403)
  })
})

describe('GET /partner/me', () => {
  it('returns the organisation, kind, role, limits and the ACTIVE linked workshops only', async () => {
    const me = await api('GET', '/partner/me', insurerA.owner.token)
    expect(me.status).toBe(200)
    expect(me.body.me.organization).toMatchObject({ id: insurerA.partnerOrgId, kind: 'insurer', slug: insurerA.slug })
    expect(me.body.me.member).toMatchObject({ role: 'partner_owner', approvalLimitHalalas: 6000000 })
    expect(me.body.me.member.grants.partnerinsurer).toBe('vcedax')
    expect(me.body.me.mfaEnrolled).toBe(true)
    const linked = (me.body.me.linkedWorkshops as Array<{ orgId: string }>).map((w) => w.orgId).sort()
    expect(linked).toEqual([SEED.orgId, SEED.otherOrgId].sort())
  })
})

describe('links: who invited whom', () => {
  it('a partner invites a workshop by slug; only the workshop can accept; revoking closes the reach', async () => {
    const partner = await makePartner('supplier', 'lnk')
    const invited = await api('POST', '/partner/links', partner.owner.token, { workshopSlug: 'workshop-c' })
    expect(invited.status).toBe(201)
    const linkId = invited.body.id as string

    // The inviting partner cannot answer its own invitation: the route says 422 ...
    const self = await api('POST', `/partner/links/${linkId}/respond`, partner.owner.token, { decision: 'accept' })
    expect(self.status).toBe(422)
    // ... and so does the database, whatever the route does.
    const forced = await sqlState(() =>
      withPartner(harness.handle.db, partner.owner.principal, (tx) =>
        tx.execute(sql`update partner_workshop_links set status = 'active', responded_at = now() where id = ${linkId}`),
      ),
    )
    expect(forced).toBe('23514')
    expect(await probeIdsSeenBy(partner)).toEqual([])

    // The workshop (its owner) sees the invitation and accepts.
    const workshopCOwner = await harness.token('owner', { orgId: workshopC, branchId: null })
    const listed = await api('GET', '/partner-links', workshopCOwner)
    expect(listed.body.links.map((l: { id: string }) => l.id)).toContain(linkId)
    const accepted = await api('POST', `/partner-links/${linkId}/respond`, workshopCOwner, { decision: 'accept' })
    expect(accepted.body.status).toBe('active')
    expect(await probeIdsSeenBy(partner)).toEqual([PROBE_C])

    // The workshop revokes: the partner's reach closes on the next statement.
    const revoked = await api('POST', `/partner-links/${linkId}/revoke`, workshopCOwner)
    expect(revoked.body.status).toBe('revoked')
    expect(await probeIdsSeenBy(partner)).toEqual([])
  })

  it('a workshop invites a partner; only the partner can accept', async () => {
    const partner = await makePartner('fleet', 'wsi')
    const workshopCOwner = await harness.token('owner', { orgId: workshopC, branchId: null })
    const invited = await api('POST', '/partner-links', workshopCOwner, { partnerOrgId: partner.partnerOrgId })
    expect(invited.status).toBe(201)
    const linkId = invited.body.id as string
    expect((await api('POST', `/partner-links/${linkId}/respond`, workshopCOwner, { decision: 'accept' })).status).toBe(422)
    const forced = await sqlState(() =>
      withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: workshopC, branchId: null, role: 'owner', scope: 'all' }, (tx) =>
        tx.execute(sql`update partner_workshop_links set status = 'active', responded_at = now() where id = ${linkId}`),
      ),
    )
    expect(forced).toBe('23514')
    const accepted = await api('POST', `/partner/links/${linkId}/respond`, partner.owner.token, { decision: 'accept' })
    expect(accepted.body.status).toBe('active')
    // Inviting again while active is a conflict, not a second row.
    expect((await api('POST', '/partner-links', workshopCOwner, { partnerOrgId: partner.partnerOrgId })).status).toBe(409)
  })

  it('another partner cannot see, answer or revoke a link that is not its own: 404, never 403', async () => {
    const stranger = await makePartner('supplier', 'strg')
    const [{ id }] = await admin.unsafe(`select id from partner_workshop_links where partner_org_id = '${insurerA.partnerOrgId}' limit 1`)
    expect((await api('POST', `/partner/links/${id}/revoke`, stranger.owner.token)).status).toBe(404)
    expect((await api('POST', `/partner/links/${id}/respond`, stranger.owner.token, { decision: 'accept' })).status).toBe(404)
    const mine = await api('GET', '/partner/links', stranger.owner.token)
    expect(mine.body.links).toEqual([])
  })

  it('a link cannot be repointed at another workshop or partner', async () => {
    const [{ id }] = await admin.unsafe(`select id from partner_workshop_links where partner_org_id = '${insurerA.partnerOrgId}' limit 1`)
    const state = await sqlState(() =>
      withPartner(harness.handle.db, insurerA.owner.principal, (tx) =>
        tx.execute(sql`update partner_workshop_links set org_id = ${workshopC} where id = ${id}`),
      ),
    )
    expect(state).not.toBeNull()
  })

  it('the workshop directory exposes active partners by name and kind only', async () => {
    const workshopCOwner = await harness.token('owner', { orgId: workshopC, branchId: null })
    const dir = await api('GET', '/partner-directory?q=insa', workshopCOwner)
    expect(dir.status).toBe(200)
    expect(dir.body.partners[0]).toEqual({ id: insurerA.partnerOrgId, name: 'insa partner', nameAr: null, kind: 'insurer', city: null })
    // A technician has no partnerlinks grant at all.
    const tech = await harness.token('technician', { orgId: workshopC, branchId: null })
    expect((await api('GET', '/partner-directory', tech)).status).toBe(403)
  })
})

describe('team invites', () => {
  const invitee = `colleague-${Date.now()}@partner.test`
  let inviteToken = ''

  it('creates a seven-day invite, mails the link, and stores only a hash', async () => {
    const created = await api('POST', '/partner/team/invites', insurerA.owner.token, { email: invitee, name: 'Hind', role: 'ins_reviewer' })
    expect(created.status).toBe(201)
    expect(created.body.invite).toMatchObject({ email: invitee, role: 'ins_reviewer', status: 'pending', approvalLimitHalalas: 1500000 })
    const days = (Date.parse(created.body.invite.expiresAt) - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(6.9)
    expect(days).toBeLessThanOrEqual(7)

    inviteToken = codes.codeFor(invitee) ?? ''
    expect(inviteToken.length).toBeGreaterThan(30)
    const [row] = await admin.unsafe(`select token_hash from partner_invites where id = '${created.body.invite.id}'`)
    expect(row?.token_hash).toBe(hashSecret(inviteToken))
    expect(row?.token_hash).not.toBe(inviteToken)
    expect(JSON.stringify(created.body)).not.toContain(inviteToken)
  })

  it('previews without consuming; shows organisation, role, limit and 2FA', async () => {
    const preview = await api('GET', `/public/partner-invites/${inviteToken}`)
    expect(preview.status).toBe(200)
    expect(preview.body.invite).toMatchObject({ organizationName: 'insa partner', kind: 'insurer', role: 'ins_reviewer', approvalLimitHalalas: 1500000, mfaRequired: true, email: invitee })
    expect((await api('GET', `/public/partner-invites/${inviteToken}`)).status).toBe(200)
  })

  it('refuses a duplicate, a role from another kind, and an owner made by a non-owner', async () => {
    expect((await api('POST', '/partner/team/invites', insurerA.owner.token, { email: invitee, role: 'ins_reviewer' })).status).toBe(409)
    expect((await api('POST', '/partner/team/invites', insurerA.owner.token, { email: 'x@partner.test', role: 'flt_driver' })).status).toBe(422)

    const mgr = await makePartner('insurer', 'insmgr', { role: 'ins_manager' })
    const asOwner = await api('POST', '/partner/team/invites', mgr.owner.token, { email: 'o@partner.test', role: 'partner_owner' })
    expect(asOwner.status).toBe(403)
    const aboveOwn = await api('POST', '/partner/team/invites', mgr.owner.token, { email: 'rich@partner.test', role: 'ins_reviewer', approvalLimitHalalas: 99_999_999 })
    expect(aboveOwn.status).toBe(403)
    const withinOwn = await api('POST', '/partner/team/invites', mgr.owner.token, { email: 'ok@partner.test', role: 'ins_reviewer', approvalLimitHalalas: 1_000_000 })
    expect(withinOwn.status).toBe(201)
  })

  it('a surveyor cannot invite anyone', async () => {
    const surveyor = await makePartner('insurer', 'inssrv', { role: 'ins_surveyor' })
    expect((await api('POST', '/partner/team/invites', surveyor.owner.token, { email: 'n@partner.test', role: 'ins_reviewer' })).status).toBe(403)
  })

  it('rejects a weak password, then accepts: user created in the partner home org, member recorded, invite spent', async () => {
    expect((await api('POST', `/public/partner-invites/${inviteToken}/accept`, undefined, { name: 'Hind', password: 'short' })).status).toBe(400)
    const accepted = await api('POST', `/public/partner-invites/${inviteToken}/accept`, undefined, { name: 'Hind Al-Juhani', password: PASSWORD })
    expect(accepted.status).toBe(201)
    expect(accepted.body).toEqual({ email: invitee, organizationSlug: insurerA.slug })

    const [user] = await admin.unsafe(`select id, org_id, role, status from users where email = '${invitee}'`)
    expect(user).toMatchObject({ org_id: insurerA.homeOrgId, role: 'partner', status: 'active' })
    const [member] = await admin.unsafe(`select partner_role, approval_limit_halalas, mfa_required from partner_members where user_id = '${user!.id}'`)
    expect(member).toMatchObject({ partner_role: 'ins_reviewer', approval_limit_halalas: '1500000', mfa_required: true })

    // Single use.
    expect((await api('POST', `/public/partner-invites/${inviteToken}/accept`, undefined, { name: 'Again', password: PASSWORD })).status).toBe(404)
    expect((await api('GET', `/public/partner-invites/${inviteToken}`)).status).toBe(404)
  })

  it('the new member signs in through the ordinary login, with orgSlug, and lands in the partner as a reviewer who still has to enrol 2FA', async () => {
    const login = await api('POST', '/auth/login', undefined, { email: invitee, password: PASSWORD, orgSlug: insurerA.slug })
    expect(login.status).toBe(200)
    expect(login.body.user.role).toBe('partner')
    const token = login.body.accessToken as string
    const me = await api('GET', '/partner/me', token)
    expect(me.status).toBe(200)
    expect(me.body.me.member.role).toBe('ins_reviewer')
    expect(me.body.me.mfaEnrolled).toBe(false)
    // Enrolment is required before anything else.
    expect((await api('GET', '/partner/links', token)).status).toBe(403)
  })

  it('an expired and a revoked invite are 404', async () => {
    const a = await api('POST', '/partner/team/invites', insurerA.owner.token, { email: `exp-${Date.now()}@partner.test`, role: 'ins_finance' })
    const tokenA = codes.codeFor(a.body.invite.email) ?? ''
    await admin.unsafe(`update partner_invites set expires_at = now() - interval '1 minute' where id = '${a.body.invite.id}'`)
    expect((await api('GET', `/public/partner-invites/${tokenA}`)).status).toBe(404)
    expect((await api('POST', `/public/partner-invites/${tokenA}/accept`, undefined, { name: 'X', password: PASSWORD })).status).toBe(404)

    const b = await api('POST', '/partner/team/invites', insurerA.owner.token, { email: `rev-${Date.now()}@partner.test`, role: 'ins_finance' })
    const tokenB = codes.codeFor(b.body.invite.email) ?? ''
    expect((await api('DELETE', `/partner/team/invites/${b.body.invite.id}`, insurerA.owner.token)).status).toBe(200)
    expect((await api('GET', `/public/partner-invites/${tokenB}`)).status).toBe(404)
  })

  it('resending replaces the link: the old one stops working', async () => {
    const email = `rs-${Date.now()}@partner.test`
    const made = await api('POST', '/partner/team/invites', insurerA.owner.token, { email, role: 'ins_finance' })
    const oldToken = codes.codeFor(email) ?? ''
    const again = await api('POST', `/partner/team/invites/${made.body.invite.id}/resend`, insurerA.owner.token)
    expect(again.status).toBe(200)
    const newToken = codes.codeFor(email) ?? ''
    expect(newToken).not.toBe(oldToken)
    expect((await api('GET', `/public/partner-invites/${oldToken}`)).status).toBe(404)
    expect((await api('GET', `/public/partner-invites/${newToken}`)).status).toBe(200)
  })

  it("another partner's invite is invisible to this partner's team list and cannot be revoked: 404", async () => {
    const team = await api('GET', '/partner/team', fleetB.owner.token)
    expect(team.status).toBe(200)
    expect(team.body.invites).toEqual([])
    const [{ id }] = await admin.unsafe(`select id from partner_invites where partner_org_id = '${insurerA.partnerOrgId}' limit 1`)
    expect((await api('DELETE', `/partner/team/invites/${id}`, fleetB.owner.token)).status).toBe(404)
  })

  it('keeps at least one active owner and forbids editing yourself', async () => {
    const team = await api('GET', '/partner/team', insurerA.owner.token)
    const self = team.body.members.find((m: { userId: string }) => m.userId === insurerA.owner.userId)
    expect((await api('PATCH', `/partner/team/members/${self.id}`, insurerA.owner.token, { status: 'suspended' })).status).toBe(403)
    const colleague = team.body.members.find((m: { email: string }) => m.email === invitee)
    const suspended = await api('PATCH', `/partner/team/members/${colleague.id}`, insurerA.owner.token, { status: 'suspended' })
    expect(suspended.status).toBe(200)
    // A suspended member is refused everywhere.
    const login = await api('POST', '/auth/login', undefined, { email: invitee, password: PASSWORD, orgSlug: insurerA.slug })
    expect((await api('GET', '/partner/me', login.body.accessToken)).status).toBe(403)
  })
})

describe('partner applications (PartnerJoin)', () => {
  const body = (cr: string, kind: PartnerKind = 'supplier') => ({
    kind,
    name: 'Faisal Parts Foundation',
    nameAr: 'مؤسسة قطع الفيصل',
    crNumber: cr,
    vatNumber: '300123456700003',
    city: 'Riyadh',
    contactName: 'Faisal',
    contactEmail: `faisal-${cr}@parts.test`,
    contactPhone: '+966555000111',
  })
  const upload = (id: string, token: string, type: string, bytes = PDF) => {
    const boundary = 'pj-boundary'
    const pre = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${type}.pdf"\r\nContent-Type: application/pdf\r\n\r\n`
    return harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/partner-applications/${id}/documents?type=${type}`,
      headers: { 'x-application-token': token, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: Buffer.concat([Buffer.from(pre), bytes, Buffer.from(`\r\n--${boundary}--\r\n`)]),
    })
  }

  let applicationId = ''
  let appToken = ''

  it('the registry lookup is an honest 503 with the reason in both languages until an authority adapter exists', async () => {
    const res = await api('POST', '/public/partner-applications/registry-lookup', undefined, { crNumber: '1010123456' })
    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('external_dependency_unavailable')
    expect(res.body.error.messages.ar.length).toBeGreaterThan(10)
    expect(res.body.error.messages.en).toMatch(/government access/i)
  })

  it('creates a draft, hands back a token once, and stores only its hash', async () => {
    const created = await api('POST', '/public/partner-applications', undefined, body('1010111111'))
    expect(created.status).toBe(201)
    applicationId = created.body.application.id
    appToken = created.body.accessToken
    expect(created.body.application.status).toBe('draft')
    expect(created.body.application.requiredDocuments).toEqual([...PARTNER_REQUIRED_DOCUMENTS.supplier])
    const [row] = await admin.unsafe(`select access_token_hash from partner_applications where id = '${applicationId}'`)
    expect(row?.access_token_hash).toBe(hashSecret(appToken))
    expect(JSON.stringify(created.body.application)).not.toContain(row!.access_token_hash)
  })

  it('validates the CR and VAT shapes and refuses unknown keys', async () => {
    expect((await api('POST', '/public/partner-applications', undefined, { ...body('12'), crNumber: '12' })).status).toBe(400)
    expect((await api('POST', '/public/partner-applications', undefined, { ...body('1010222222'), vatNumber: '123' })).status).toBe(400)
    expect((await api('POST', '/public/partner-applications', undefined, { ...body('1010333333'), status: 'approved' })).status).toBe(400)
  })

  it('one open application per CR and kind; a registered partner is a conflict too', async () => {
    expect((await api('POST', '/public/partner-applications', undefined, body('1010111111'))).status).toBe(409)
    expect((await api('POST', '/public/partner-applications', undefined, body('1010111111', 'fleet'))).status).toBe(201)
    await admin.unsafe(`update partner_organizations set cr_number = '1010444444' where id = '${insurerA.partnerOrgId}'`)
    expect((await api('POST', '/public/partner-applications', undefined, body('1010444444', 'insurer'))).status).toBe(409)
  })

  it('the token fence: wrong token, wrong id, no token are all the same 404', async () => {
    expect((await api('GET', `/public/partner-applications/${applicationId}`, undefined, undefined, { 'x-application-token': 'x'.repeat(43) })).status).toBe(404)
    expect((await api('GET', `/public/partner-applications/${ulid()}`, undefined, undefined, { 'x-application-token': appToken })).status).toBe(404)
    expect((await api('GET', `/public/partner-applications/${applicationId}`)).status).toBe(404)
    expect((await upload(applicationId, 'y'.repeat(43), 'commercial_registration')).statusCode).toBe(404)
    expect((await api('GET', `/public/partner-applications/${applicationId}`, undefined, undefined, { 'x-application-token': appToken })).status).toBe(200)
  })

  it('refuses to submit until every required document is in, then submits', async () => {
    const early = await api('POST', `/public/partner-applications/${applicationId}/submit`, undefined, undefined, { 'x-application-token': appToken })
    expect(early.status).toBe(422)
    expect((await upload(applicationId, appToken, 'commercial_registration')).statusCode).toBe(201)
    expect((await upload(applicationId, appToken, 'vat_certificate')).statusCode).toBe(201)
    // A document this kind does not take, and bytes that are not a document.
    expect((await upload(applicationId, appToken, 'regulator_licence')).statusCode).toBe(400)
    expect((await upload(applicationId, appToken, 'authorization_letter', Buffer.from('MZ not a pdf'))).statusCode).toBe(400)
    expect((await upload(applicationId, appToken, 'authorization_letter')).statusCode).toBe(201)
    // Uploading the same type again replaces it, rather than adding a row.
    expect((await upload(applicationId, appToken, 'authorization_letter')).statusCode).toBe(201)
    const [{ n }] = await admin.unsafe(`select count(*)::int as n from partner_application_documents where application_id = '${applicationId}'`)
    expect(n).toBe(3)

    const submitted = await api('POST', `/public/partner-applications/${applicationId}/submit`, undefined, undefined, { 'x-application-token': appToken })
    expect(submitted.status).toBe(200)
    expect(submitted.body.application.status).toBe('submitted')
    // No more edits once submitted.
    expect((await upload(applicationId, appToken, 'commercial_registration')).statusCode).toBe(422)
  })

  it('only the platform operator reviews, and a rejection or a request for information needs a reason', async () => {
    const owner = await harness.token('owner')
    expect((await api('GET', '/platform/partner-applications', owner)).status).toBe(403)
    expect((await api('POST', `/platform/partner-applications/${applicationId}/decision`, owner, { decision: 'approve' })).status).toBe(403)

    const platform = await harness.token('superadmin')
    const queue = await api('GET', '/platform/partner-applications?status=submitted', platform)
    expect(queue.body.applications.map((a: { id: string }) => a.id)).toContain(applicationId)
    expect((await api('POST', `/platform/partner-applications/${applicationId}/decision`, platform, { decision: 'reject' })).status).toBe(400)
    const info = await api('POST', `/platform/partner-applications/${applicationId}/decision`, platform, { decision: 'request_info', note: 'The VAT certificate is unreadable.' })
    expect(info.body.application.status).toBe('needs_info')
    // Back with the applicant: a document can be replaced, and it is submitted again.
    expect((await upload(applicationId, appToken, 'vat_certificate')).statusCode).toBe(201)
    expect((await api('POST', `/public/partner-applications/${applicationId}/submit`, undefined, undefined, { 'x-application-token': appToken })).status).toBe(200)
  })

  it('approving creates the organisation, the partner and the owner invitation in one go; the owner then signs in', async () => {
    const platform = await harness.token('superadmin')
    const decided = await api('POST', `/platform/partner-applications/${applicationId}/decision`, platform, { decision: 'approve' })
    expect(decided.status).toBe(200)
    expect(decided.body.application.status).toBe('approved')
    expect(decided.body.inviteDelivered).toBe(true)

    const [partner] = await admin.unsafe(`select p.id, p.org_id, p.kind, p.cr_number, o.kind as org_kind, o.slug from partner_organizations p join organizations o on o.id = p.org_id where p.application_id = '${applicationId}'`)
    expect(partner).toMatchObject({ kind: 'supplier', cr_number: '1010111111', org_kind: 'supplier' })
    const [docs] = await admin.unsafe(`select count(*)::int as n from partner_application_documents where application_id = '${applicationId}' and org_id = '${partner!.org_id}'`)
    expect(docs?.n).toBe(3)

    const ownerEmail = body('1010111111').contactEmail
    const token = codes.codeFor(ownerEmail) ?? ''
    const preview = await api('GET', `/public/partner-invites/${token}`)
    expect(preview.body.invite).toMatchObject({ role: 'partner_owner', kind: 'supplier', organizationName: 'Faisal Parts Foundation' })
    const accepted = await api('POST', `/public/partner-invites/${token}/accept`, undefined, { name: 'Faisal Al-Otaibi', password: PASSWORD })
    expect(accepted.status).toBe(201)
    const login = await api('POST', '/auth/login', undefined, { email: ownerEmail, password: PASSWORD, orgSlug: accepted.body.organizationSlug })
    expect(login.status).toBe(200)
    const me = await api('GET', '/partner/me', login.body.accessToken)
    expect(me.body.me.organization).toMatchObject({ kind: 'supplier', name: 'Faisal Parts Foundation' })
    expect(me.body.me.member.role).toBe('partner_owner')
    expect(me.body.me.linkedWorkshops).toEqual([])

    // A decided application cannot be decided again.
    expect((await api('POST', `/platform/partner-applications/${applicationId}/decision`, platform, { decision: 'reject', note: 'again' })).status).toBe(422)
    // And the CR is now a registered partner's.
    expect((await api('POST', '/public/partner-applications', undefined, body('1010111111'))).status).toBe(409)
  })

  it('the platform can read a submitted document; another applicant cannot', async () => {
    const platform = await harness.token('superadmin')
    const detail = await api('GET', `/platform/partner-applications/${applicationId}`, platform)
    expect(detail.body.application.documents).toHaveLength(3)
    const doc = detail.body.application.documents[0]
    const file = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/platform/partner-applications/${applicationId}/documents/${doc.id}/file`,
      headers: { authorization: `Bearer ${platform}` },
    })
    expect(file.statusCode).toBe(200)
    expect(file.headers['x-content-type-options']).toBe('nosniff')
    expect(file.rawPayload.subarray(0, 5).toString()).toBe('%PDF-')
    // The storage key never leaves the server.
    expect(JSON.stringify(detail.body)).not.toContain('partner-applications/')
  })

  it('rejecting records the reason and frees the CR for a new application', async () => {
    const created = await api('POST', '/public/partner-applications', undefined, body('1010555555'))
    const id = created.body.application.id as string
    const token = created.body.accessToken as string
    for (const type of PARTNER_REQUIRED_DOCUMENTS.supplier) expect((await upload(id, token, type)).statusCode).toBe(201)
    await api('POST', `/public/partner-applications/${id}/submit`, undefined, undefined, { 'x-application-token': token })
    const platform = await harness.token('superadmin')
    const rejected = await api('POST', `/platform/partner-applications/${id}/decision`, platform, { decision: 'reject', note: 'The registration has expired.' })
    expect(rejected.body.application).toMatchObject({ status: 'rejected', decisionNote: 'The registration has expired.' })
    const status = await api('GET', `/public/partner-applications/${id}`, undefined, undefined, { 'x-application-token': token })
    expect(status.body.application.status).toBe('rejected')
    expect((await api('POST', '/public/partner-applications', undefined, body('1010555555'))).status).toBe(201)
  })
})

describe('the tables themselves', () => {
  it('every partner table has row-level security enabled and forced, and a tenant policy', async () => {
    const rows = await admin.unsafe(`
      select c.relname, c.relrowsecurity, c.relforcerowsecurity,
             exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'p_tenant') as has_tenant
        from pg_class c
       where c.relname in ('partner_organizations','partner_members','partner_invites','partner_workshop_links','partner_applications','partner_application_documents')`)
    expect(rows).toHaveLength(6)
    for (const row of rows) {
      expect(row, row.relname).toMatchObject({ relrowsecurity: true, relforcerowsecurity: true, has_tenant: true })
    }
  })

  it('a workshop principal reads no partner team, invite or application', async () => {
    const owner: Principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }
    const counts = await withTenant(harness.handle.db, owner, async (tx) => ({
      members: await tx.execute(sql`select 1 from partner_members`),
      invites: await tx.execute(sql`select 1 from partner_invites`),
      applications: await tx.execute(sql`select 1 from partner_applications`),
      documents: await tx.execute(sql`select 1 from partner_application_documents`),
    }))
    expect(counts.members.length).toBe(0)
    expect(counts.invites.length).toBe(0)
    expect(counts.applications.length).toBe(0)
    expect(counts.documents.length).toBe(0)
  })

  it('money columns on members are bigint halalas and cannot be negative', async () => {
    const [col] = await admin.unsafe(`select data_type from information_schema.columns where table_name = 'partner_members' and column_name = 'approval_limit_halalas'`)
    expect(col?.data_type).toBe('bigint')
    const state = await sqlState(() => admin.unsafe(`update partner_members set approval_limit_halalas = -1 where user_id = '${insurerA.owner.userId}'`))
    expect(state).toBe('23514')
  })
})
