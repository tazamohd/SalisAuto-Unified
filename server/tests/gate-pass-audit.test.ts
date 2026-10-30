/** Gate pass — QR to leave (MM-09).
 *
 *  Pins the claims the feature exists for: a pass is issued from a job card
 *  that is ready for collection, the guard's scan spends it exactly once —
 *  in sequence and under concurrency — an expired or foreign code is refused,
 *  the generic collection offers no way to write a pass, and issue and scan
 *  both leave an audit trail.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { GATE_PASS_VALIDITY_HOURS } from '@salis/contract'
import { asPlatform, call, startKit, SEED, type Kit } from './crm-loyalty-kit'
import { presetOrgDecisions } from './harness'

let kit: Kit
let advisor: string
let guard: string

beforeAll(async () => {
  kit = await startKit()
  /* This suite's subject is issuing and spending the pass (MM-09), not
   * payment: its cards owe nothing because they have no invoice. The rule
   * that the pass waits for payment (D-221) is proven in
   * gate-pass-payment.test.ts. */
  await presetOrgDecisions(kit.harness.env, { 'workshop.gatePassRequiresPayment': false })
  advisor = await kit.token('advisor')
  guard = await kit.token('manager')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function jobAtStage(stage: string, orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
        values (${id}, ${orgId}, ${orgId === SEED.orgId ? SEED.mainBranchId : null}, ${`GP-${id.slice(-8)}`},
                'Gate Fixture', 'Toyota Camry', 'general', 'in_progress', ${stage})`,
  )
  return id
}

async function issue(jobId: string, bearer = advisor) {
  return call(kit.app, 'POST', `/job-cards/${jobId}/gate-pass`, bearer, {})
}

function scan(code: string, bearer = guard) {
  return call(kit.app, 'POST', '/gate-passes/scan', bearer, { code })
}

describe('issuing a pass', () => {
  it('issues a pass from the job card, not from the request', async () => {
    const jobId = await jobAtStage('delivery')
    const res = await issue(jobId)
    expect(res.status, res.raw).toBe(201)
    expect(res.body.jobCardId).toBe(jobId)
    expect(res.body.status).toBe('issued')
    expect(res.body.usedAt).toBeNull()
    expect(res.body.vehicleLabel).toBe('Toyota Camry')
    expect(res.body.customerName).toBe('Gate Fixture')
    expect(res.body.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}$/)
    const lifetime = new Date(res.body.expiresAt).getTime() - Date.now()
    expect(lifetime).toBeGreaterThan((GATE_PASS_VALIDITY_HOURS - 1) * 3_600_000)
    expect(lifetime).toBeLessThanOrEqual(GATE_PASS_VALIDITY_HOURS * 3_600_000)
  })

  it('returns the same unspent pass when asked twice', async () => {
    const jobId = await jobAtStage('delivery')
    const first = await issue(jobId)
    const second = await issue(jobId)
    expect(first.status).toBe(201)
    expect(second.status).toBe(200)
    expect(second.body.code).toBe(first.body.code)
  })

  it('refuses a job card that is still in the workshop', async () => {
    const jobId = await jobAtStage('repair')
    const res = await issue(jobId)
    expect(res.status).toBe(409)
  })

  it('404s a job card that does not exist', async () => {
    const res = await issue(ulid())
    expect(res.status).toBe(404)
  })

  it('needs jobcards:e - a customer login cannot issue', async () => {
    const jobId = await jobAtStage('delivery')
    const res = await issue(jobId, await kit.token('customer'))
    expect(res.status).toBe(403)
  })
})

describe('scanning at the barrier', () => {
  it('is single-use: the second scan of the same code is a conflict', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)

    const first = await scan(pass.code)
    expect(first.status, first.raw).toBe(200)
    expect(first.body.status).toBe('used')
    expect(first.body.usedAt).toBeTruthy()

    const second = await scan(pass.code)
    expect(second.status).toBe(409)

    const [row] = await asPlatform<{ status: string }>(
      kit,
      sql`select status from gate_passes where id = ${pass._id}`,
    )
    expect(row?.status).toBe('used')
  })

  it('is single-use under concurrency: simultaneous scans produce one exit', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)

    const results = await Promise.all(Array.from({ length: 6 }, () => scan(pass.code)))
    const statuses = results.map((r) => r.status).sort()
    expect(statuses.filter((s) => s === 200)).toHaveLength(1)
    expect(statuses.filter((s) => s === 409)).toHaveLength(5)

    const audits = await asPlatform<{ n: number }>(
      kit,
      sql`select count(*)::int as n from audit_log
          where entity = 'gate_pass' and entity_id = ${pass._id} and action = 'update'`,
    )
    expect(audits[0]?.n).toBe(1)
  })

  it('issues a fresh pass once the first is spent', async () => {
    const jobId = await jobAtStage('delivery')
    const first = (await issue(jobId)).body
    expect((await scan(first.code)).status).toBe(200)
    const again = await issue(jobId)
    expect(again.status).toBe(201)
    expect(again.body.code).not.toBe(first.code)
  })

  it('refuses an expired pass and leaves it unspent', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)
    await asPlatform(
      kit,
      sql`update gate_passes set expires_at = now() - interval '1 minute' where id = ${pass._id}`,
    )
    const res = await scan(pass.code)
    expect(res.status).toBe(409)
    const [row] = await asPlatform<{ status: string }>(kit, sql`select status from gate_passes where id = ${pass._id}`)
    expect(row?.status).toBe('issued')
  })

  it('404s a code that never existed', async () => {
    expect((await scan('ZZZZZZZZZZ')).status).toBe(404)
  })

  it('400s an empty code', async () => {
    expect((await scan('   ')).status).toBe(400)
  })

  it('needs jobcards:e - a customer login cannot scan', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)
    expect((await scan(pass.code, await kit.token('customer'))).status).toBe(403)
  })
})

describe('tenancy', () => {
  it("404s another tenant's code, never 403, and does not spend it", async () => {
    const otherOrg = `01GPORG${String(Date.now() % 1_000_000_000_000).padStart(12, '0')}`
    await asPlatform(
      kit,
      sql`insert into organizations (id, name, slug) values (${otherOrg}, 'Other Garage', ${`gp-${otherOrg.slice(-6).toLowerCase()}`})`,
    )
    const jobId = await jobAtStage('delivery', otherOrg)
    const otherCode = 'OTHERORG01'
    const passId = ulid()
    await asPlatform(
      kit,
      sql`insert into gate_passes (id, org_id, job_card_id, code, status, expires_at)
          values (${passId}, ${otherOrg}, ${jobId}, ${otherCode}, 'issued', now() + interval '1 hour')`,
    )

    const res = await scan(otherCode)
    expect(res.status).toBe(404)

    const [row] = await asPlatform<{ status: string }>(kit, sql`select status from gate_passes where id = ${passId}`)
    expect(row?.status).toBe('issued')

    const list = await call(kit.app, 'GET', '/gate-passes', advisor)
    expect(list.body.rows.map((r: { code: string }) => r.code)).not.toContain(otherCode)
  })
})

describe('the collection is read-only', () => {
  it('offers no generic create or update, so nothing else can spend a pass', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)

    const created = await call(kit.app, 'POST', '/gate-passes', advisor, { jobCardId: jobId, code: 'FORGED0001' })
    expect(created.status).toBeGreaterThanOrEqual(400)
    expect(created.status).toBeLessThan(500)

    const patched = await call(kit.app, 'PATCH', `/gate-passes/${pass._id}`, advisor, { status: 'used' })
    expect(patched.status).toBeGreaterThanOrEqual(400)
    expect(patched.status).toBeLessThan(500)

    const read = await call(kit.app, 'GET', `/gate-passes/${pass._id}`, advisor)
    expect(read.status).toBe(200)
    expect(read.body.status).toBe('issued')
  })
})

describe('audit trail', () => {
  it('records the issue and the release, with who released the vehicle', async () => {
    const jobId = await jobAtStage('delivery')
    const { body: pass } = await issue(jobId)
    expect((await scan(pass.code)).status).toBe(200)

    const rows = await asPlatform<{ action: string; after: { event?: string } }>(
      kit,
      sql`select action, after from audit_log
          where entity = 'gate_pass' and entity_id = ${pass._id} order by ts, id`,
    )
    expect(rows.map((r) => r.after.event)).toEqual(['gate_pass_issued', 'vehicle_released'])
    expect(rows.map((r) => r.action)).toEqual(['create', 'update'])

    const [spent] = await asPlatform<{ used_by: string | null; used_at: Date | null }>(
      kit,
      sql`select used_by, used_at from gate_passes where id = ${pass._id}`,
    )
    expect(spent?.used_by).toBeTruthy()
    expect(spent?.used_at).toBeTruthy()
  })
})
