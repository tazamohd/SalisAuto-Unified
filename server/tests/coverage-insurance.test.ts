/** V15 coverage — the NS7 insurance case layer's generic reads, the provider
 *  register's record and bulk routes, and the two timeline writes.
 *
 *  Grants (packages/contract/src/rbac.ts, `insurance`): accountant `vcedax`,
 *  owner `vax`, manager `vx`, technician nothing. So the owner is the natural
 *  "views and exports but may not edit or delete" refusal, and the technician the
 *  "no grant at all" one.
 *
 *  None of these routes posts to the ledger — a timeline entry, a provider
 *  edit and a register delete carry no money movement — and the writes below
 *  assert that too, by counting journal entries either side.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus, type Reply } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function query<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

async function journalCount(): Promise<number> {
  const [row] = await query<{ n: number }>(sql`select count(*)::int as n from journal_entries`)
  return Number(row?.n ?? 0)
}

async function claimId(claimNumber: string): Promise<string> {
  const [row] = await query<{ id: string }>(
    sql`select id from insurance_claims where org_id = ${SEED.orgId} and claim_number = ${claimNumber}`,
  )
  return row!.id
}

function csvRows(reply: Reply): string[] {
  expect(reply.status, reply.text).toBe(200)
  expect(String(reply.headers['content-type'])).toContain('text/csv')
  return reply.text.split('\r\n').filter((line) => line.length > 0)
}

type Row = Record<string, unknown> & { _id: string; _version: number }

/* ------------------------------------------- a permit and a supplement exist */

let authorizationId = ''
let authorizationNumber = ''
let supplementId = ''
let supplementNumber = ''

describe('fixtures: the seed leaves authorizations and supplements empty, so the case routes create one of each', () => {
  it('authorizes a repair and submits a supplement on the approved seeded claim', async () => {
    const id = await claimId('INS-CLM-0002')
    const auth = expectStatus(
      await api('owner').post('/api/v1/insurance-claims/:id/authorize', { id }, {
        claimId: id,
        authorizedRepairer: 'Coverage Body Shop',
        scopeSummary: 'Windscreen and door respray.',
        authorizedHalalas: 640_000,
        customerContributionHalalas: 50_000,
      }),
      201,
    ) as { _id: string; authorizationNumber: string }
    authorizationId = auth._id
    authorizationNumber = auth.authorizationNumber

    const supp = expectStatus(
      await api('accountant').post('/api/v1/insurance-claims/:id/supplements', { id }, {
        claimId: id,
        authorizationId,
        description: 'Hidden bracket damage found on strip-down.',
        amountHalalas: 125_050,
      }),
      201,
    ) as { _id: string; supplementNumber: string }
    supplementId = supp._id
    supplementNumber = supp.supplementNumber
  })
})

/* ------------------------------------------------------ insurance-case-events */

describe('insurance-case-events (read-only)', () => {
  it('lists the timeline to a viewer; 403 without the grant', async () => {
    const listed = expectStatus(
      await api('manager').get('/api/v1/insurance-case-events', undefined, { query: { pageSize: 200 } }),
      200,
    ) as { rows: Row[]; page: { total: number } }
    /* Two seeded entries plus the two the fixture's actions appended. */
    expect(listed.page.total).toBeGreaterThanOrEqual(4)
    const types = listed.rows.map((row) => row.eventType)
    expect(types).toContain('repair_authorized')
    expect(types).toContain('supplement_submitted')
    expectStatus(await api('technician').get('/api/v1/insurance-case-events'), 403)
  })

  it('reads one event; 403 without the grant; another tenant 404s', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-case-events'), 200) as { rows: Row[] }
    const first = listed.rows[0]!
    const one = expectStatus(await api('owner').get('/api/v1/insurance-case-events/:id', { id: first._id }), 200)
    expect(one).toEqual(first)
    expectStatus(await api('technician').get('/api/v1/insurance-case-events/:id', { id: first._id }), 403)
    expectStatus(await api('accountant', OTHER).get('/api/v1/insurance-case-events/:id', { id: first._id }), 404)
    expectStatus(await api('accountant').get('/api/v1/insurance-case-events/:id', { id: ulid() }), 404)
  })

  it('exports every event in scope as CSV, gated on export', async () => {
    const total = (expectStatus(await api('owner').get('/api/v1/insurance-case-events'), 200) as { page: { total: number } })
      .page.total
    const lines = csvRows(await api('owner').get('/api/v1/insurance-case-events/export'))
    expect(lines[0]).toContain('eventType')
    expect(lines.length - 1).toBe(total)
    expectStatus(await api('technician').get('/api/v1/insurance-case-events/export'), 403)
    /* Another tenant's export carries none of ours. */
    const theirs = csvRows(await api('accountant', OTHER).get('/api/v1/insurance-case-events/export'))
    expect(theirs.join('\n')).not.toContain('supplement_submitted')
  })
})

