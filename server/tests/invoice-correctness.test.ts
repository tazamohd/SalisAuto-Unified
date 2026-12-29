/** Finance and invoice correctness (FI2, FI5, FI6, FI14, RAC4).
 *
 *  Staging showed a ledger revenue of 600 against sales of 500: one job card had
 *  been billed twice before one-live-invoice-per-job existed (`drizzle/0184`),
 *  and the issued copy was flagged and left for a credit note. Pinned here:
 *
 *  - that state, rebuilt, and the owner-approved correction of
 *    `docs/finance/duplicate-invoice-correction.md` run through the API until
 *    revenue, receivables and output VAT come to the real sales, with no posted
 *    record rewritten;
 *  - the duplicate is reported to staff, still holds its job, and an ordinary
 *    credit note releases it;
 *  - a due date before the invoice date is refused on every way in;
 *  - an invoice row says itself whether it is late, by the one rule;
 *  - a hand-made journal entry that would leave a bank or cash account below
 *    zero is asked about, and the answer is audited. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { workshopToday } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

/** 100 SAR of work: 115 with VAT, the staging duplicate's amount. */
const NET = 100_00
const VAT = 15_00
const GROSS = NET + VAT
const FAR = '2031-12-31'

let harness: Harness
let accountant: string
let owner: string

