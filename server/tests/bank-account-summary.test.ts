/** `GET /accounting/bank-accounts/summary` (F-154) — the per-account
 *  directory, summed in SQL, never over a page of rows. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: postgres.Sql

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1 })
  /* Sweep the seed's own statement lines so the assertions describe the
   * fixture rows only — the seed imports lines the summary would count. */
  await admin`delete from bank_statements where org_id = ${SEED.orgId}`
})

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness.close()
})

async function token(role: RoleId): Promise<string> {
  return harness.token(role, { sub: `01JBANKSUMM${role.toUpperCase().padEnd(15, 'X').slice(0, 15)}` })
}

type HttpResponse = { statusCode: number; body: string; json: () => unknown }

function call(bearer: string): Promise<HttpResponse> {
  return app.inject({
    method: 'GET',
    url: '/api/v1/accounting/bank-accounts/summary',
    headers: { authorization: `Bearer ${bearer}` },
  }) as Promise<HttpResponse>
}

/** The summary body, narrowed to the fields these tests read. */
type SummaryBody = {
  accounts: {
    account: string | null
    lineCount: number
    matchedCount: number
    unmatchedCount: number
    creditHalalas: number
    debitHalalas: number
    netMovementHalalas: number
    matchedNetMovementHalalas: number
    unmatchedNetMovementHalalas: number
    lastStatementDate: string
  }[]
  totals: {
    accountCount: number
    lineCount: number
    matchedCount: number
    unmatchedCount: number
    creditHalalas: number
    debitHalalas: number
    netMovementHalalas: number
    matchedNetMovementHalalas: number
    unmatchedNetMovementHalalas: number
  }
}

describe('GET /accounting/bank-accounts/summary', () => {
  it('groups signed halalas movement by account label with reconciled halves separate', async () => {
    await Promise.all([
      admin`insert into bank_statements (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction, matched) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-11-01', 'Deposit', 'REF1', 'Main', 1000, 'credit', true)`,
      admin`insert into bank_statements (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction, matched) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-11-02', 'Deposit', 'REF2', 'Main', 500, 'credit', false)`,
      admin`insert into bank_statements (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-11-03', 'Withdrawal', 'REF3', 'Main', 200, 'debit')`,
      admin`insert into bank_statements (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-11-04', 'Withdrawal', 'REF4', 'Cash', 300, 'debit')`,
      admin`insert into bank_statements (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction, deleted_at) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-11-05', 'Removed', 'REF5', 'Main', 999, 'credit', now())`,
    ])

    const res = await call(await token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as SummaryBody

    const main = body.accounts.find((a) => a.account === 'Main')
    expect(main).toBeDefined()
    if (!main) return
    expect(main.lineCount).toBe(3)
    expect(main.matchedCount).toBe(1)
    expect(main.unmatchedCount).toBe(2)
    expect(main.creditHalalas).toBe(1500)
    expect(main.debitHalalas).toBe(200)
    expect(main.netMovementHalalas).toBe(1300)
    expect(main.matchedNetMovementHalalas).toBe(1000)
    expect(main.unmatchedNetMovementHalalas).toBe(300)
    expect(main.lastStatementDate).toBe('2026-11-03')

    expect(body.totals).toEqual({
      accountCount: 2,
      lineCount: 4,
      matchedCount: 1,
      unmatchedCount: 3,
      creditHalalas: 1500,
      debitHalalas: 500,
      netMovementHalalas: 1000,
      matchedNetMovementHalalas: 1000,
      unmatchedNetMovementHalalas: 0,
    })
    /* No available balance: an imported statement has no verified opening
     * balance, and the contract refuses the key outright. */
    expect('availableBalanceHalalas' in body).toBe(false)
  })

  it('keeps the totals stable across repeated reads of the same dataset', async () => {
    const res = await call(await token('accountant'))
    const body = res.json() as SummaryBody
    expect(body.accounts.length).toBeGreaterThan(0)
    expect(body.totals.lineCount).toBe(4)
    expect(body.totals.netMovementHalalas).toBe(1000)
  })

  it('gates the summary on accounting:v', async () => {
    for (const role of ['frontdesk', 'technician', 'customer'] as RoleId[]) {
      const res = await call(await token(role))
      expect(res.statusCode, `${role} should be refused`).toBe(403)
    }
  })
})

