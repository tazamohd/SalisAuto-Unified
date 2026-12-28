/** S3-T5 — general-ledger coverage for the events that moved no ledger.
 *
 *  Before this, only invoice issue, payment/receipt and goods receipt posted.
 *  A payroll run, an insurance claim and an expense changed status and left
 *  the ledger where it was. Each event now posts exactly one balanced entry,
 *  and every assertion here reads the ledger back out of PostgreSQL — the claim
 *  is that the books moved, not that a handler returned 200.
 *
 *  The mapping these tests pin is normative in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`.
 *
 *  A note on "the trial balance stays balanced". The seeded trial balance is
 *  *not* balanced — there are no closing entries, so its difference is the
 *  unclosed net income (finance-reports.ts). The honest assertion is
 *  invariance: every event here is balanced, so the difference after the full
 *  flow equals the difference before it.
 *
 *  Periods 2021-01..03 are used so no run collides with the seeded 2026-07.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth'
import { payrollEntryDate } from '../src/accounting/posting'
import { SA_GARAGE_ROLE_ACCOUNTS } from '../src/accounting/templates/sa-garage'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let tbBefore: number

beforeAll(async () => {
  harness = await startHarness()
  tbBefore = await tbDifference(await harness.token('accountant'))
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* ---------------------------------------------------------------- helpers */

function post(url: string, bearer: string, body: unknown = {}) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    payload: body as Record<string, unknown>,
  })
}

function get(url: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

/** Platform-plane reads, so an assertion sees what was written rather than
 *  what a principal may see — see the note in ledger-posting.test.ts on why
 *  `handle.db.execute` alone reads nothing under FORCE RLS. */
async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const result = await tx.execute(statement)
    return result as unknown as T[]
  })
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts
         where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  return Number(row?.balance_halalas ?? 0)
}

async function balances(codes: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const code of codes) out[code] = await accountBalance(code)
  return out
}

interface EntryRow {
  id: string
  entry_date: string
  debit_halalas: string
  credit_halalas: string
}

async function entries(source: string, sourceId: string): Promise<EntryRow[]> {
  return rows<EntryRow>(
    sql`select id, entry_date::text as entry_date, debit_halalas, credit_halalas
          from journal_entries
         where source = ${source} and source_id = ${sourceId} and deleted_at is null`,
  )
}

async function linesOf(entryId: string): Promise<Map<string, { debit: number; credit: number }>> {
  const lines = await rows<{ account_code: string; debit: string; credit: string }>(
    sql`select account_code, sum(debit_halalas) as debit, sum(credit_halalas) as credit
          from journal_lines
         where journal_entry_id = ${entryId} and deleted_at is null
         group by account_code`,
  )
  return new Map(
    lines.map((line) => [line.account_code, { debit: Number(line.debit), credit: Number(line.credit) }]),
  )
}