/* ------------------------------------------------ insurance-claim-supplements */

describe('insurance-claim-supplements (read-only)', () => {
  it('lists the supplement with its money in halalas; 403 without the grant', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-claim-supplements'), 200) as {
      rows: Row[]
    }
    const row = listed.rows.find((r) => r._id === supplementId)
    expect(row).toMatchObject({
      supplementNumber,
      status: 'submitted',
      amountHalalas: 125_050,
      authorizationId,
    })
    expectStatus(await api('technician').get('/api/v1/insurance-claim-supplements'), 403)
  })

  it('reads one by id and by its code; another tenant 404s', async () => {
    const byId = expectStatus(
      await api('manager').get('/api/v1/insurance-claim-supplements/:id', { id: supplementId }),
      200,
    ) as Row
    expect(byId.supplementNumber).toBe(supplementNumber)
    expect(byId.amountHalalas).toBe(125_050)
    const byCode = expectStatus(
      await api('manager').get('/api/v1/insurance-claim-supplements/:id', { id: supplementNumber }),
      200,
    ) as Row
    expect(byCode._id).toBe(supplementId)
    expectStatus(await api('technician').get('/api/v1/insurance-claim-supplements/:id', { id: supplementId }), 403)
    expectStatus(await api('accountant', OTHER).get('/api/v1/insurance-claim-supplements/:id', { id: supplementId }), 404)
  })

  it('exports as CSV for the exporter only', async () => {
    const lines = csvRows(await api('manager').get('/api/v1/insurance-claim-supplements/export'))
    expect(lines.length - 1).toBe(1)
    expect(lines[1]).toContain(supplementNumber)
    expectStatus(await api('technician').get('/api/v1/insurance-claim-supplements/export'), 403)
  })
})

/* --------------------------------------------- insurance-repair-authorizations */

describe('insurance-repair-authorizations (read-only)', () => {
  it('lists the permit; 403 without the grant', async () => {
    const listed = expectStatus(await api('owner').get('/api/v1/insurance-repair-authorizations'), 200) as {
      rows: Row[]
    }
    expect(listed.rows.find((r) => r._id === authorizationId)).toMatchObject({
      authorizationNumber,
      status: 'authorized',
      authorizedHalalas: 640_000,
      customerContributionHalalas: 50_000,
    })
    expectStatus(await api('technician').get('/api/v1/insurance-repair-authorizations'), 403)
  })

  it('reads one; 403 without the grant; another tenant 404s', async () => {
    const one = expectStatus(
      await api('accountant').get('/api/v1/insurance-repair-authorizations/:id', { id: authorizationId }),
      200,
    ) as Row
    expect(one.authorizationNumber).toBe(authorizationNumber)
    expect(one.authorizedRepairer).toBe('Coverage Body Shop')
    expectStatus(await api('technician').get('/api/v1/insurance-repair-authorizations/:id', { id: authorizationId }), 403)
    expectStatus(
      await api('accountant', OTHER).get('/api/v1/insurance-repair-authorizations/:id', { id: authorizationId }),
      404,
    )
  })

  it('exports as CSV for the exporter only', async () => {
    const lines = csvRows(await api('accountant').get('/api/v1/insurance-repair-authorizations/export'))
    expect(lines.length - 1).toBe(1)
    expect(lines[1]).toContain(authorizationNumber)
    expectStatus(await api('technician').get('/api/v1/insurance-repair-authorizations/export'), 403)
  })
})

/* ------------------------------------------ incidents and incident parties */

