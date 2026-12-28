/** Regression: a posted payroll run could be changed by deleting instead of
 *  editing.
 *
 *  A posted run is terminal (STATE_MACHINES.md — "Correcting one is a new run,
 *  not an edit") and its totals are the sums of its lines, frozen at posting.
 *  The payroll writers enforced that on every *edit*, but the generic DELETE
 *  and bulk-delete routes soft-delete without consulting the writer: a posted
 *  run's line deleted with 204, leaving the run's net disagreeing with its
 *  detail, and the posted run itself could be deleted, freeing its period for
 *  a second run — reopening by other means. Both delete paths now ask the
 *  writer first and answer 409.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('deleting from a posted payroll run', () => {
  it('refuses every delete path with 409 and keeps lines and totals in agreement', async () => {
    const [employee] = expectStatus(await api('hr').get('/api/v1/employees'), 200).rows as { _id: string }[]
    const run = expectStatus(await api('hr').post('/api/v1/payroll/runs', undefined, { period: '2021-08' }), 201)
    const line = expectStatus(
      await api('hr').post('/api/v1/payroll/lines', undefined, {
        payrollRunId: run._id,
        employeeId: employee!._id,
        grossHalalas: 400_000,
      }),
      201,
    )
    expectStatus(await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id }), 200)

    expectStatus(await api('hr').delete('/api/v1/payroll/lines/:id', { id: line._id }), 409)
    expectStatus(await api('hr').post('/api/v1/payroll/lines/bulk-delete', undefined, { ids: [line._id] }), 409)
    expectStatus(await api('hr').delete('/api/v1/payroll/runs/:id', { id: run._id }), 409)
    expectStatus(await api('hr').post('/api/v1/payroll/runs/bulk-delete', undefined, { ids: [run._id] }), 409)

    const lines = expectStatus(
      await api('hr').get('/api/v1/payroll/lines', undefined, { query: { 'filter[payrollRunId]': run._id } }),
      200,
    ).rows as { netPayHalalas: number }[]
    const reread = expectStatus(await api('hr').get('/api/v1/payroll/runs/:id', { id: run._id }), 200)
    expect(reread).toMatchObject({ status: 'posted', netPayHalalas: 400_000 })
    expect(lines.reduce((sum, row) => sum + row.netPayHalalas, 0)).toBe(reread.netPayHalalas)

    /* The period stays taken: a second run for it cannot be raised behind the
     * posted one's back. */
    const again = await api('hr').post('/api/v1/payroll/runs', undefined, { period: '2021-08' })
    expect(again.status, again.text).not.toBe(201)
  })

  it('still deletes a draft run and its lines', async () => {
    const [employee] = expectStatus(await api('hr').get('/api/v1/employees'), 200).rows as { _id: string }[]
    const run = expectStatus(await api('hr').post('/api/v1/payroll/runs', undefined, { period: '2021-09' }), 201)
    const line = expectStatus(
      await api('hr').post('/api/v1/payroll/lines', undefined, {
        payrollRunId: run._id,
        employeeId: employee!._id,
        grossHalalas: 100_000,
      }),
      201,
    )
    expect((await api('hr').delete('/api/v1/payroll/lines/:id', { id: line._id })).status).toBe(204)
    expect((await api('hr').delete('/api/v1/payroll/runs/:id', { id: run._id })).status).toBe(204)
  })
})
