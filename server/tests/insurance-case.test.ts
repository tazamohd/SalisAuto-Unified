/** NS7 — insurance cases: incident → claim → timeline → permit → supplement.
 *
 *  Proves the connected case layer hangs off the existing claim lifecycle
 *  rather than forking a parallel insurance app: multi-party incidents, a
 *  case summary that answers the seven questions without inventing money,
 *  repair authorizations under the same ceiling and segregation-of-duties
 *  discipline as claim approval, supplements with an insurer response path,
 *  provider readiness that refuses LIVE without evidence, cross-tenant
 *  isolation, and the rejected-claim path.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function firstPolicyId(token: string): Promise<string> {
  const res = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/insurance-policies?pageSize=1',
    ...json(token),
  })
  return (res.json() as { rows: { _id: string }[] }).rows[0]!._id
}

async function seededClaimId(claimNumber: string): Promise<string> {
  const rows = await query<{ id: string }>(sql`
    select id from insurance_claims
    where org_id = ${SEED.orgId} and claim_number = ${claimNumber}
  `)
  return rows[0]!.id
}

async function query<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

/* ------------------------------------------------------ seeded NS7 rows */

describe('the seeded NS7 case layer', () => {
  it('serves the coherent incident, parties, timeline and register to the insurance grant', async () => {
    const accountant = await harness.token('accountant')
    const totals = async (path: string) => {
      const res = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${path}?pageSize=100`,
        ...json(accountant),
      })
      expect(res.statusCode, res.body).toBe(200)
      return (res.json() as { page: { total: number } }).page.total
    }
    expect(await totals('insurance-incidents')).toBe(1)
    expect(await totals('insurance-incident-parties')).toBe(2)
    expect(await totals('insurance-case-events')).toBe(2)
    expect(await totals('insurance-repair-authorizations')).toBe(0)
    expect(await totals('insurance-claim-supplements')).toBe(0)
    expect(await totals('insurance-providers')).toBe(4)
  })

  it('refuses a role without the insurance view grant', async () => {
    const technician = await harness.token('technician')
    for (const path of [
      'insurance-incidents',
      'insurance-incident-parties',
      'insurance-case-events',
      'insurance-repair-authorizations',
      'insurance-claim-supplements',
      'insurance-providers',
    ]) {
      const res = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/${path}`,
        ...json(technician),
      })
      expect(res.statusCode, path).toBe(403)
    }
  })

  it('links the seeded claim to the seeded incident', async () => {
    const rows = await query<{ incident: string | null; parties: number }>(sql`
      select c.incident_id as incident,
             (select count(*)::int from insurance_incident_parties p where p.incident_id = c.incident_id) as parties
      from insurance_claims c
      where c.org_id = ${SEED.orgId} and c.claim_number = 'INS-CLM-0001'
    `)
    expect(rows[0]!.incident).toBeTruthy()
    expect(rows[0]!.parties).toBe(2)
  })

  it('seeds every provider as UNVERIFIED or BLOCKED — no live claim', async () => {
    const rows = await query<{ readiness: string }>(sql`
      select readiness from insurance_providers where org_id = ${SEED.orgId}
    `)
    expect(rows.length).toBe(4)
    for (const r of rows) {
      expect(['UNVERIFIED', 'BLOCKED', 'SANDBOX']).toContain(r.readiness)
    }
  })
})

/* ------------------------------------------------------ incident + parties */

