/** Payroll, bank reconciliation, insurance claims and loans — the money
 *  collections outside invoicing, exercised through the record, bulk and export
 *  routes the domain suites (`hr.test.ts`, `insurance-loans.test.ts`) leave
 *  alone.
 *
 *  Payroll carries the strongest invariant here: a posted run is terminal
 *  (STATE_MACHINES.md — "Correcting one is a new run, not an edit"), its totals
 *  are the sums of its lines frozen at posting, and no write path — single,
 *  bulk, edit or delete — may make the lines disagree with those totals.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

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

async function anEmployeeId(offset = 0): Promise<string> {
  const rows = expectStatus(await api('hr').get('/api/v1/employees'), 200).rows as { _id: string }[]
  expect(rows.length).toBeGreaterThan(offset)
  return rows[offset]!._id
}

async function draftRun(period: string) {
  return expectStatus(await api('hr').post('/api/v1/payroll/runs', undefined, { period }), 201) as {
    _id: string
    _version: number
    period: string
    status: string
  }
}

async function addLine(runId: string, employeeId: string, gross: number, allowances = 0, deductions = 0) {
  return expectStatus(
    await api('hr').post('/api/v1/payroll/lines', undefined, {
      payrollRunId: runId,
      employeeId,
      grossHalalas: gross,
      allowancesHalalas: allowances,
      deductionsHalalas: deductions,
    }),
    201,
  ) as { _id: string; netPayHalalas: number }
}

describe('payroll runs and lines', () => {
  it('reads a run and a line by id, with the net computed server-side', async () => {
    const run = await draftRun('2021-01')
    const line = await addLine(run._id, await anEmployeeId(), 850_000, 150_000, 45_000)
    expect(line.netPayHalalas).toBe(955_000)

    const readRun = await api('hr').get('/api/v1/payroll/runs/:id', { id: run._id })
    expect(expectStatus(readRun, 200)).toMatchObject({ period: '2021-01', status: 'draft' })
    const readLine = await api('hr').get('/api/v1/payroll/lines/:id', { id: line._id })
    expect(expectStatus(readLine, 200)).toMatchObject({
      payrollRunId: run._id,
      grossPayHalalas: 850_000,
      netPayHalalas: 955_000,
    })
    expectStatus(await api('owner', OTHER).get('/api/v1/payroll/runs/:id', { id: run._id }), 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/payroll/lines/:id', { id: line._id }), 404)
    expectStatus(await api('advisor').get('/api/v1/payroll/lines/:id', { id: line._id }), 403)
  })

  it('bulk-updates draft lines and recomputes each net from its own figures', async () => {
    const run = await draftRun('2021-02')
    const a = await addLine(run._id, await anEmployeeId(0), 500_000, 0, 0)
    const b = await addLine(run._id, await anEmployeeId(1), 700_000, 100_000, 0)
    const reply = await api('hr').post('/api/v1/payroll/lines/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { deductionsHalalas: 20_000, netHalalas: 1 },
    })
    const rows = expectStatus(reply, 200).rows as { _id: string; netPayHalalas: number }[]
    expect(rows.map((row) => row.netPayHalalas)).toEqual([480_000, 780_000])

    const posted = await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id })
    expect(expectStatus(posted, 200)).toMatchObject({ status: 'posted', netPayHalalas: 1_260_000 })
  })

  it('freezes a posted run against bulk edits of the run and its lines', async () => {
    const run = await draftRun('2021-03')
    const line = await addLine(run._id, await anEmployeeId(), 600_000)
    expectStatus(await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id }), 200)

    expectStatus(
      await api('hr').post('/api/v1/payroll/lines/bulk-update', undefined, {
        ids: [line._id],
        patch: { grossHalalas: 1 },
      }),
      409,
    )
    expectStatus(
      await api('hr').post('/api/v1/payroll/runs/bulk-update', undefined, { ids: [run._id], patch: { period: '2021-04' } }),
      409,
    )
    expectStatus(await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id }), 409)
    const reread = expectStatus(await api('hr').get('/api/v1/payroll/runs/:id', { id: run._id }), 200)
    expect(reread).toMatchObject({ period: '2021-03', netPayHalalas: 600_000 })
  })

  it('bulk-updates the period of draft runs', async () => {
    const a = await draftRun('2021-05')
    const reply = await api('hr').post('/api/v1/payroll/runs/bulk-update', undefined, {
      ids: [a._id],
      patch: { period: '2021-06', status: 'posted' },
    })
    /* status is not an editable field; only the period moves. */
    expect(expectStatus(reply, 200).rows[0]).toMatchObject({ period: '2021-06', status: 'draft' })
    expect(await auditFor(api('owner'), a._id, 'bulk_update')).toHaveLength(1)
  })

  it('bulk-deletes draft runs and lines; manager (view + export) may not', async () => {
    const run = await draftRun('2021-07')
    const line = await addLine(run._id, await anEmployeeId(), 100_000)
    expectStatus(await api('manager').post('/api/v1/payroll/lines/bulk-delete', undefined, { ids: [line._id] }), 403)
    expectStatus(await api('manager').post('/api/v1/payroll/runs/bulk-delete', undefined, { ids: [run._id] }), 403)

    expect(expectStatus(await api('hr').post('/api/v1/payroll/lines/bulk-delete', undefined, { ids: [line._id] }), 200))
      .toEqual({ deleted: 1 })
    expect(expectStatus(await api('hr').post('/api/v1/payroll/runs/bulk-delete', undefined, { ids: [run._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('hr').get('/api/v1/payroll/runs/:id', { id: run._id }), 404)
  })

  it('exports runs and lines to hr and manager, not to advisor', async () => {
    for (const path of ['/api/v1/payroll/runs/export', '/api/v1/payroll/lines/export']) {
      const ok = await api('manager').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expect(String(ok.headers['content-type'])).toContain('text/csv')
      expectStatus(await api('advisor').get(path), 403)
    }
  })
})

describe('bank reconciliation', () => {
  async function unmatchedLine() {
    const rows = expectStatus(
      await api('accountant').get('/api/v1/bank-statements', undefined, { query: { 'filter[matched]': 'false' } }),
      200,
    ).rows as { _id: string; matched: boolean }[]
    const line = rows.find((row) => !row.matched)
    expect(line, 'the seed carries an unmatched statement line').toBeTruthy()
    return line!
  }

  async function aReceiptId(): Promise<string> {
    const rows = expectStatus(await api('accountant').get('/api/v1/receipts'), 200).rows as { _id: string }[]
    expect(rows.length).toBeGreaterThan(0)
    return rows[0]!._id
  }

  it('matches a line to a receipt once; a replay is a no-op', async () => {
    const line = await unmatchedLine()
    const receiptId = await aReceiptId()
    const matched = await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { receiptId })
    const body = expectStatus(matched, 200)
    expect(body.matched).toBe(true)

    const replay = await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { receiptId })
    expect(expectStatus(replay, 200)._version).toBe(body._version)
    expect(await auditFor(api('owner'), line._id, 'transition')).toHaveLength(1)

    const read = await api('accountant').get('/api/v1/bank-statements/:id', { id: line._id })
    expect(expectStatus(read, 200)).toMatchObject({ matched: true })
  })

  it('refuses owner (view + approve, no edit) and another tenant', async () => {
    const line = await unmatchedLine()
    expectStatus(await api('owner').post('/api/v1/bank-statements/:id/match', { id: line._id }, {}), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/bank-statements/:id', { id: line._id }), 404)
    expectStatus(await api('accountant', OTHER).post('/api/v1/bank-statements/:id/match', { id: line._id }, {}), 404)
    expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { matched: false }),
      400,
    )
  })

  it('exports statements to accountant; advisor has no accounting access', async () => {
    const ok = await api('accountant').get('/api/v1/bank-statements/export')
    expect(ok.status, ok.text).toBe(200)
    expectStatus(await api('advisor').get('/api/v1/bank-statements/export'), 403)
  })
})

