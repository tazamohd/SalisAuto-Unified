/** V15 coverage — the `accounting`-gated agreement and report collections:
 *  contracts, equipment warranties and saved reports, through the generic
 *  record and bulk routes.
 *
 *  Grants (`accounting`): accountant `vcedax`, owner `vax`, manager `vx`,
 *  advisor nothing. The owner therefore views and exports but may neither
 *  edit nor delete — the refusal used throughout — and the advisor holds no
 *  grant at all.
 *
 *  None of these are ledger documents: a contract's value is a recorded term,
 *  not a posting. Each write below asserts the journal is untouched, so a
 *  future change that starts posting from here has to change this file.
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

type Row = Record<string, unknown> & { _id: string; _version: number }

async function query<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

async function ledgerFingerprint(): Promise<{ entries: number; lines: number }> {
  const [row] = await query<{ entries: number; lines: number }>(sql`
    select (select count(*)::int from journal_entries) as entries,
           (select count(*)::int from journal_lines) as lines
  `)
  return { entries: Number(row!.entries), lines: Number(row!.lines) }
}

function csvRows(reply: Reply): string[] {
  expect(reply.status, reply.text).toBe(200)
  expect(String(reply.headers['content-type'])).toContain('text/csv')
  return reply.text.split('\r\n').filter((line) => line.length > 0)
}

let contractSeq = 0
async function newContract(overrides: Record<string, unknown> = {}): Promise<Row> {
  contractSeq += 1
  return expectStatus(
    await api('accountant').post('/api/v1/contracts', undefined, {
      title: `Coverage maintenance agreement ${contractSeq}`,
      counterpartyType: 'other',
      counterpartyName: `Coverage Counterparty ${contractSeq}`,
      contractType: 'maintenance',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      valueHalalas: 1_234_550,
      noticeDays: 30,
      ...overrides,
    }),
    201,
  ) as Row
}

/* ----------------------------------------------------------------- contracts */