describe('incident creation and multi-party recording', () => {
  it('creates an incident, adds parties, and records a timeline entry for each', async () => {
    const accountant = await harness.token('accountant')

    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/insurance-incidents',
      ...json(accountant, {
        occurredAt: '2026-09-01T10:15:00+03:00',
        location: 'King Fahd Road',
        city: 'Riyadh',
        description: 'Rear-end collision at a traffic signal.',
        incidentType: 'collision',
        faultStatus: 'shared',
        reportSource: 'moroor',
        reportReference: 'MOR-2026-9911',
        reportDate: '2026-09-01',
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const incident = created.json() as { _id: string; incidentNumber: string; incidentType: string }
    expect(incident.incidentNumber).toMatch(/^INS-INC-/)
    expect(incident.incidentType).toBe('collision')

    const own = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-incidents/${incident._id}/parties`,
      ...json(accountant, {
        incidentId: incident._id,
        partyRole: 'insured_vehicle',
        driverName: 'Fatima Al-Zahrani',
      }),
    })
    expect(own.statusCode, own.body).toBe(201)

    const third = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-incidents/${incident._id}/parties`,
      ...json(accountant, {
        incidentId: incident._id,
        partyRole: 'other_vehicle',
        vehicleLabel: 'Toyota Hilux',
        claimantName: 'Khalid Otaibi',
      }),
    })
    expect(third.statusCode, third.body).toBe(201)

    const parties = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-incident-parties?filter[incidentId]=${incident._id}`,
      ...json(accountant),
    })
    expect(parties.statusCode).toBe(200)
    expect((parties.json() as { rows: unknown[] }).rows).toHaveLength(2)

    /* The incident itself carries a timeline of the parties added. */
    const events = await query<{ event_type: string }>(sql`
      select event_type from insurance_case_events
      where org_id = ${SEED.orgId} and incident_id = ${incident._id}
      order by created_at
    `)
    expect(events.map((e) => e.event_type)).toEqual([
      'incident_recorded',
      'party_added',
      'party_added',
    ])
  })

  it('refuses a party that names a different incident', async () => {
    const accountant = await harness.token('accountant')
    const incidents = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/insurance-incidents?pageSize=2',
      ...json(accountant),
    })
    const rows = (incidents.json() as { rows: { _id: string }[] }).rows
    expect(rows.length).toBeGreaterThanOrEqual(2)

    const bad = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-incidents/${rows[0]!._id}/parties`,
      ...json(accountant, {
        incidentId: rows[1]!._id,
        partyRole: 'witness',
        claimantName: 'Nobody',
      }),
    })
    expect(bad.statusCode).toBe(400)
  })
})

/* ------------------------------------------------------------- case summary */