describe('insurance-incidents and insurance-incident-parties (read-only)', () => {
  it('reads one incident by id and by its number; 403 without the grant; another tenant 404s', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-incidents'), 200) as { rows: Row[] }
    const incident = listed.rows[0]!
    const one = expectStatus(await api('manager').get('/api/v1/insurance-incidents/:id', { id: incident._id }), 200)
    expect(one).toEqual(incident)
    const byCode = expectStatus(
      await api('manager').get('/api/v1/insurance-incidents/:id', { id: String(incident.incidentNumber) }),
      200,
    ) as Row
    expect(byCode._id).toBe(incident._id)
    expectStatus(await api('technician').get('/api/v1/insurance-incidents/:id', { id: incident._id }), 403)
    expectStatus(await api('accountant', OTHER).get('/api/v1/insurance-incidents/:id', { id: incident._id }), 404)
  })

  it('exports incidents as CSV, gated on export', async () => {
    const total = (expectStatus(await api('owner').get('/api/v1/insurance-incidents'), 200) as { page: { total: number } })
      .page.total
    const lines = csvRows(await api('owner').get('/api/v1/insurance-incidents/export'))
    expect(lines[0]).toContain('incidentNumber')
    expect(lines.length - 1).toBe(total)
    expectStatus(await api('technician').get('/api/v1/insurance-incidents/export'), 403)
  })

  it('reads one party; 403 without the grant; another tenant 404s', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-incident-parties'), 200) as {
      rows: Row[]
    }
    expect(listed.rows.length).toBeGreaterThanOrEqual(2)
    const party = listed.rows[0]!
    const one = expectStatus(await api('owner').get('/api/v1/insurance-incident-parties/:id', { id: party._id }), 200)
    expect(one).toEqual(party)
    expectStatus(await api('technician').get('/api/v1/insurance-incident-parties/:id', { id: party._id }), 403)
    expectStatus(await api('accountant', OTHER).get('/api/v1/insurance-incident-parties/:id', { id: party._id }), 404)
  })

  it('exports parties as CSV, gated on export', async () => {
    const total = (
      expectStatus(await api('manager').get('/api/v1/insurance-incident-parties'), 200) as { page: { total: number } }
    ).page.total
    const lines = csvRows(await api('manager').get('/api/v1/insurance-incident-parties/export'))
    expect(lines[0]).toContain('partyRole')
    expect(lines.length - 1).toBe(total)
    expectStatus(await api('technician').get('/api/v1/insurance-incident-parties/export'), 403)
  })
})

/* ------------------------------------------------------- the timeline writes */

describe('POST /insurance-incidents/:id/events', () => {
  it('appends an incident-side entry, readable back, audited, and posts nothing to the ledger', async () => {
    const incident = (expectStatus(await api('accountant').get('/api/v1/insurance-incidents'), 200) as { rows: Row[] })
      .rows[0]!
    const journalsBefore = await journalCount()
    const created = expectStatus(
      await api('accountant').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'najm_report_received',
        summary: 'Najm report uploaded by the adjuster.',
        source: 'external',
        externalRef: 'NJM-COV-1',
      }),
      201,
    ) as Row
    expect(created).toMatchObject({
      incidentId: incident._id,
      claimId: null,
      eventType: 'najm_report_received',
      source: 'external',
      externalRef: 'NJM-COV-1',
      actorRole: 'accountant',
    })
    const reread = expectStatus(
      await api('accountant').get('/api/v1/insurance-case-events/:id', { id: created._id }),
      200,
    ) as Row
    expect(reread.summary).toBe('Najm report uploaded by the adjuster.')
    expect(await journalCount()).toBe(journalsBefore)
  })

  it('refuses a role without insurance:c (owner holds vax) with 403, and writes nothing', async () => {
    const incident = (expectStatus(await api('accountant').get('/api/v1/insurance-incidents'), 200) as { rows: Row[] })
      .rows[0]!
    const [before] = await query<{ n: number }>(sql`select count(*)::int as n from insurance_case_events`)
    expectStatus(
      await api('owner').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'note',
        summary: 'Owner tries to write.',
      }),
      403,
    )
    expectStatus(
      await api('technician').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'note',
        summary: 'Technician tries to write.',
      }),
      403,
    )
    const [after] = await query<{ n: number }>(sql`select count(*)::int as n from insurance_case_events`)
    expect(after!.n).toBe(before!.n)
  })

  it('400s an invalid body and a claim-linked event; 404s another tenant and an unknown incident', async () => {
    const incident = (expectStatus(await api('accountant').get('/api/v1/insurance-incidents'), 200) as { rows: Row[] })
      .rows[0]!
    const missing = expectStatus(
      await api('accountant').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, { eventType: 'note' }),
      400,
    )
    expect(missing.error.field).toBe('summary')
    expectStatus(
      await api('accountant').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'note',
        summary: 'x',
        source: 'telepathy',
      }),
      400,
    )
    const linked = expectStatus(
      await api('accountant').post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'note',
        summary: 'Should go on the claim timeline.',
        claimId: await claimId('INS-CLM-0001'),
      }),
      400,
    )
    expect(linked.error.field).toBe('claimId')
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/insurance-incidents/:id/events', { id: incident._id }, {
        eventType: 'note',
        summary: 'Neighbour writes into our case.',
      }),
      404,
    )
    expectStatus(
      await api('accountant').post('/api/v1/insurance-incidents/:id/events', { id: ulid() }, {
        eventType: 'note',
        summary: 'No such incident.',
      }),
      404,
    )
  })
})