async function journalCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries where org_id = ${SEED.orgId}`,
  )
  return Number(row?.n ?? 0)
}

async function tbDifference(token: string): Promise<number> {
  const res = await get('/accounting/reports/trial-balance', token)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { totals: { differenceHalalas: number } }).totals.differenceHalalas
}

/** Exactly one live entry for (source, id); header debit = header credit =
 *  the lines' sums; and exactly the expected amount on each named account and
 *  on no other. Returns the entry for date checks. */
async function expectOneBalancedEntry(
  source: string,
  sourceId: string,
  expected: Record<string, { debit?: number; credit?: number }>,
): Promise<EntryRow> {
  const found = await entries(source, sourceId)
  expect(found, `${source} ${sourceId}`).toHaveLength(1)
  const entry = found[0]!
  const lines = await linesOf(entry.id)
  const lineDebit = [...lines.values()].reduce((sum, line) => sum + line.debit, 0)
  const lineCredit = [...lines.values()].reduce((sum, line) => sum + line.credit, 0)
  expect(Number(entry.debit_halalas)).toBe(Number(entry.credit_halalas))
  expect(lineDebit).toBe(Number(entry.debit_halalas))
  expect(lineCredit).toBe(Number(entry.credit_halalas))
  expect([...lines.keys()].sort()).toEqual(Object.keys(expected).sort())
  for (const [code, want] of Object.entries(expected)) {
    expect(lines.get(code), `account ${code}`).toEqual({ debit: want.debit ?? 0, credit: want.credit ?? 0 })
  }
  return entry
}

async function firstEmployeeId(token: string): Promise<string> {
  const res = await get('/employees?pageSize=1', token)
  return (res.json() as { rows: { _id: string }[] }).rows[0]!._id
}

async function draftRun(token: string, period: string): Promise<string> {
  const res = await post('/payroll/runs', token, { period })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function addLine(token: string, runId: string, figures: Record<string, number>): Promise<void> {
  const employeeId = await firstEmployeeId(token)
  const res = await post('/payroll/lines', token, { payrollRunId: runId, employeeId, ...figures })
  expect(res.statusCode, res.body).toBe(201)
}

/* ----------------------------------------------------------- unit: dating */

describe('payrollEntryDate', () => {
  it('is the last day of the period, leap years included', () => {
    expect(payrollEntryDate('2031-01')).toBe('2031-01-31')
    expect(payrollEntryDate('2031-02')).toBe('2031-02-28')
    expect(payrollEntryDate('2032-02')).toBe('2032-02-29')
    expect(payrollEntryDate('2031-12')).toBe('2031-12-31')
  })

  it('falls back to today for a period the contract admits but no calendar has', () => {
    const today = new Date(Date.UTC(2026, 8, 25, 12))
    expect(payrollEntryDate('2026-13', today)).toBe('2026-09-25')
    expect(payrollEntryDate('2026-00', today)).toBe('2026-09-25')
  })
})

/* ---------------------------------------------------------------- payroll */

describe('payroll run post → ledger', () => {
  let runId: string

  it('posts Dr 6100 / Cr 2200 + 2210, dated the period end, provisioning the accounts', async () => {
    const hr = await harness.token('hr')

    const provisioned = await rows<{ code: string }>(
      sql`select code from chart_of_accounts
           where org_id = ${SEED.orgId} and code in ('1150','2150','2200','2210','6100')`,
    )
    expect(provisioned, 'catalogue accounts do not exist before first use').toEqual([])

    runId = await draftRun(hr, '2021-01')
    await addLine(hr, runId, {
      grossHalalas: 800_000,
      allowancesHalalas: 200_000,
      deductionsHalalas: 100_000,
    })

    const posted = await post(`/payroll/runs/${runId}/post`, await harness.token('owner'))
    expect(posted.statusCode, posted.body).toBe(200)
    expect((posted.json() as { status: string }).status).toBe('posted')

    const entry = await expectOneBalancedEntry('payroll_run', runId, {
      '6100': { debit: 1_000_000 },
      '2200': { credit: 900_000 },
      '2210': { credit: 100_000 },
    })
    expect(entry.entry_date).toBe('2021-01-31')

    /* Opened at zero, moved only by this posting. */
    expect(await balances(['6100', '2200', '2210'])).toEqual({
      '6100': 1_000_000,
      '2200': 900_000,
      '2210': 100_000,
    })

    const [account] = await rows<{ type: string; branch_id: string | null; name: string }>(
      sql`select type, branch_id, name from chart_of_accounts
           where org_id = ${SEED.orgId} and code = '2200'`,
    )
    expect(account).toEqual({ type: 'Liabilities', branch_id: null, name: 'Salaries Payable' })
    expect(SA_GARAGE_ROLE_ACCOUNTS.salariesPayable).toBe('2200')
  })

  it('never posts a run twice — the 409, and behind it the source check', async () => {
    const again = await post(`/payroll/runs/${runId}/post`, await harness.token('owner'))
    expect(again.statusCode).toBe(409)
    expect(await entries('payroll_run', runId)).toHaveLength(1)

    /* Belt: force the run back to draft behind the API's back and post again.
     * The status guard is gone; `postOnce` still finds the entry. A second
     * approver posts, because the first one is now the run's last editor. */
    await rows(sql`update payroll_runs set status = 'draft' where id = ${runId}`)
    const forced = await post(`/payroll/runs/${runId}/post`, await harness.token('owner', { sub: '01JUSERSECONDPERSONXXXXXXX' }))
    expect(forced.statusCode, forced.body).toBe(200)
    expect(await entries('payroll_run', runId)).toHaveLength(1)
    expect(await accountBalance('6100')).toBe(1_000_000)
  })

  it('posts an empty run without a journal entry', async () => {
    const hr = await harness.token('hr')
    const emptyId = await draftRun(hr, '2021-02')
    const posted = await post(`/payroll/runs/${emptyId}/post`, await harness.token('owner'))
    expect(posted.statusCode, posted.body).toBe(200)
    expect((posted.json() as { status: string }).status).toBe('posted')
    expect(await entries('payroll_run', emptyId)).toHaveLength(0)
  })

  it('refuses a run whose deductions exceed its pay, and leaves it a draft', async () => {
    const hr = await harness.token('hr')
    const negativeId = await draftRun(hr, '2021-03')
    await addLine(hr, negativeId, { grossHalalas: 100, deductionsHalalas: 500 })
    const posted = await post(`/payroll/runs/${negativeId}/post`, await harness.token('owner'))
    expect(posted.statusCode, posted.body).toBe(422)
    const [run] = await rows<{ status: string }>(
      sql`select status from payroll_runs where id = ${negativeId}`,
    )
    expect(run?.status).toBe('draft')
    expect(await entries('payroll_run', negativeId)).toHaveLength(0)
  })
})

/* ------------------------------------------------------- insurance claims */

describe('insurance claim approve / pay → ledger', () => {
  async function firstPolicyId(token: string): Promise<string> {
    const res = await get('/insurance-policies?pageSize=1', token)
    return (res.json() as { rows: { _id: string }[] }).rows[0]!._id
  }

  it('approval raises 1150/2150; settlement moves it into cash; replays post nothing', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const start = await balances(['1000', '1150', '2150'])

    const submitted = await post('/insurance-claims', accountant, {
      policyId: await firstPolicyId(accountant),
      amountClaimedHalalas: 700_000,
      incidentDate: '2026-07-15',
      description: 'Front bumper and headlamp.',
    })
    expect(submitted.statusCode, submitted.body).toBe(201)
    const claimId = (submitted.json() as { _id: string })._id
    /* A submission is a request, not a receivable. */
    expect(await entries('insurance_claim_approval', claimId)).toHaveLength(0)

    const approved = await post(`/insurance-claims/${claimId}/approve`, owner, {
      approvedAmountHalalas: 600_000,
    })
    expect(approved.statusCode, approved.body).toBe(200)
    await expectOneBalancedEntry('insurance_claim_approval', claimId, {
      '1150': { debit: 600_000 },
      '2150': { credit: 600_000 },
    })

    const paid = await post(`/insurance-claims/${claimId}/pay`, accountant)
    expect(paid.statusCode, paid.body).toBe(200)
    await expectOneBalancedEntry('insurance_claim_settlement', claimId, {
      '1000': { debit: 600_000 },
      '1150': { credit: 600_000 },
    })
    /* The pay's catch-up found the approval entry and did nothing. */
    expect(await entries('insurance_claim_approval', claimId)).toHaveLength(1)

    expect(await balances(['1000', '1150', '2150'])).toEqual({
      '1000': start['1000']! + 600_000,
      '1150': start['1150']!,
      '2150': start['2150']! + 600_000,
    })

    expect((await post(`/insurance-claims/${claimId}/pay`, accountant)).statusCode).toBe(409)
    /* Paying again repeats the state the claim is already in (409); approving a
     * paid claim is a move backwards the claim lifecycle forbids (422
     * rule_violated on status). Neither may post. */
    expect((await post(`/insurance-claims/${claimId}/approve`, owner, {})).statusCode).toBe(422)
    expect(await entries('insurance_claim_approval', claimId)).toHaveLength(1)
    expect(await entries('insurance_claim_settlement', claimId)).toHaveLength(1)

    /* The ledger added no audit rows of its own to the claim's history. */
    const audits = await rows<{ action: string }>(
      sql`select action from audit_log
           where org_id = ${SEED.orgId} and entity = 'insurance_claim' and entity_id = ${claimId}
           order by ts`,
    )
    expect(audits.map((a) => a.action)).toEqual(['create', 'approve', 'transition'])
  })

  it('settling a claim approved before approvals posted recognises it first (catch-up)', async () => {
    const accountant = await harness.token('accountant')
    const [seeded] = await rows<{ id: string; amount_approved_halalas: string }>(
      sql`select id, amount_approved_halalas from insurance_claims
           where org_id = ${SEED.orgId} and status = 'approved' and deleted_at is null
           order by claim_number limit 1`,
    )
    expect(seeded, 'the seed carries an approved, unposted claim').toBeDefined()
    const claimId = seeded!.id
    const amount = Number(seeded!.amount_approved_halalas)
    expect(amount).toBe(1_000_000)
    expect(await entries('insurance_claim_approval', claimId)).toHaveLength(0)
    const start = await balances(['1000', '1150', '2150'])

    const paid = await post(`/insurance-claims/${claimId}/pay`, accountant)
    expect(paid.statusCode, paid.body).toBe(200)

    await expectOneBalancedEntry('insurance_claim_approval', claimId, {
      '1150': { debit: amount },
      '2150': { credit: amount },
    })
    await expectOneBalancedEntry('insurance_claim_settlement', claimId, {
      '1000': { debit: amount },
      '1150': { credit: amount },
    })
    expect(await balances(['1000', '1150', '2150'])).toEqual({
      '1000': start['1000']! + amount,
      '1150': start['1150']!,
      '2150': start['2150']! + amount,
    })
  })
})

/* --------------------------------------------------------------- expenses */

async function expenseId(code: string): Promise<string> {
  const [row] = await rows<{ id: string }>(
    sql`select id from expenses where org_id = ${SEED.orgId} and code = ${code}`,
  )
  return row!.id
}

describe('expense approve / pay → ledger', () => {
  it('approval posts Dr 6000 / Cr 2000 on the expense date; payment clears AP from cash', async () => {
    const accountant = await harness.token('accountant')
    const id = await expenseId('EXP-0044')
    const start = await balances(['1000', '2000', '6000'])

    /* Pending: it cannot be paid before it is approved. */
    expect((await post('/accounting/expenses/EXP-0044/pay', accountant)).statusCode).toBe(409)
    expect(await entries('expense_payment', id)).toHaveLength(0)

    const approved = await post('/accounting/expenses/EXP-0044/approve', accountant)
    expect(approved.statusCode, approved.body).toBe(200)
    expect((approved.json() as { status: string }).status).toBe('approved')
    const recognised = await expectOneBalancedEntry('expense_approval', id, {
      '6000': { debit: 820_000 },
      '2000': { credit: 820_000 },
    })
    expect(recognised.entry_date).toBe('2026-07-18')

    const paid = await post(`/accounting/expenses/${id}/pay`, accountant)
    expect(paid.statusCode, paid.body).toBe(200)
    expect((paid.json() as { status: string }).status).toBe('paid')
    await expectOneBalancedEntry('expense_payment', id, {
      '2000': { debit: 820_000 },
      '1000': { credit: 820_000 },
    })

    expect(await balances(['1000', '2000', '6000'])).toEqual({
      '1000': start['1000']! - 820_000,
      '2000': start['2000']!,
      '6000': start['6000']! + 820_000,
    })

    expect((await post(`/accounting/expenses/${id}/approve`, accountant)).statusCode).toBe(409)
    expect((await post(`/accounting/expenses/${id}/pay`, accountant)).statusCode).toBe(409)
    expect(await entries('expense_approval', id)).toHaveLength(1)
    expect(await entries('expense_payment', id)).toHaveLength(1)

    const audits = await rows<{ action: string }>(
      sql`select action from audit_log
           where org_id = ${SEED.orgId} and entity = 'expense' and entity_id = ${id}
           order by ts`,
    )
    expect(audits.map((a) => a.action)).toEqual(['approve', 'pay'])
  })

  it('refuses the transitions the lifecycle does not allow, and the roles without the grant', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const hr = await harness.token('hr')
    const count = await journalCount()

    /* A rejected expense can be neither paid nor approved. */
    expect((await post('/accounting/expenses/EXP-0041/pay', accountant)).statusCode).toBe(409)
    expect((await post('/accounting/expenses/EXP-0041/approve', accountant)).statusCode).toBe(409)

    /* hr has no accounting grant; the owner authorises (`a`) but does not
     * operate (`e`), so it may not pay. */
    expect((await post('/accounting/expenses/EXP-0043/approve', hr)).statusCode).toBe(403)
    expect((await post('/accounting/expenses/EXP-0043/pay', owner)).statusCode).toBe(403)
    expect((await post('/accounting/expenses/EXP-9999/approve', accountant)).statusCode).toBe(404)

    expect(await journalCount()).toBe(count)
  })

  it('paying an expense approved before approvals posted recognises it first (catch-up)', async () => {
    const accountant = await harness.token('accountant')
    const id = await expenseId('EXP-0045')
    expect(await entries('expense_approval', id)).toHaveLength(0)
    const start = await balances(['1000', '2000', '6000'])

    const paid = await post('/accounting/expenses/EXP-0045/pay', accountant)
    expect(paid.statusCode, paid.body).toBe(200)

    const recognised = await expectOneBalancedEntry('expense_approval', id, {
      '6000': { debit: 45_000 },
      '2000': { credit: 45_000 },
    })
    expect(recognised.entry_date).toBe('2026-07-20')
    await expectOneBalancedEntry('expense_payment', id, {
      '2000': { debit: 45_000 },
      '1000': { credit: 45_000 },
    })
    expect(await balances(['1000', '2000', '6000'])).toEqual({
      '1000': start['1000']! - 45_000,
      '2000': start['2000']!,
      '6000': start['6000']! + 45_000,
    })
  })
})

/* ------------------------------------------------------------ bank match */

describe('bank statement match → no ledger movement', () => {
  it('reconciles a line, with or without a receipt, and posts nothing', async () => {
    const accountant = await harness.token('accountant')
    const open = await rows<{ id: string }>(
      sql`select id from bank_statements
           where org_id = ${SEED.orgId} and matched = false and deleted_at is null
           order by id limit 2`,
    )
    expect(open.length, 'the seed carries two unmatched statement lines').toBe(2)
    const [receipt] = await rows<{ id: string }>(
      sql`select id from receipts where org_id = ${SEED.orgId} and deleted_at is null limit 1`,
    )
    expect(receipt).toBeDefined()

    const count = await journalCount()
    const cash = await accountBalance('1000')

    const withReceipt = await post(`/bank-statements/${open[0]!.id}/match`, accountant, {
      receiptId: receipt!.id,
    })
    expect(withReceipt.statusCode, withReceipt.body).toBe(200)
    const unlinked = await post(`/bank-statements/${open[1]!.id}/match`, accountant, {})
    expect(unlinked.statusCode, unlinked.body).toBe(200)
    const replay = await post(`/bank-statements/${open[0]!.id}/match`, accountant, {
      receiptId: receipt!.id,
    })
    expect(replay.statusCode).toBe(200)

    expect(await journalCount()).toBe(count)
    expect(await accountBalance('1000')).toBe(cash)
  })
})

/* ------------------------------------------- full flow: the trial balance */

describe('after the full flow', () => {
  it('leaves the trial-balance difference exactly where it started', async () => {
    const accountant = await harness.token('accountant')
    expect(await tbDifference(accountant)).toBe(tbBefore)
  })

  it('every entry the new events posted balances line-for-line', async () => {
    const [totals] = await rows<{ entries: number; unbalanced: number }>(
      sql`select
            count(*)::int as entries,
            count(*) filter (
              where coalesce(l.debit, 0) <> coalesce(l.credit, 0)
                 or coalesce(l.debit, 0) <> e.debit_halalas
                 or e.debit_halalas <> e.credit_halalas
            )::int as unbalanced
          from journal_entries e
          left join lateral (
            select sum(debit_halalas) as debit, sum(credit_halalas) as credit
              from journal_lines where journal_entry_id = e.id and deleted_at is null
          ) l on true
          where e.source in ('payroll_run', 'insurance_claim_approval',
                             'insurance_claim_settlement', 'expense_approval',
                             'expense_payment')
            and e.deleted_at is null`,
    )
    expect(totals!.entries).toBeGreaterThan(0)
    expect(totals!.unbalanced).toBe(0)
  })
})