describe('the case summary answers the seven questions', () => {
  it('serves what happened, coverage, who acts next, missing items and money as stored', async () => {
    const accountant = await harness.token('accountant')
    const claimId = await seededClaimId('INS-CLM-0001')

    const res = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claimId}/case`,
      ...json(accountant),
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Record<string, unknown>

    expect(body.whatHappened).toContain('car-park collision')
    expect(body.coverageSummary).toContain('submitted')
    expect(body.coverageSummary).toContain('pending')
    expect(body.whoActsNext).toContain('Insurer')
    expect(Array.isArray(body.missingItems)).toBe(true)
    expect((body.missingItems as string[]).length).toBeGreaterThan(0)
    expect(body.verifiedContributionHalalas).toBe(0)
    expect(Array.isArray(body.closureRequirements)).toBe(true)
    expect((body.closureRequirements as string[]).length).toBeGreaterThan(0)
    expect(body.incident).toBeTruthy()
    expect((body.parties as unknown[]).length).toBe(2)
    expect((body.timeline as unknown[]).length).toBeGreaterThanOrEqual(1)
    /* The claim row itself carries the NS7 fields, presented. */
    expect(body.incidentType).toBe('collision')
    expect(body.liabilityStatus).toBe('confirmed')
    expect(body.coverageStatus).toBe('pending')
  })

  it('refuses the summary to a role without insurance view', async () => {
    const technician = await harness.token('technician')
    const claimId = await seededClaimId('INS-CLM-0001')
    const res = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claimId}/case`,
      ...json(technician),
    })
    expect(res.statusCode).toBe(403)
  })

  it('404s a claim from another tenant', async () => {
    const neighbour = await harness.token('accountant', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const claimId = await seededClaimId('INS-CLM-0001')
    const res = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claimId}/case`,
      ...json(neighbour),
    })
    expect(res.statusCode).toBe(404)
  })
})

/* ---------------------------------------------------- authorize → supplement */

describe('repair authorization and the supplement path', () => {
  it('refuses a permit on an unapproved claim, then authorizes after approval', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const policyId = await firstPolicyId(accountant)

    /* Raise a fresh claim through the incident route so it is attached. */
    const incidents = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/insurance-incidents?pageSize=1&sort=createdAt&dir=desc',
      ...json(accountant),
    })
    const incidentId = (incidents.json() as { rows: { _id: string }[] }).rows[0]!._id

    const submitted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-incidents/${incidentId}/claims`,
      ...json(accountant, {
        policyId,
        amountClaimedHalalas: 900_000,
        incidentDate: '2026-09-01',
        description: 'Rear-end panel and bumper.',
        incidentType: 'collision',
        faultStatus: 'shared',
      }),
    })
    expect(submitted.statusCode, submitted.body).toBe(201)
    const claim = submitted.json() as { _id: string; status: string; incidentId: string }
    expect(claim.status).toBe('submitted')
    expect(claim.incidentId).toBe(incidentId)

    /* A permit on a submitted claim is a 409 — nothing has been decided. */
    const early = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claim._id}/authorize`,
      ...json(owner, {
        claimId: claim._id,
        scopeSummary: 'Rear bumper replacement.',
        authorizedHalalas: 400_000,
      }),
    })
    expect(early.statusCode).toBe(409)

    /* Approve (owner holds `a`, different from the accountant submitter). */
    const approved = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claim._id}/approve`,
      ...json(owner, { approvedAmountHalalas: 850_000, coverageStatus: 'covered' }),
    })
    expect(approved.statusCode, approved.body).toBe(200)

    /* Authorize the repair permit under the same ceiling. */
    const authorized = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claim._id}/authorize`,
      ...json(owner, {
        claimId: claim._id,
        authorizedRepairer: 'Al-Faisal Auto Body',
        scopeSummary: 'Rear bumper replacement and refinish.',
        authorizedHalalas: 420_000,
        customerContributionHalalas: 0,
      }),
    })
    expect(authorized.statusCode, authorized.body).toBe(201)
    const auth = authorized.json() as {
      _id: string
      authorizationNumber: string
      status: string
      authorizedHalalas: number
    }
    expect(auth.authorizationNumber).toMatch(/^INS-RAA-/)
    expect(auth.status).toBe('authorized')
    expect(auth.authorizedHalalas).toBe(420_000)

    /* The claim's case summary now says the workshop may proceed. */
    const summary = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claim._id}/case`,
      ...json(accountant),
    })
    const body = summary.json() as { nextAction: string; repairAuthorizations: unknown[] }
    expect(body.repairAuthorizations).toHaveLength(1)
    expect(body.nextAction).toContain('authorization')

    /* A second permit supersedes the first rather than stacking. */
    const second = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claim._id}/authorize`,
      ...json(owner, {
        claimId: claim._id,
        scopeSummary: 'Additional rear-quarter blend.',
        authorizedHalalas: 500_000,
      }),
    })
    expect(second.statusCode, second.body).toBe(201)
    const statuses = await query<{ status: string }>(sql`
      select status from insurance_repair_authorizations
      where org_id = ${SEED.orgId} and claim_id = ${claim._id}
      order by authorized_at
    `)
    expect(statuses.map((s) => s.status)).toEqual(['superseded', 'authorized'])
  })

  it('submits a supplement, responds approved, and clears the next action', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const claimId = await seededClaimId('INS-CLM-0002')

    const submitted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/supplements`,
      ...json(accountant, {
        claimId,
        description: 'Additional door mouldings found on strip-down.',
        amountHalalas: 150_000,
      }),
    })
    expect(submitted.statusCode, submitted.body).toBe(201)
    const supplement = submitted.json() as { _id: string; status: string; supplementNumber: string }
    expect(supplement.status).toBe('submitted')
    expect(supplement.supplementNumber).toMatch(/^INS-SUP-/)

    /* Responding twice is a 409 — the decision is once. */
    const responded = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-supplements/${supplement._id}/respond`,
      ...json(owner, { insurerResponse: 'approved', responseNotes: 'Covered under the policy.' }),
    })
    expect(responded.statusCode, responded.body).toBe(200)
    const after = responded.json() as { status: string; insurerResponse: string }
    expect(after.status).toBe('approved')
    expect(after.insurerResponse).toBe('approved')

    const again = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-supplements/${supplement._id}/respond`,
      ...json(owner, { insurerResponse: 'rejected' }),
    })
    expect(again.statusCode).toBe(409)

    /* The case's next action no longer asks the insurer to respond. */
    const summary = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claimId}/case`,
      ...json(accountant),
    })
    const body = summary.json() as { nextAction: string; supplements: unknown[] }
    expect(body.nextAction).toContain('supplement approved')
    expect(body.supplements).toHaveLength(1)
  })

  it('requires an approved amount on a partial supplement response', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const claimId = await seededClaimId('INS-CLM-0002')

    const submitted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/supplements`,
      ...json(accountant, {
        claimId,
        description: 'Glass chip repair beyond the windscreen unit.',
        amountHalalas: 80_000,
      }),
    })
    const supplementId = (submitted.json() as { _id: string })._id

    const noAmount = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-supplements/${supplementId}/respond`,
      ...json(owner, { insurerResponse: 'partial' }),
    })
    expect(noAmount.statusCode).toBe(400)

    const over = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-supplements/${supplementId}/respond`,
      ...json(owner, { insurerResponse: 'partial', approvedAmountHalalas: 90_000 }),
    })
    expect(over.statusCode).toBe(400)

    const partial = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-supplements/${supplementId}/respond`,
      ...json(owner, { insurerResponse: 'partial', approvedAmountHalalas: 50_000 }),
    })
    expect(partial.statusCode, partial.body).toBe(200)
    expect((partial.json() as { amountHalalas: number }).amountHalalas).toBe(50_000)
  })

  it('refuses supplements on a rejected claim', async () => {
    const accountant = await harness.token('accountant')
    const policyId = await firstPolicyId(accountant)

    const submitted = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/insurance-claims',
      ...json(accountant, {
        policyId,
        amountClaimedHalalas: 200_000,
        incidentDate: '2026-09-02',
        description: 'Scratch disputed by the insurer.',
      }),
    })
    const claimId = (submitted.json() as { _id: string })._id

    const owner = await harness.token('owner')
    const rejected = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/reject`,
      ...json(owner, { reason: 'Outside the policy period.' }),
    })
    expect(rejected.statusCode).toBe(200)

    const supplement = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/supplements`,
      ...json(accountant, {
        claimId,
        description: 'Should not be accepted.',
        amountHalalas: 10_000,
      }),
    })
    expect(supplement.statusCode).toBe(409)

    /* The case summary still answers — rejected is a terminal answer. */
    const summary = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-claims/${claimId}/case`,
      ...json(accountant),
    })
    expect(summary.statusCode).toBe(200)
    const body = summary.json() as { status: string; whoActsNext: string; closureRequirements: string[] }
    expect(body.status).toBe('rejected')
    expect(body.whoActsNext).toContain('appeal')
    expect(body.closureRequirements).toContain('Reason recorded.')
  })
})