describe('POST /insurance-claims/:id/events', () => {
  it('appends a claim-side entry carrying the claim incident, and posts nothing to the ledger', async () => {
    const id = await claimId('INS-CLM-0001')
    const [claim] = await query<{ incident_id: string | null }>(
      sql`select incident_id from insurance_claims where id = ${id}`,
    )
    const journalsBefore = await journalCount()
    const created = expectStatus(
      await api('accountant').post('/api/v1/insurance-claims/:id/events', { id }, {
        eventType: 'insurer_called',
        summary: 'Insurer called to confirm the survey slot.',
        source: 'staff',
      }),
      201,
    ) as Row
    expect(created).toMatchObject({
      claimId: id,
      incidentId: claim!.incident_id,
      eventType: 'insurer_called',
      source: 'staff',
      actorRole: 'accountant',
    })
    /* It is on the claim's case timeline now. */
    const caseView = expectStatus(await api('accountant').get('/api/v1/insurance-claims/:id/case', { id }), 200) as {
      timeline?: { eventType: string }[]
    }
    const listed = expectStatus(
      await api('accountant').get('/api/v1/insurance-case-events', undefined, { query: { 'filter[claimId]': id } }),
      200,
    ) as { rows: Row[] }
    expect(listed.rows.map((row) => row._id)).toContain(created._id)
    if (caseView.timeline) expect(caseView.timeline.map((e) => e.eventType)).toContain('insurer_called')
    expect(await journalCount()).toBe(journalsBefore)
  })

  it('refuses owner and technician (no insurance:c) with 403', async () => {
    const id = await claimId('INS-CLM-0001')
    for (const role of ['owner', 'technician'] as const) {
      expectStatus(
        await api(role).post('/api/v1/insurance-claims/:id/events', { id }, { eventType: 'note', summary: role }),
        403,
      )
    }
  })

  it('400s an invalid body and an incident-linked event; 404s another tenant', async () => {
    const id = await claimId('INS-CLM-0001')
    expectStatus(await api('accountant').post('/api/v1/insurance-claims/:id/events', { id }, { summary: 'no type' }), 400)
    const incidentId = (
      expectStatus(await api('accountant').get('/api/v1/insurance-incidents'), 200) as { rows: Row[] }
    ).rows[0]!._id
    const linked = expectStatus(
      await api('accountant').post('/api/v1/insurance-claims/:id/events', { id }, {
        eventType: 'note',
        summary: 'Belongs on the incident.',
        incidentId,
      }),
      400,
    )
    expect(linked.error.field).toBe('incidentId')
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/insurance-claims/:id/events', { id }, {
        eventType: 'note',
        summary: 'Cross-tenant.',
      }),
      404,
    )
  })
})

/* ------------------------------------------------------- insurance-providers */