describe('contracts', () => {
  it('PATCH edits a draft and signs it: persisted, versioned, audited, no ledger effect', async () => {
    const contract = await newContract()
    expect(contract.status).toBe('draft')
    const ledger = await ledgerFingerprint()

    const edited = expectStatus(
      await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, {
        title: 'Renegotiated maintenance agreement',
        valueHalalas: 1_500_075,
      }),
      200,
    ) as Row
    expect(edited.title).toBe('Renegotiated maintenance agreement')
    expect(edited.valueHalalas).toBe(1_500_075)
    expect(edited.counterpartyName).toBe(contract.counterpartyName)
    expect(edited._version).toBeGreaterThan(contract._version)

    const signed = expectStatus(
      await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { status: 'active' }),
      200,
    ) as Row
    expect(signed.status).toBe('active')
    const [row] = await query<{ activated_at: string | null; value_halalas: string }>(
      sql`select activated_at, value_halalas from contracts where id = ${contract._id}`,
    )
    expect(row!.activated_at).not.toBeNull()
    expect(Number(row!.value_halalas)).toBe(1_500_075)

    const reread = expectStatus(await api('owner').get('/api/v1/contracts/:id', { id: contract._id }), 200) as Row
    expect(reread).toMatchObject({ status: 'active', valueHalalas: 1_500_075 })
    expect(await auditFor(api('owner'), contract._id, 'update')).toHaveLength(2)
    expect(await ledgerFingerprint()).toEqual(ledger)
  })

  it('PATCH refuses: owner/advisor 403, another tenant 404, bad field 400, illegal move 422, stale version 409', async () => {
    const contract = await newContract()
    expectStatus(await api('owner').patch('/api/v1/contracts/:id', { id: contract._id }, { title: 'x' }), 403)
    expectStatus(await api('advisor').patch('/api/v1/contracts/:id', { id: contract._id }, { title: 'x' }), 403)
    expectStatus(await api('accountant', OTHER).patch('/api/v1/contracts/:id', { id: contract._id }, { title: 'x' }), 404)

    expectStatus(
      await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { valueHalalas: 'lots' }),
      400,
    )
    /* The counterparty is fixed at creation. `contractUpdate` omits the key, and
     * zod strips an unknown key rather than refusing it — so the request is
     * accepted and the counterparty simply does not move. Pinned as it is. */
    const fixed = expectStatus(
      await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { counterpartyType: 'customer' }),
      200,
    ) as Row
    expect(fixed.counterpartyType).toBe('other')
    expect(fixed.counterpartyName).toBe(contract.counterpartyName)
    const base = fixed._version
    /* Server-owned keys are refused, not stripped. */
    expectStatus(await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { orgId: SEED.otherOrgId }), 400)
    /* A draft cannot jump straight to terminated. */
    const illegal = await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { status: 'terminated' })
    expect(illegal.status, illegal.text).toBe(422)
    /* The end cannot precede the start. */
    const backwards = await api('accountant').patch('/api/v1/contracts/:id', { id: contract._id }, { endDate: '2025-06-01' })
    expect(backwards.status, backwards.text).toBe(422)
    expect(backwards.body.error.field).toBe('endDate')

    const stale = await api('accountant').patch(
      '/api/v1/contracts/:id',
      { id: contract._id },
      { title: 'Late writer' },
      { headers: { 'if-match-version': String(base + 100) } },
    )
    expect(stale.status, stale.text).toBe(409)

    const unchanged = expectStatus(await api('accountant').get('/api/v1/contracts/:id', { id: contract._id }), 200) as Row
    expect(unchanged.title).toBe(contract.title)
    expect(unchanged.status).toBe('draft')
    expect(unchanged.counterpartyType).toBe('other')
    expect(unchanged._version).toBe(base)
  })

  it('DELETE soft-deletes for the accountant; owner 403; another tenant 404', async () => {
    const contract = await newContract()
    const ledger = await ledgerFingerprint()
    expectStatus(await api('owner').delete('/api/v1/contracts/:id', { id: contract._id }), 403)
    expectStatus(await api('accountant', OTHER).delete('/api/v1/contracts/:id', { id: contract._id }), 404)
    const gone = await api('accountant').delete('/api/v1/contracts/:id', { id: contract._id })
    expect(gone.status, gone.text).toBe(204)
    expectStatus(await api('accountant').get('/api/v1/contracts/:id', { id: contract._id }), 404)
    const [row] = await query<{ deleted_at: string | null }>(sql`select deleted_at from contracts where id = ${contract._id}`)
    expect(row!.deleted_at).not.toBeNull()
    expect(await auditFor(api('owner'), contract._id, 'delete')).toHaveLength(1)
    expectStatus(await api('accountant').delete('/api/v1/contracts/:id', { id: ulid() }), 404)
    expect(await ledgerFingerprint()).toEqual(ledger)
  })

  it('bulk-update patches every named contract and leaves the rest of each row alone', async () => {
    const a = await newContract({ valueHalalas: 100_001 })
    const b = await newContract({ valueHalalas: 200_002 })
    const ids = [a._id, b._id]
    const ledger = await ledgerFingerprint()

    expectStatus(await api('owner').post('/api/v1/contracts/bulk-update', undefined, { ids, patch: { autoRenew: true } }), 403)
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/contracts/bulk-update', undefined, { ids, patch: { autoRenew: true } }),
      404,
    )
    expectStatus(await api('accountant').post('/api/v1/contracts/bulk-update', undefined, { patch: { autoRenew: true } }), 400)
    expectStatus(
      await api('accountant').post('/api/v1/contracts/bulk-update', undefined, { ids, patch: { noticeDays: -5 } }),
      400,
    )

    const updated = expectStatus(
      await api('accountant').post('/api/v1/contracts/bulk-update', undefined, {
        ids,
        patch: { autoRenew: true, renewalTerms: 'Renews yearly at CPI.' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    /* Money a partial patch does not name survives untouched. */
    expect(updated.rows.map((r) => r.valueHalalas)).toEqual([100_001, 200_002])
    for (const row of updated.rows) {
      expect(row.autoRenew).toBe(true)
      const reread = expectStatus(await api('accountant').get('/api/v1/contracts/:id', { id: row._id }), 200) as Row
      expect(reread.autoRenew).toBe(true)
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }
    expect(await ledgerFingerprint()).toEqual(ledger)
  })

  it('bulk-delete soft-deletes the named contracts; owner 403; bad body 400; foreign 404 poisons the batch', async () => {
    const a = await newContract()
    const b = await newContract()
    const ids = [a._id, b._id]
    expectStatus(await api('owner').post('/api/v1/contracts/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('accountant').post('/api/v1/contracts/bulk-delete', undefined, {}), 400)
    expectStatus(await api('accountant', OTHER).post('/api/v1/contracts/bulk-delete', undefined, { ids }), 404)
    /* One unknown id fails the whole batch; nothing is deleted. */
    expectStatus(await api('accountant').post('/api/v1/contracts/bulk-delete', undefined, { ids: [a._id, ulid()] }), 404)
    expectStatus(await api('accountant').get('/api/v1/contracts/:id', { id: a._id }), 200)

    expect(expectStatus(await api('accountant').post('/api/v1/contracts/bulk-delete', undefined, { ids }), 200)).toEqual({
      deleted: 2,
    })
    const listed = expectStatus(await api('accountant').get('/api/v1/contracts', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    for (const id of ids) {
      expect(listed.rows.map((r) => r._id)).not.toContain(id)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })

  it('export carries every contract in scope as CSV for the exporter, and is audited; advisor 403', async () => {
    await newContract({ title: '=HYPERLINK("http://evil")' })
    const total = (expectStatus(await api('manager').get('/api/v1/contracts'), 200) as { page: { total: number } }).page.total
    expect(total).toBeGreaterThan(0)
    const lines = csvRows(await api('manager').get('/api/v1/contracts/export'))
    expect(lines[0]).toContain('valueHalalas')
    expect(lines.length - 1).toBe(total)
    /* Formula injection is neutralised in the cell. */
    expect(lines.join('\n')).toContain(`'=HYPERLINK`)
    expectStatus(await api('advisor').get('/api/v1/contracts/export'), 403)
    /* Another tenant sees none of ours. */
    const theirs = await api('accountant', OTHER).get('/api/v1/contracts/export')
    expect(theirs.status, theirs.text).toBe(200)
    /* No rows in scope: an empty document, not our rows. */
    expect(theirs.text).not.toContain('Coverage')
    expect(theirs.text.trim()).toBe('')
    const [audit] = await query<{ n: number }>(
      sql`select count(*)::int as n from audit_log where action = 'export' and entity = 'contract' and org_id = ${SEED.orgId}`,
    )
    expect(audit!.n).toBeGreaterThanOrEqual(1)
  })
})

/* -------------------------------------------------------- equipment warranties */

describe('equipment-warranties bulk routes', () => {
  async function activeWarranties(): Promise<Row[]> {
    const listed = expectStatus(
      await api('accountant').get('/api/v1/equipment-warranties', undefined, { query: { pageSize: 200 } }),
      200,
    ) as { rows: Row[] }
    return listed.rows.filter((r) => r.status === 'active')
  }

  it('bulk-update claims two active warranties: claimedAt derived server-side, versioned, audited, no ledger effect', async () => {
    const [a, b] = await activeWarranties()
    expect(a && b).toBeTruthy()
    const ids = [a!._id, b!._id]
    const ledger = await ledgerFingerprint()

    expectStatus(
      await api('owner').post('/api/v1/equipment-warranties/bulk-update', undefined, { ids, patch: { status: 'claimed' } }),
      403,
    )
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/equipment-warranties/bulk-update', undefined, {
        ids,
        patch: { status: 'claimed' },
      }),
      404,
    )
    expectStatus(
      await api('accountant').post('/api/v1/equipment-warranties/bulk-update', undefined, {
        ids,
        patch: { status: 'void' },
      }),
      400,
    )
    /* `warrantyNumber` is not editable once issued: `warrantyUpdate` omits it
     * and zod strips it, so the number does not move (the request itself is
     * accepted as an empty patch). */
    const renumbered = expectStatus(
      await api('accountant').post('/api/v1/equipment-warranties/bulk-update', undefined, {
        ids,
        patch: { warrantyNumber: 'WRN-9999' },
      }),
      200,
    ) as { rows: Row[] }
    expect(renumbered.rows.map((r) => r.warrantyNumber)).toEqual([a!.warrantyNumber, b!.warrantyNumber])
    const stripped = renumbered.rows

    const updated = expectStatus(
      await api('accountant').post('/api/v1/equipment-warranties/bulk-update', undefined, {
        ids,
        patch: { status: 'claimed', claimNotes: 'Compressor failed inside cover.' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      const prior = stripped[index]!
      expect(row.status).toBe('claimed')
      expect(row.claimNotes).toBe('Compressor failed inside cover.')
      expect(typeof row.claimedAt).toBe('string')
      expect(row.itemName).toBe(prior.itemName)
      expect(row._version).toBeGreaterThan(prior._version)
      const reread = expectStatus(
        await api('accountant').get('/api/v1/equipment-warranties/:id', { id: row._id }),
        200,
      ) as Row
      expect(reread.status).toBe('claimed')
      /* Two: the stripped renumbering attempt above was still a write. */
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(2)
    }
    expect(await ledgerFingerprint()).toEqual(ledger)
  })

  it('bulk-update refuses a lifecycle move the warranty table forbids (expired is final), and moves nothing', async () => {
    const listed = expectStatus(
      await api('accountant').get('/api/v1/equipment-warranties', undefined, { query: { pageSize: 200 } }),
      200,
    ) as { rows: Row[] }
    const expired = listed.rows.find((r) => r.status === 'expired')
    expect(expired).toBeTruthy()
    const refused = await api('accountant').post('/api/v1/equipment-warranties/bulk-update', undefined, {
      ids: [expired!._id],
      patch: { status: 'active' },
    })
    expect(refused.status, refused.text).toBe(422)
    const reread = expectStatus(
      await api('accountant').get('/api/v1/equipment-warranties/:id', { id: expired!._id }),
      200,
    ) as Row
    expect(reread.status).toBe('expired')
    expect(reread._version).toBe(expired!._version)
  })

  it('bulk-delete soft-deletes for the accountant; owner 403; bad body 400; foreign 404', async () => {
    const make = async (itemName: string) =>
      (expectStatus(
        await api('accountant').post('/api/v1/equipment-warranties', undefined, {
          itemName,
          provider: 'Coverage Supplier',
          startDate: '2026-01-01',
          endDate: '2028-01-01',
        }),
        201,
      ) as Row)._id
    const ids = [await make('Coverage lift A'), await make('Coverage lift B')]
    expectStatus(await api('owner').post('/api/v1/equipment-warranties/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('advisor').post('/api/v1/equipment-warranties/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('accountant').post('/api/v1/equipment-warranties/bulk-delete', undefined, { ids: 'all' }), 400)
    expectStatus(await api('accountant', OTHER).post('/api/v1/equipment-warranties/bulk-delete', undefined, { ids }), 404)

    expect(
      expectStatus(await api('accountant').post('/api/v1/equipment-warranties/bulk-delete', undefined, { ids }), 200),
    ).toEqual({ deleted: 2 })
    for (const id of ids) {
      expectStatus(await api('accountant').get('/api/v1/equipment-warranties/:id', { id }), 404)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})

/* -------------------------------------------------------------- saved reports */

describe('saved-reports', () => {
  async function seededReports(): Promise<Row[]> {
    const listed = expectStatus(await api('accountant').get('/api/v1/saved-reports'), 200) as { rows: Row[] }
    expect(listed.rows.length).toBeGreaterThanOrEqual(2)
    return listed.rows
  }

  it('PATCH renames a report and replaces its definition: persisted, versioned, audited', async () => {
    const [report] = await seededReports()
    const definition = { columns: ['code', 'totalHalalas'], filter: { status: 'issued' } }
    const updated = expectStatus(
      await api('accountant').patch('/api/v1/saved-reports/:id', { id: report!._id }, {
        name: 'Issued invoices by total',
        definition,
      }),
      200,
    ) as Row
    expect(updated.name).toBe('Issued invoices by total')
    expect(updated.definition).toEqual(definition)
    expect(updated.owner).toBe(report!.owner)
    expect(updated._version).toBeGreaterThan(report!._version)
    const reread = expectStatus(await api('manager').get('/api/v1/saved-reports/:id', { id: report!._id }), 200) as Row
    expect(reread.definition).toEqual(definition)
    expect(await auditFor(api('owner'), report!._id, 'update')).toHaveLength(1)
  })

  it('PATCH refuses: owner 403, advisor 403, another tenant 404, empty name and array definition 400, stale version 409', async () => {
    const [, report] = await seededReports()
    const id = report!._id
    expectStatus(await api('owner').patch('/api/v1/saved-reports/:id', { id }, { name: 'x' }), 403)
    expectStatus(await api('advisor').patch('/api/v1/saved-reports/:id', { id }, { name: 'x' }), 403)
    expectStatus(await api('accountant', OTHER).patch('/api/v1/saved-reports/:id', { id }, { name: 'x' }), 404)
    expectStatus(await api('accountant').patch('/api/v1/saved-reports/:id', { id }, { name: '' }), 400)
    expectStatus(await api('accountant').patch('/api/v1/saved-reports/:id', { id }, { definition: [1, 2] }), 400)
    const stale = await api('accountant').patch(
      '/api/v1/saved-reports/:id',
      { id },
      { name: 'Too late' },
      { headers: { 'if-match-version': String(report!._version + 7) } },
    )
    expect(stale.status, stale.text).toBe(409)
    const reread = expectStatus(await api('accountant').get('/api/v1/saved-reports/:id', { id }), 200) as Row
    expect(reread.name).toBe(report!.name)
  })

  it('bulk-update sets the source on several reports; owner 403; bad patch 400; foreign 404', async () => {
    const make = async (name: string) =>
      (expectStatus(await api('accountant').post('/api/v1/saved-reports', undefined, { name, source: 'invoices' }), 201) as Row)
    const a = await make('Coverage report A')
    const b = await make('Coverage report B')
    const ids = [a._id, b._id]
    expectStatus(await api('owner').post('/api/v1/saved-reports/bulk-update', undefined, { ids, patch: { source: 'journal' } }), 403)
    expectStatus(
      await api('accountant', OTHER).post('/api/v1/saved-reports/bulk-update', undefined, { ids, patch: { source: 'journal' } }),
      404,
    )
    expectStatus(
      await api('accountant').post('/api/v1/saved-reports/bulk-update', undefined, { ids, patch: { source: 'x'.repeat(65) } }),
      400,
    )
    const updated = expectStatus(
      await api('accountant').post('/api/v1/saved-reports/bulk-update', undefined, { ids, patch: { source: 'journal' } }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => [r._id, r.source, r.name])).toEqual([
      [a._id, 'journal', 'Coverage report A'],
      [b._id, 'journal', 'Coverage report B'],
    ])
    for (const id of ids) {
      const reread = expectStatus(await api('accountant').get('/api/v1/saved-reports/:id', { id }), 200) as Row
      expect(reread.source).toBe('journal')
      expect(await auditFor(api('owner'), id, 'bulk_update')).toHaveLength(1)
    }
  })

  it('bulk-delete removes the named reports; owner 403; bad body 400; foreign 404', async () => {
    const make = async (name: string) =>
      (expectStatus(await api('accountant').post('/api/v1/saved-reports', undefined, { name }), 201) as Row)._id
    const ids = [await make('Coverage doomed A'), await make('Coverage doomed B')]
    expectStatus(await api('owner').post('/api/v1/saved-reports/bulk-delete', undefined, { ids }), 403)
    expectStatus(await api('accountant').post('/api/v1/saved-reports/bulk-delete', undefined, { ids: [] }), 400)
    expectStatus(await api('accountant', OTHER).post('/api/v1/saved-reports/bulk-delete', undefined, { ids }), 404)
    expect(expectStatus(await api('accountant').post('/api/v1/saved-reports/bulk-delete', undefined, { ids }), 200)).toEqual({
      deleted: 2,
    })
    const listed = expectStatus(await api('accountant').get('/api/v1/saved-reports'), 200) as { rows: Row[] }
    for (const id of ids) {
      expect(listed.rows.map((r) => r._id)).not.toContain(id)
      expect(await auditFor(api('owner'), id, 'bulk_delete')).toHaveLength(1)
    }
  })
})