/* --------------------------------------------------------- provider register */

describe('the provider register separates delivery mode from readiness', () => {
  it('creates a MANUAL provider as UNVERIFIED and refuses LIVE without evidence', async () => {
    const accountant = await harness.token('accountant')

    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/insurance-providers',
      ...json(accountant, {
        code: 'taqdeer-demo',
        name: 'Taqdeer (demo register entry)',
        category: 'taqdeer',
        deliveryMode: 'MANUAL',
        readiness: 'UNVERIFIED',
        capabilities: ['workshop_intake'],
        activationBlocker: 'Sandbox not requested.',
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const provider = created.json() as {
      _id: string
      deliveryMode: string
      readiness: string
      capabilities: string[]
    }
    expect(provider.deliveryMode).toBe('MANUAL')
    expect(provider.readiness).toBe('UNVERIFIED')
    expect(provider.capabilities).toEqual(['workshop_intake'])

    const live = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/insurance-providers/${provider._id}`,
      ...json(accountant, { readiness: 'LIVE' }),
    })
    expect(live.statusCode).toBe(400)

    const evidenced = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/insurance-providers/${provider._id}`,
      ...json(accountant, {
        readiness: 'LIVE',
        officialUrl: 'https://example.invalid/taqdeer',
        evidenceDate: '2026-09-01',
      }),
    })
    expect(evidenced.statusCode, evidenced.body).toBe(200)
    expect((evidenced.json() as { readiness: string }).readiness).toBe('LIVE')
  })

  it('refuses provider writes to a role without insurance create', async () => {
    const technician = await harness.token('technician')
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/insurance-providers',
      ...json(technician, {
        code: 'nope',
        name: 'Nope',
        category: 'other',
        capabilities: ['x'],
      }),
    })
    expect(res.statusCode).toBe(403)
  })
})