describe('insurance claims and loans', () => {
  async function firstPolicyId(): Promise<string> {
    const rows = expectStatus(await api('accountant').get('/api/v1/insurance-policies'), 200).rows as { _id: string }[]
    return rows[0]!._id
  }

  it('reads a policy and settles an approved claim exactly once', async () => {
    const policyId = await firstPolicyId()
    const policy = await api('accountant').get('/api/v1/insurance-policies/:id', { id: policyId })
    expect(expectStatus(policy, 200)._id).toBe(policyId)

    const claim = expectStatus(
      await api('accountant').post('/api/v1/insurance-claims', undefined, {
        policyId,
        amountClaimedHalalas: 480_000,
        incidentDate: '2026-08-01',
        description: 'Rear bumper',
      }),
      201,
    )
    /* Paying before approval is refused; the claim is untouched. */
    expectStatus(await api('accountant').post('/api/v1/insurance-claims/:id/pay', { id: claim._id }), 422)

    expectStatus(
      await api('owner').post('/api/v1/insurance-claims/:id/approve', { id: claim._id }, { approvedAmountHalalas: 450_000 }),
      200,
    )
    const paid = await api('accountant').post('/api/v1/insurance-claims/:id/pay', { id: claim._id })
    expect(expectStatus(paid, 200)).toMatchObject({ status: 'paid', amountApprovedHalalas: 450_000 })
    expectStatus(await api('accountant').post('/api/v1/insurance-claims/:id/pay', { id: claim._id }), 409)

    const read = await api('accountant').get('/api/v1/insurance-claims/:id', { id: claim._id })
    expect(expectStatus(read, 200)).toMatchObject({ status: 'paid', amountClaimedHalalas: 480_000 })
    expectStatus(await api('owner', OTHER).get('/api/v1/insurance-claims/:id', { id: claim._id }), 404)
    /* owner holds v+a on insurance, not e: settlement is not theirs. */
    expectStatus(await api('owner').post('/api/v1/insurance-claims/:id/pay', { id: claim._id }), 403)
  })

  it('reads a loan contract and one of its repayments; another tenant gets 404', async () => {
    const contracts = expectStatus(await api('accountant').get('/api/v1/loan-contracts'), 200).rows as { _id: string }[]
    const contract = await api('accountant').get('/api/v1/loan-contracts/:id', { id: contracts[0]!._id })
    expect(expectStatus(contract, 200)._id).toBe(contracts[0]!._id)

    const repayments = expectStatus(await api('accountant').get('/api/v1/loan-repayments'), 200).rows as {
      _id: string
      amountDueHalalas: number
    }[]
    const one = await api('accountant').get('/api/v1/loan-repayments/:id', { id: repayments[0]!._id })
    const body = expectStatus(one, 200)
    expect(Number.isInteger(body.amountDueHalalas)).toBe(true)
    expectStatus(await api('owner', OTHER).get('/api/v1/loan-contracts/:id', { id: contracts[0]!._id }), 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/loan-repayments/:id', { id: repayments[0]!._id }), 404)
  })

  it('exports all four insurance collections to accountant and none to advisor', async () => {
    for (const path of [
      '/api/v1/insurance-policies/export',
      '/api/v1/insurance-claims/export',
      '/api/v1/loan-contracts/export',
      '/api/v1/loan-repayments/export',
    ]) {
      const ok = await api('accountant').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expectStatus(await api('advisor').get(path), 403)
    }
  })
})
