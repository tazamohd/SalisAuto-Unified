/** One live invoice per job card, and customer spend kept from invoices
 *  (`drizzle/0184`).
 *
 *  Staging held two invoices, INV-0004 and INV-0005, billing the same job card,
 *  and every report summing invoices counted that job twice. Pinned here:
 *
 *  - both routes that link an invoice to a job (`POST /invoices` and
 *    `POST /estimates/:id/invoice`) refuse a job that a live invoice already
 *    bills, with a 409 naming that invoice, and write nothing;
 *  - cancelling the holder releases the job;
 *  - the partial unique index refuses a second live invoice even when the
 *    routes are bypassed, which is what decides a race;
 *  - the migration's handling of duplicates that predate the rule: a duplicate
 *    draft is cancelled, an issued duplicate is flagged and left untouched, an
 *    audit row records each, and no row is deleted;
 *  - `customers.total_spent_halalas` follows what the customer paid on
 *    invoices that are not cancelled.
 *
 *  Job cards are inserted on the platform plane at the delivery stage (the
 *  estimate-invoice-stage.test.ts pattern): reaching delivery through the
 *  stage machine is not what is under test. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { createDb } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function send(method: 'POST' | 'PATCH', url: string, bearer: string, body: unknown = {}) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body as Record<string, unknown>,
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let seq = 0

async function deliveredJob(): Promise<string> {
  const id = ulid()
  const code = `J1${String(++seq).padStart(6, '0')}`
  await rows(sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Once Fixture', 'Toyota Hilux', 'general', 'in_progress', 'delivery')
  `)
  return id
}

function invoiceBody(jobCardId: string) {
  return {
    jobCardId,
    customerName: 'Once Customer',
    dueDate: '2031-12-31',
    lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
  }
}

async function liveInvoicesFor(jobCardId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from invoices where job_card_id = ${jobCardId} and deleted_at is null and status not in ('cancelled', 'credited')`,
  )
  return Number(row?.n ?? 0)
}

describe('one live invoice per job card: the routes', () => {
  it('refuses a second invoice for the same job, naming the first, and writes nothing', async () => {
    const accountant = await harness.token('accountant')
    const job = await deliveredJob()

    const first = await send('POST', '/invoices', accountant, invoiceBody(job))
    expect(first.statusCode, first.body).toBe(201)
    const firstCode = (first.json() as { id: string }).id

    const second = await send('POST', '/invoices', accountant, invoiceBody(job))
    expect(second.statusCode, second.body).toBe(409)
    const error = (second.json() as { error: { code: string; message: string; messages?: { en: string; ar: string } } }).error
    expect(error.code).toBe('conflict')
    expect(error.message).toContain(firstCode)
    expect(error.messages?.ar).toContain(firstCode)
    expect(await liveInvoicesFor(job)).toBe(1)
  })

  it('releases the job once the holding draft is cancelled', async () => {
    const accountant = await harness.token('accountant')
    const job = await deliveredJob()
    const first = await send('POST', '/invoices', accountant, invoiceBody(job))
    expect(first.statusCode, first.body).toBe(201)
    const firstCode = (first.json() as { id: string }).id

    const cancelled = await send('PATCH', `/invoices/${firstCode}`, accountant, { status: 'cancelled' })
    expect(cancelled.statusCode, cancelled.body).toBe(200)

    const again = await send('POST', '/invoices', accountant, invoiceBody(job))
    expect(again.statusCode, again.body).toBe(201)
    expect(await liveInvoicesFor(job)).toBe(1)
  })

  it('refuses an approved estimate for a job another invoice already bills', async () => {
    const advisor = await harness.token('advisor')
    const accountant = await harness.token('accountant')
    const job = await deliveredJob()

    const byHand = await send('POST', '/invoices', accountant, invoiceBody(job))
    expect(byHand.statusCode, byHand.body).toBe(201)
    const handCode = (byHand.json() as { id: string }).id

    const created = await send('POST', '/estimates', advisor, {
      jobCardId: job,
      customerName: 'Once Customer',
      vehicleLabel: 'Toyota Hilux 2023',
      lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const estimate = created.json() as { _id: string; id: string }
    expect((await send('PATCH', `/estimates/${estimate._id}`, advisor, { status: 'sent' })).statusCode).toBe(200)
    const approved = await send('POST', `/estimates/${estimate._id}/approve`, await harness.token('owner'), {})
    expect(approved.statusCode, approved.body).toBe(200)

    const res = await send('POST', `/estimates/${estimate.id}/invoice`, accountant, { dueDate: '2031-12-31' })
    expect(res.statusCode, res.body).toBe(409)
    expect((res.json() as { error: { message: string } }).error.message).toContain(handCode)
    const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from invoices where estimate_id = ${estimate._id}`)
    expect(Number(row?.n)).toBe(0)
  })

  it('leaves invoices with no job card unaffected', async () => {
    const accountant = await harness.token('accountant')
    const body = { customerName: 'Parts sale', dueDate: '2031-12-31', lines: [{ description: 'Filter', kind: 'part', qty: 1, unitPriceHalalas: 5_000 }] }
    expect((await send('POST', '/invoices', accountant, body)).statusCode).toBe(201)
    expect((await send('POST', '/invoices', accountant, body)).statusCode).toBe(201)
  })
})

describe('one live invoice per job card: the index', () => {
  async function insertInvoice(jobCardId: string, status: string): Promise<void> {
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`IDX-${++seq}`}, 'Index', ${jobCardId}, '2031-12-31', ${status})
    `)
  }

  it('refuses a second live invoice even when the routes are bypassed', async () => {
    const job = await deliveredJob()
    await insertInvoice(job, 'unpaid')
    const refused = await insertInvoice(job, 'draft').then(
      () => null,
      (error: { cause?: { code?: string; constraint_name?: string } }) => error.cause,
    )
    expect(refused).toMatchObject({ code: '23505', constraint_name: 'invoices_org_job_card_id_idx' })
  })

  it('lets cancelled and credited invoices sit beside the live one', async () => {
    const job = await deliveredJob()
    await insertInvoice(job, 'cancelled')
    await insertInvoice(job, 'credited')
    await insertInvoice(job, 'cancelled')
    await insertInvoice(job, 'unpaid')
    expect(await liveInvoicesFor(job)).toBe(1)
  })
})

describe('migration 0184 on duplicates that predate the rule', () => {
  const migration = readFileSync(
    fileURLToPath(new URL('../drizzle/0184_invoice_one_live_per_job_card.sql', import.meta.url)),
    'utf8',
  )
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean)

  it('cancels a duplicate draft, flags an issued duplicate, audits both and deletes nothing', async () => {
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    const rollback = new Error('rollback')
    try {
      await admin.db
        .transaction(async (tx) => {
          /* The state before 0184: no index, duplicates already written. */
          await tx.execute(sql`drop index invoices_org_job_card_id_idx`)
          const jobA = ulid()
          const jobB = ulid()
          for (const [id, code] of [[jobA, 'MIG-A'], [jobB, 'MIG-B']] as const) {
            await tx.execute(sql`
              insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
              values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Migration Fixture', 'GMC Yukon', 'general', 'in_progress', 'delivery')
            `)
          }
          const ids = { a1: ulid(), a2: ulid(), b1: ulid(), b2: ulid() }
          const invoice = (id: string, code: string, job: string, status: string, issuedAt: string | null, createdAt: string) => tx.execute(sql`
            insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status, issued_at, created_at, total_halalas)
            values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Migration', ${job}, '2031-12-31', ${status},
                    ${issuedAt}, ${createdAt}, 11_500)
          `)
          /* Job A: an issued invoice and a later draft for the same job. */
          await invoice(ids.a1, 'MIG-INV-0004', jobA, 'unpaid', '2026-12-01T09:00:00Z', '2026-12-01T08:00:00Z')
          await invoice(ids.a2, 'MIG-INV-0005', jobA, 'draft', null, '2026-12-02T08:00:00Z')
          /* Job B: two issued invoices — neither may be changed by a migration. */
          await invoice(ids.b1, 'MIG-INV-0006', jobB, 'paid', '2026-12-03T09:00:00Z', '2026-12-03T08:00:00Z')
          await invoice(ids.b2, 'MIG-INV-0007', jobB, 'unpaid', '2026-12-04T09:00:00Z', '2026-12-04T08:00:00Z')

          for (const statement of migration) await tx.execute(sql.raw(statement))

          const after = (await tx.execute(sql`
            select id, status, job_card_duplicate_of, notes, deleted_at
              from invoices where id in (${ids.a1}, ${ids.a2}, ${ids.b1}, ${ids.b2})
          `)) as unknown as { id: string; status: string; job_card_duplicate_of: string | null; notes: string | null; deleted_at: Date | null }[]
          const byId = new Map(after.map((row) => [row.id, row]))
          expect(after).toHaveLength(4)
          expect(after.every((row) => row.deleted_at === null)).toBe(true)

          expect(byId.get(ids.a1)).toMatchObject({ status: 'unpaid', job_card_duplicate_of: null })
          expect(byId.get(ids.a2)).toMatchObject({ status: 'cancelled', job_card_duplicate_of: null })
          expect(byId.get(ids.a2)?.notes).toContain('MIG-INV-0004')

          expect(byId.get(ids.b1)).toMatchObject({ status: 'paid', job_card_duplicate_of: null })
          expect(byId.get(ids.b2)).toMatchObject({ status: 'unpaid', job_card_duplicate_of: ids.b1 })

          const audit = (await tx.execute(sql`
            select entity_id, action, reason from audit_log
             where entity = 'invoice' and entity_id in (${ids.a2}, ${ids.b2}) and reason like '%migration 0184%'
          `)) as unknown as { entity_id: string; action: string; reason: string }[]
          expect(audit.map((row) => row.entity_id).sort()).toEqual([ids.a2, ids.b2].sort())

          /* The index is back, and holds from here on. */
          await expect(
            tx.transaction(async (inner) => {
              await inner.execute(sql`
                insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status)
                values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'MIG-INV-0008', 'Migration', ${jobA}, '2031-12-31', 'draft')
              `)
            }),
          ).rejects.toThrow()

          throw rollback
        })
        .catch((error: unknown) => {
          if (error !== rollback) throw error
        })
    } finally {
      await admin.client.end()
    }
  })
})