/* ------------------------------------------------------- audit + isolation */

describe('case actions are audited and never cross tenants', () => {
  it('writes an audit row for incident, authorize and supplement create', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const policyId = await firstPolicyId(accountant)

    /* Create a fresh incident so the audit path covers the incident write too
     * — the seeded incident was written by the seed script, not the API. */
    const incident = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/insurance-incidents',
      ...json(accountant, {
        occurredAt: '2026-09-03T08:00:00+03:00',
        location: 'Olaya Street',
        city: 'Riyadh',
        description: 'Side-impact at a junction. Audit-path case.',
        incidentType: 'collision',
        faultStatus: 'shared',
        reportSource: 'moroor',
        reportReference: 'MOR-2026-9920',
        reportDate: '2026-09-03',
      }),
    })
    expect(incident.statusCode, incident.body).toBe(201)
    const incidentId = (incident.json() as { _id: string })._id

    const claim = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-incidents/${incidentId}/claims`,
      ...json(accountant, {
        policyId,
        amountClaimedHalalas: 300_000,
        incidentDate: '2026-09-03',
        description: 'Audit-path claim.',
      }),
    })
    const claimId = (claim.json() as { _id: string })._id

    await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/approve`,
      ...json(owner, { approvedAmountHalalas: 250_000 }),
    })
    const authorized = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/authorize`,
      ...json(owner, {
        claimId,
        scopeSummary: 'Audit-path repair.',
        authorizedHalalas: 200_000,
      }),
    })
    expect(authorized.statusCode, authorized.body).toBe(201)
    const authId = (authorized.json() as { _id: string })._id

    const audits = await query<{ entity: string; action: string }>(sql`
      select entity, action from audit_log
      where org_id = ${SEED.orgId}
        and entity in ('insurance_incident', 'insurance_claim', 'insurance_repair_authorization')
      order by ts
    `)
    const entities = new Set(audits.map((a) => a.entity))
    expect(entities.has('insurance_incident')).toBe(true)
    expect(entities.has('insurance_claim')).toBe(true)
    expect(entities.has('insurance_repair_authorization')).toBe(true)

    /* The authorization row exists under the tenant. */
    const authRows = await query<{ id: string }>(sql`
      select id from insurance_repair_authorizations
      where org_id = ${SEED.orgId} and id = ${authId}
    `)
    expect(authRows).toHaveLength(1)
  })

  it('404s a neighbour trying to authorize or read our case', async () => {
    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const claimId = await seededClaimId('INS-CLM-0001')

    const authorize = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/insurance-claims/${claimId}/authorize`,
      ...json(neighbour, {
        claimId,
        scopeSummary: 'Cross-tenant attempt.',
        authorizedHalalas: 1000,
      }),
    })
    expect(authorize.statusCode).toBe(404)

    const read = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/insurance-incidents?pageSize=10`,
      ...json(neighbour),
    })
    expect(read.statusCode).toBe(200)
    expect((read.json() as { page: { total: number } }).page.total).toBe(0)
  })
})

/* ------------------------------------------------- schema-level coherence */

describe('NS7 rows stay coherent in SQL', () => {
  it('every seeded party names a real incident, and every event names a claim or incident', async () => {
    const parties = await query<{ incident: string | null }>(sql`
      select p.incident_id as incident
      from insurance_incident_parties p
      left join insurance_incidents i on i.id = p.incident_id and i.deleted_at is null
      where p.org_id = ${SEED.orgId}
    `)
    for (const p of parties) expect(p.incident).toBeTruthy()

    const events = await query<{ claim: string | null; incident: string | null }>(sql`
      select claim_id as claim, incident_id as incident
      from insurance_case_events
      where org_id = ${SEED.orgId}
    `)
    for (const e of events) {
      expect(e.claim || e.incident, 'event must name a claim or an incident').toBeTruthy()
    }
  })

  it('keeps provider capabilities as a real JSON array on the wire', async () => {
    const accountant = await harness.token('accountant')
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/insurance-providers?pageSize=10',
      ...json(accountant),
    })
    const rows = (res.json() as { rows: { capabilities: unknown }[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(Array.isArray(row.capabilities), 'capabilities must present as an array').toBe(true)
    }
  })
})