describe('insurance-providers (writable register)', () => {
  it('reads one by id and by code; 403 without the grant; another tenant 404s', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-providers'), 200) as { rows: Row[] }
    expect(listed.rows).toHaveLength(4)
    const first = listed.rows[0]!
    const one = expectStatus(await api('owner').get('/api/v1/insurance-providers/:id', { id: first._id }), 200) as Row
    expect(one).toEqual(first)
    expect(Array.isArray(one.capabilities)).toBe(true)
    const byCode = expectStatus(
      await api('owner').get('/api/v1/insurance-providers/:id', { id: String(first.code) }),
      200,
    ) as Row
    expect(byCode._id).toBe(first._id)
    expectStatus(await api('technician').get('/api/v1/insurance-providers/:id', { id: first._id }), 403)
    expectStatus(await api('accountant', OTHER).get('/api/v1/insurance-providers/:id', { id: first._id }), 404)
  })

  it('exports the register as CSV for the exporter only', async () => {
    const lines = csvRows(await api('manager').get('/api/v1/insurance-providers/export'))
    expect(lines[0]).toContain('readiness')
    expect(lines.length - 1).toBe(4)
    expectStatus(await api('technician').get('/api/v1/insurance-providers/export'), 403)
  })

  it('bulk-updates owner and blocker on two providers: persisted, versioned, audited', async () => {
    const listed = expectStatus(await api('accountant').get('/api/v1/insurance-providers'), 200) as { rows: Row[] }
    const [a, b] = listed.rows
    const ids = [a!._id, b!._id]

    /* Owner holds vax — no `e`. Nothing moves. */
    expectStatus(
      await api('owner').post('/api/v1/insurance-providers/bulk-update', undefined, { ids, patch: { owner: 'Ops' } }),
      403,
    )
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/insurance-providers/bulk-update', undefined, {
        ids,
        patch: { owner: 'Ops' },
      }),
      404,
    )
    /* Validation: the envelope, then the patch itself. */
    expectStatus(await api('accountant').post('/api/v1/insurance-providers/bulk-update', undefined, { ids: [] }), 400)
    expectStatus(
      await api('accountant').post('/api/v1/insurance-providers/bulk-update', undefined, {
        ids,
        patch: { readiness: 'TOTALLY_LIVE' },
      }),
      400,
    )
    /* The writer's rule: LIVE without recorded evidence is refused. */
    const live = expectStatus(
      await api('accountant').post('/api/v1/insurance-providers/bulk-update', undefined, {
        ids,
        patch: { readiness: 'LIVE', officialUrl: '' },
      }),
      400,
    )
    expect(live.error.field).toBe('readiness')

    const updated = expectStatus(
      await api('accountant').post('/api/v1/insurance-providers/bulk-update', undefined, {
        ids,
        patch: { owner: 'Claims desk', activationBlocker: 'Awaiting signed data-sharing agreement.' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      const prior = [a!, b!][index]!
      expect(row.owner).toBe('Claims desk')
      expect(row.readiness).toBe(prior.readiness)
      expect(row._version).toBeGreaterThan(prior._version)
      const reread = expectStatus(await api('accountant').get('/api/v1/insurance-providers/:id', { id: row._id }), 200) as Row
      expect(reread.activationBlocker).toBe('Awaiting signed data-sharing agreement.')
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('DELETE soft-deletes one provider for the deleter; owner 403; another tenant 404', async () => {
    const created = expectStatus(
      await api('accountant').post('/api/v1/insurance-providers', undefined, {
        code: 'cov-del-1',
        name: 'Coverage Delete One',
        category: 'insurer',
        capabilities: ['claim_intake'],
      }),
      201,
    ) as Row
    expectStatus(await api('owner').delete('/api/v1/insurance-providers/:id', { id: created._id }), 403)
    expectStatus(await api('accountant', OTHER).delete('/api/v1/insurance-providers/:id', { id: created._id }), 404)
    const gone = await api('accountant').delete('/api/v1/insurance-providers/:id', { id: created._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('accountant').get('/api/v1/insurance-providers/:id', { id: created._id }), 404)
    /* Soft, not hard: the row is still in the table with deleted_at set. */
    const [row] = await query<{ deleted_at: string | null }>(
      sql`select deleted_at from insurance_providers where id = ${created._id}`,
    )
    expect(row?.deleted_at).not.toBeNull()
    expect(await auditFor(api('owner'), created._id, 'delete')).toHaveLength(1)
    /* A second delete finds nothing to delete. */
    expectStatus(await api('accountant').delete('/api/v1/insurance-providers/:id', { id: created._id }), 404)
  })

  it('bulk-delete removes the named providers for the deleter; owner 403; bad body 400; foreign id 404', async () => {
    const make = async (code: string) =>
      (expectStatus(
        await api('accountant').post('/api/v1/insurance-providers', undefined, {
          code,
          name: `Bulk ${code}`,
          category: 'insurer',
          capabilities: ['claim_intake'],
        }),
        201,
      ) as Row)._id
    const ids = [await make('cov-bulk-1'), await make('cov-bulk-2')]

    expectStatus(await api('owner').post('/api/v1/insurance-providers/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('accountant').post('/api/v1/insurance-providers/bulk-delete', undefined, { ids: ['nope'] }), 400)
    expectStatus(await api('accountant', OTHER).post('/api/v1/insurance-providers/bulk-delete', undefined, { ids }), 404)

    expect(
      expectStatus(await api('accountant').post('/api/v1/insurance-providers/bulk-delete', undefined, { ids }), 200),
    ).toEqual({ deleted: 2 })
    const after = expectStatus(await api('accountant').get('/api/v1/insurance-providers'), 200) as { rows: Row[] }
    for (const id of ids) {
      expect(after.rows.map((r) => r._id)).not.toContain(id)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})