describe('customer spend follows paid, non-cancelled invoices', () => {
  async function newCustomer(): Promise<string> {
    const id = ulid()
    await rows(sql`
      insert into customers (id, org_id, branch_id, name, phone, type)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`Spend ${++seq}`}, ${`+9665${String(seq).padStart(8, '0')}`}, 'individual')
    `)
    return id
  }
  async function spent(customerId: string): Promise<number> {
    const [row] = await rows<{ v: string }>(sql`select total_spent_halalas::text as v from customers where id = ${customerId}`)
    return Number(row?.v)
  }

  it('adds payments, skips drafts and cancelled invoices, and follows deletes', async () => {
    const customer = await newCustomer()
    expect(await spent(customer)).toBe(0)

    const paidId = ulid()
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${paidId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${customer}, 'Spend', '2031-12-31', 'unpaid', 50_000, 0)
    `)
    expect(await spent(customer)).toBe(0)

    await rows(sql`update invoices set status = 'partial', paid_halalas = 20_000 where id = ${paidId}`)
    expect(await spent(customer)).toBe(20_000)
    await rows(sql`update invoices set status = 'paid', paid_halalas = 50_000 where id = ${paidId}`)
    expect(await spent(customer)).toBe(50_000)

    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${customer}, 'Spend', '2031-12-31', 'cancelled', 9_000, 9_000),
             (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${customer}, 'Spend', '2031-12-31', 'draft', 7_000, 0)
    `)
    expect(await spent(customer)).toBe(50_000)

    await rows(sql`update invoices set deleted_at = now() where id = ${paidId}`)
    expect(await spent(customer)).toBe(0)
  })

  it('counts a paid invoice credited in full once, not again beside its reissue', async () => {
    const customer = await newCustomer()
    const original = ulid()
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${original}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${customer}, 'Spend', '2031-12-31', 'paid', 100_000, 100_000)
    `)
    expect(await spent(customer)).toBe(100_000)
    /* Credited in full after payment: the credit is refundable, not applied. */
    await rows(sql`update invoices set credited_halalas = 100_000 where id = ${original}`)
    expect(await spent(customer)).toBe(0)
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${customer}, 'Spend', '2031-12-31', 'paid', 100_000, 100_000)
    `)
    expect(await spent(customer)).toBe(100_000)
  })

  it('never writes spend to a customer of another org', async () => {
    const neighbour = ulid()
    await rows(sql`
      insert into customers (id, org_id, branch_id, name, phone, type, total_spent_halalas)
      values (${neighbour}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'Other org', ${`+9665${String(++seq).padStart(8, '0')}`}, 'individual', 0)
    `)
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${neighbour}, 'Spend', '2031-12-31', 'paid', 40_000, 40_000)
    `)
    expect(await spent(neighbour)).toBe(0)
  })

  it('moves spend with the invoice when its customer changes', async () => {
    const from = await newCustomer()
    const to = await newCustomer()
    const id = ulid()
    await rows(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, total_halalas, paid_halalas)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SP-${++seq}`}, ${from}, 'Spend', '2031-12-31', 'paid', 30_000, 30_000)
    `)
    expect(await spent(from)).toBe(30_000)
    await rows(sql`update invoices set customer_id = ${to} where id = ${id}`)
    expect(await spent(from)).toBe(0)
    expect(await spent(to)).toBe(30_000)
  })
})