beforeAll(async () => {
  harness = await startHarness()
  accountant = await harness.token('accountant')
  owner = await harness.token('owner')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown): Promise<{ status: number; body: any }> {
  const res = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
  return { status: res.statusCode, body: res.json() }
}

async function ok(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  const res = await call(method, url, bearer, body)
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300)
  return res.body
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

function dayFromToday(days: number): string {
  const date = new Date(`${workshopToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

let seq = 0
async function deliveredJob(): Promise<string> {
  const id = ulid()
  await rows(sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JC${String(++seq).padStart(6, '0')}`}, 'Correctness Fixture', 'Toyota Hilux', 'general', 'in_progress', 'delivery')`)
  return id
}

const invoiceBody = (over: Record<string, unknown> = {}) => ({
  customerName: 'Correctness Customer',
  dueDate: FAR,
  lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: NET }],
  ...over,
})

interface Wire {
  _id: string
  id: string
  status: string
  overdue: boolean
  duplicateOf: string | null
  balanceHalalas: number
}

async function issued(over: Record<string, unknown> = {}): Promise<Wire> {
  const draft = await ok('POST', '/invoices', accountant, invoiceBody(over))
  return ok('POST', `/invoices/${draft._id}/issue`, owner)
}

/** Two issued invoices for one job, the second flagged as `drizzle/0184` left
 *  it. The routes refuse to make this, so the link is written underneath them;
 *  the invoice itself is issued, and posted, by the product. */
async function billedTwice(): Promise<{ job: string; kept: Wire; duplicate: Wire }> {
  const job = await deliveredJob()
  const kept = await issued({ jobCardId: job })
  const draft = await ok('POST', '/invoices', accountant, invoiceBody())
  await rows(sql`update invoices set job_card_id = ${job}, job_card_duplicate_of = ${kept._id} where id = ${draft._id}`)
  const duplicate = await ok('POST', `/invoices/${draft._id}/issue`, owner)
  return { job, kept, duplicate }
}

/** The correction, as the procedure gives it: a full credit note, then issue. */
async function creditInFull(invoiceId: string) {
  const note = await ok('POST', `/invoices/${invoiceId}/credit-notes`, accountant, {
    reasonCode: 'cancellation',
    reason: 'Duplicate of another invoice for the same job card. Owner approved.',
  })
  return ok('POST', `/credit-notes/${note._id}/issue`, owner)
}

interface Books {
  revenue: number
  receivable: number
  vatOutput: number
  bank: number
}

/** The ledger as posted, read from the entries rather than a report. */
async function books(): Promise<Books> {
  const [row] = await rows<Record<keyof Books, string>>(sql`
    select
      coalesce(sum(l.credit_halalas - l.debit_halalas) filter (where a.type = 'Revenue'), 0)              as "revenue",
      coalesce(sum(l.debit_halalas - l.credit_halalas) filter (where a.account_type = 'asset_receivable'), 0) as "receivable",
      coalesce(sum(l.credit_halalas - l.debit_halalas) filter (where a.code = '2100'), 0)                 as "vatOutput",
      coalesce(sum(l.debit_halalas - l.credit_halalas) filter (where a.code = '1010'), 0)                 as "bank"
    from journal_lines l
    join journal_entries e on e.id = l.journal_entry_id and e.status = 'posted'
    join chart_of_accounts a on a.id = l.account_id
    where l.org_id = ${SEED.orgId}`)
  return {
    revenue: Number(row!.revenue),
    receivable: Number(row!.receivable),
    vatOutput: Number(row!.vatOutput),
    bank: Number(row!.bank),
  }
}

const change = (from: Books, to: Books): Books => ({
  revenue: to.revenue - from.revenue,
  receivable: to.receivable - from.receivable,
  vatOutput: to.vatOutput - from.vatOutput,
  bank: to.bank - from.bank,
})

describe('ledger revenue against actual sales', () => {
  it('reads 600 for 500 of sales while a duplicate is live, and 500 after the approved credit note', async () => {
    const start = await books()
    const before = await ok('GET', '/invoices/summary', accountant)

    /* Five jobs at 100 each, the last of them billed twice. */
    for (let i = 0; i < 4; i += 1) await issued({ jobCardId: await deliveredJob() })
    const { duplicate, kept } = await billedTwice()
    expect(change(start, await books())).toEqual({ revenue: 600_00, receivable: 690_00, vatOutput: 90_00, bank: 0 })

    const snapshot = () =>
      rows(sql`
        select e.id, e.code, e.status, e.debit_halalas, e.credit_halalas, l.id as line, l.account_code,
               l.debit_halalas as dr, l.credit_halalas as cr
          from journal_entries e join journal_lines l on l.journal_entry_id = e.id
         where e.source = 'invoice' and e.source_id in (${duplicate._id}, ${kept._id})
         order by l.id`)
    const posted = await snapshot()

    await creditInFull(duplicate._id)

    expect(change(start, await books())).toEqual({ revenue: 500_00, receivable: 575_00, vatOutput: 75_00, bank: 0 })
    /* The correction is a new entry; what was posted stands as it was. */
    expect(await snapshot()).toEqual(posted)

    /* And the documents say the same as the ledger: invoiced, net of credits. */
    const after = await ok('GET', '/invoices/summary', accountant)
    const invoiced = after.invoicedHalalas - before.invoicedHalalas
    const credited = after.creditedHalalas - before.creditedHalalas
    expect(invoiced - credited).toBe(500_00 + 75_00)
    expect(await ok('GET', `/invoices/${duplicate._id}`, accountant)).toMatchObject({
      status: 'credited',
      balanceHalalas: 0,
      duplicateOf: null,
    })
    expect(await ok('GET', `/invoices/${kept._id}`, accountant)).toMatchObject({ status: 'unpaid', balanceHalalas: GROSS })
  })

  it('takes a partial credit off revenue without touching the rest', async () => {
    const start = await books()
    const invoice = await issued({
      lines: [{ description: 'Oil', kind: 'part', qty: 4, unitPriceHalalas: 25_00 }],
    })
    const { rows: lines } = await ok('GET', `/invoices/${invoice._id}/lines`, accountant)
    const note = await ok('POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      reasonCode: 'returned',
      reason: 'One can returned',
      lines: [{ invoiceLineId: lines[0]._id, qty: 1 }],
    })
    await ok('POST', `/credit-notes/${note._id}/issue`, owner)
    expect(change(start, await books())).toEqual({ revenue: 75_00, receivable: 86_25, vatOutput: 11_25, bank: 0 })
  })
})

describe('duplicate invoices that predate the rule', () => {
  it('reports the duplicate to staff, on the list and by itself, and not to the kept invoice', async () => {
    const { kept, duplicate } = await billedTwice()
    expect(duplicate.duplicateOf).toBe(kept.id)
    expect(kept.duplicateOf).toBeNull()
    const { rows: list } = (await ok('GET', '/invoices?pageSize=200&sort=createdAt:desc', accountant)) as { rows: Wire[] }
    expect(list.find((row) => row._id === duplicate._id)?.duplicateOf).toBe(kept.id)
  })

  it('refuses a third invoice, and keeps refusing while either of the two is live', async () => {
    const { job, kept, duplicate } = await billedTwice()
    const third = await call('POST', '/invoices', accountant, invoiceBody({ jobCardId: job }))
    expect(third.status).toBe(409)
    expect(third.body.error.message).toContain(kept.id)

    /* The wrong one credited first: the duplicate still bills the job. */
    await creditInFull(kept._id)
    const still = await call('POST', '/invoices', accountant, invoiceBody({ jobCardId: job }))
    expect(still.status, JSON.stringify(still.body)).toBe(409)
    expect(still.body.error.message).toContain(duplicate.id)
    expect(still.body.error.messages.ar).toContain(duplicate.id)
    /* It repeats nothing now: it is the job's only bill. */
    expect((await ok('GET', `/invoices/${duplicate._id}`, accountant)).duplicateOf).toBeNull()

    await creditInFull(duplicate._id)
    await ok('POST', '/invoices', accountant, invoiceBody({ jobCardId: job }))
  })

  it('lets one of several simultaneous invoices for a job through', async () => {
    const job = await deliveredJob()
    const tries = await Promise.all([1, 2, 3, 4].map(() => call('POST', '/invoices', accountant, invoiceBody({ jobCardId: job }))))
    expect(tries.map((t) => t.status).sort()).toEqual([201, 409, 409, 409])
  })
})

describe('the due date', () => {
  const refused = (res: { status: number; body: { error: Record<string, unknown> } }) => {
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    expect(res.body.error).toMatchObject({ code: 'rule_violated', field: 'dueDate' })
    expect((res.body.error.messages as { ar: string }).ar).toMatch(/تاريخ الاستحقاق/)
  }
  const yesterday = () => dayFromToday(-1)

  it('may be today, and may not be earlier, when an invoice is raised', async () => {
    refused(await call('POST', '/invoices', accountant, invoiceBody({ dueDate: yesterday() })))
    await ok('POST', '/invoices', accountant, invoiceBody({ dueDate: dayFromToday(0) }))
  })

  it('is held to the same rule on an invoice raised from an estimate', async () => {
    const job = await deliveredJob()
    const estimate = await ok('POST', '/estimates', await harness.token('advisor'), {
      jobCardId: job,
      customerName: 'Correctness Customer',
      vehicleLabel: 'Toyota Hilux',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: NET }],
    })
    await rows(sql`update estimates set status = 'approved' where id = ${estimate._id}`)
    refused(await call('POST', `/estimates/${estimate._id}/invoice`, accountant, { dueDate: yesterday() }))
    await ok('POST', `/estimates/${estimate._id}/invoice`, accountant, { dueDate: dayFromToday(0) })
  })

  it('refuses to issue a draft that has gone past it, until the date is changed', async () => {
    const draft = await ok('POST', '/invoices', accountant, invoiceBody())
    await rows(sql`update invoices set due_date = ${yesterday()} where id = ${draft._id}`)
    const start = await books()
    refused(await call('POST', `/invoices/${draft._id}/issue`, owner))
    expect(change(start, await books()).revenue).toBe(0)

    refused(await call('PATCH', `/invoices/${draft._id}`, accountant, { dueDate: dayFromToday(-3) }))
    await ok('PATCH', `/invoices/${draft._id}`, accountant, { dueDate: dayFromToday(7) })
    await ok('POST', `/invoices/${draft._id}/issue`, owner)
  })

  it('does not stop a stale draft from being cancelled or annotated', async () => {
    const draft = await ok('POST', '/invoices', accountant, invoiceBody())
    await rows(sql`update invoices set due_date = ${yesterday()} where id = ${draft._id}`)
    await ok('PATCH', `/invoices/${draft._id}`, accountant, { notes: 'Customer did not return', dueDate: yesterday() })
    await ok('PATCH', `/invoices/${draft._id}`, accountant, { status: 'cancelled' })
  })
})

describe('overdue on the invoice row', () => {
  it('is the date rule, not the stored status, on the list, the record and the summary alike', async () => {
    const late = await issued({ customerName: 'Late Customer' })
    const dueToday = await issued({ customerName: 'Due Today Customer', dueDate: dayFromToday(0) })
    const before = await ok('GET', '/invoices/summary', accountant)
    await rows(sql`update invoices set due_date = ${dayFromToday(-1)} where id = ${late._id}`)

    expect(await ok('GET', `/invoices/${late._id}`, accountant)).toMatchObject({ status: 'unpaid', overdue: true })
    expect(await ok('GET', `/invoices/${dueToday._id}`, accountant)).toMatchObject({ status: 'unpaid', overdue: false })

    const { rows: list } = (await ok('GET', '/invoices?pageSize=200', accountant)) as { rows: Wire[] }
    const after = await ok('GET', '/invoices/summary', accountant)
    expect(after.overdueCount).toBe(before.overdueCount + 1)
    expect(list.filter((row) => row.overdue).length).toBe(after.overdueCount)

    /* Credited, it is nobody's debt and so nobody's late payment. */
    await creditInFull(late._id)
    expect(await ok('GET', `/invoices/${late._id}`, accountant)).toMatchObject({ status: 'credited', overdue: false })
  })

  it('judges each organization on its own day, on a page that holds several', async () => {
    /* A platform operator reads every tenant's invoices together. Midway and
     * Kiritimati are never on the same date, so an invoice due on the earlier of
     * the two is late in one organization and not in the other. */
    const zones = [
      { org: SEED.orgId, branch: SEED.mainBranchId, zone: 'Pacific/Midway' },
      { org: SEED.otherOrgId, branch: SEED.otherBranchId, zone: 'Pacific/Kiritimati' },
    ]
    const due = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Midway' }).format(new Date())
    const ids: string[] = []
    try {
      for (const { org, branch, zone } of zones) {
        const draft = await ok('POST', '/invoices', await harness.token('accountant', { orgId: org, branchId: branch }), invoiceBody())
        ids.push(draft._id)
        await rows(sql`update invoices set due_date = ${due}, status = 'unpaid' where id = ${draft._id}`)
        await rows(sql`update org_settings set timezone = ${zone} where org_id = ${org} and branch_id is null and deleted_at is null`)
        await rows(sql`
          insert into org_settings (id, org_id, timezone) select ${ulid()}, ${org}, ${zone}
           where not exists (select 1 from org_settings where org_id = ${org} and branch_id is null and deleted_at is null)`)
      }
      const page = (await ok('GET', '/invoices?pageSize=200&sort=createdAt:desc', await harness.token('superadmin'))) as { rows: Wire[] }
      const lateness = ids.map((id) => page.rows.find((row) => row._id === id)?.overdue)
      expect(lateness).toEqual([false, true])
    } finally {
      for (const { org } of zones) {
        await rows(sql`update org_settings set timezone = null where org_id = ${org} and branch_id is null`)
      }
    }
  })

  it('tells a customer that their own invoice is late, and not that it repeats another', async () => {
    const customer = await ok('POST', '/customers', owner, { name: 'Billed Twice', phone: '+966500000558' })
    const { duplicate, job } = await billedTwice()
    await rows(sql`update invoices set customer_id = ${customer._id}, due_date = ${dayFromToday(-1)} where id = ${duplicate._id}`)
    const own = await ok('GET', '/invoices', await harness.token('customer', { customerId: customer._id }))
    expect(own.rows).toHaveLength(1)
    expect(own.rows[0]).toMatchObject({ id: duplicate.id, overdue: true, duplicateOf: null })

    /* The same answer on the card that follows their car. */
    await rows(sql`update job_cards set customer_id = ${customer._id} where id = ${job}`)
    const work = await ok('GET', '/customer-app/work', await harness.token('customer', { customerId: customer._id }))
    expect(work.cards[0].invoices).toEqual([expect.objectContaining({ code: duplicate.id, status: 'unpaid', overdue: true })])
  })
})

describe('a hand-made entry that overdraws a bank or cash account', () => {
  const entry = (amount: number, over: Record<string, unknown> = {}) => ({
    entryDate: workshopToday(),
    narration: 'Audit adjustment',
    lines: [
      { accountCode: '6000', debitHalalas: amount },
      { accountCode: '1010', creditHalalas: amount },
    ],
    ...over,
  })
  const bankBalance = async () => {
    const [row] = await rows<{ b: string }>(
      sql`select balance_halalas as b from chart_of_accounts where org_id = ${SEED.orgId} and code = '1010' and deleted_at is null`,
    )
    return Number(row!.b)
  }

  it('is refused with the account and the balance, posts nothing, then goes through when confirmed and is audited', async () => {
    const opening = await bankBalance()
    const amount = Math.max(opening, 0) + 100_00
    const start = await books()
    const asked = await call('POST', '/accounting/journal-entries', accountant, entry(amount))
    expect(asked.status, JSON.stringify(asked.body)).toBe(422)
    expect(asked.body.error).toMatchObject({ field: 'acknowledgeNegativeBalance' })
    expect(asked.body.error.message).toContain('1010')
    expect(asked.body.error.messages.ar).toContain('1010')
    expect(change(start, await books()).bank).toBe(0)

    const posted = await ok('POST', '/accounting/journal-entries', accountant, entry(amount, { acknowledgeNegativeBalance: true }))
    expect(await bankBalance()).toBeLessThan(0)
    const [audit] = await rows<{ after: { acknowledgedNegativeBalances?: unknown[] } }>(
      sql`select after from audit_log where entity = 'journal_entry' and entity_id = ${posted._id} and action = 'create'`,
    )
    expect(audit?.after.acknowledgedNegativeBalances).toEqual([
      { accountCode: '1010', balanceHalalas: await bankBalance() },
    ])

    /* Reversing it puts the money back: nothing to ask, though it was negative. */
    await ok('POST', `/accounting/journal-entries/${posted._id}/reverse`, owner, { reason: 'Audit adjustment withdrawn' })
    expect(await bankBalance()).toBe(opening)
  })

  it('does not ask about money coming in, or about an account that is not bank or cash', async () => {
    await ok('POST', '/accounting/journal-entries', accountant, {
      ...entry(0),
      lines: [
        { accountCode: '1010', debitHalalas: 5_00 },
        { accountCode: '2000', creditHalalas: 5_00 },
      ],
    })
  })

  it('asks before a reversal that would overdraw the account', async () => {
    const topUp = Math.max(-(await bankBalance()), 0) + 50_00
    const deposit = await ok('POST', '/accounting/journal-entries', accountant, {
      ...entry(0),
      lines: [
        { accountCode: '1010', debitHalalas: topUp },
        { accountCode: '2000', creditHalalas: topUp },
      ],
    })
    await ok('POST', '/accounting/journal-entries', accountant, entry(await bankBalance()))
    const url = `/accounting/journal-entries/${deposit._id}/reverse`
    const asked = await call('POST', url, owner, { reason: 'Deposit never arrived' })
    expect(asked.status, JSON.stringify(asked.body)).toBe(422)
    expect(asked.body.error.field).toBe('acknowledgeNegativeBalance')
    await ok('POST', url, owner, { reason: 'Deposit never arrived', acknowledgeNegativeBalance: true })
  })
})
