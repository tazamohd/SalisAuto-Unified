/** BOARD-028 — the approvals board against the real API: a leave request and a
 *  contract revision wait beside the money documents, each is decided from its
 *  own row by the endpoint the row names, and the row stays and says what was
 *  decided. The decisions are then read back from the records themselves. */
import { expect, test, uniq } from './fixtures'
import { E2E_LOGIN, E2E_SEED, e2eToken, riyadhDateOffset } from './e2e-org'

const SHOTS = process.env.SHOTS

test('leave and contract revisions are decided on the approvals board', async ({ page, request, signIn }, testInfo) => {
  test.setTimeout(120_000)
  const stamp = uniq(testInfo)
  const [hr, owner, advisor] = [
    await e2eToken(request, 'hr'),
    await e2eToken(request, 'owner'),
    await e2eToken(request, 'advisor'),
  ]
  const call = async <T,>(token: string, path: string, data: unknown, status = 201): Promise<T> => {
    const res = await request.post(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, data })
    expect(res.status(), `${path}: ${await res.text()}`).toBe(status)
    return (await res.json()) as T
  }
  const read = async <T,>(token: string, path: string): Promise<T> => {
    const res = await request.get(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` } })
    expect(res.status(), path).toBe(200)
    return (await res.json()) as T
  }

  const employees = await read<{ rows: { _id: string; name: string }[] }>(hr, 'employees?pageSize=100')
  const employeeId = employees.rows.find((e) => e.name === E2E_SEED.employees.technician)!._id
  const file = (reason: string) =>
    call<{ _id: string }>(hr, 'leave-requests', {
      employeeId,
      type: 'annual',
      startDate: riyadhDateOffset(40),
      endDate: riyadhDateOffset(43),
      days: 4,
      reason,
    })
  const yes = await file(`E2E leave yes ${stamp}`)
  const no = await file(`E2E leave no ${stamp}`)

  const fleetName = `E2E Fleet ${stamp}`
  const fleet = await call<{ _id: string }>(owner, 'fleets', {
    name: fleetName,
    vehicleCount: 0,
    activeCount: 0,
    contractStatus: 'active',
    contractType: 'standard',
    contractValueHalalas: 3_000_000,
  })
  // Proposed by the advisor, so the owner is a different approver.
  await call(advisor, `fleets/${fleet._id}/versions`, {
    contractValueHalalas: 4_500_000,
    summary: `Eight more vehicles ${stamp}`,
  })

  await signIn(page, E2E_LOGIN.owner)
  await page.goto('/approval-inbox')
  const row = (text: string) => page.getByRole('listitem').filter({ hasText: text })
  const approve = row(`E2E leave yes ${stamp}`)
  const reject = row(`E2E leave no ${stamp}`)
  const contract = row(fleetName)
  await expect(approve.getByText('Annual leave')).toBeVisible()
  await expect(approve.getByText('4 days')).toBeVisible()
  await expect(contract.getByText(/30,000\.00.*45,000\.00/)).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/live-waiting.png`, fullPage: true })

  await approve.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(approve.getByRole('status')).toHaveText('Approved')
  await reject.getByRole('textbox').fill('No cover that week')
  await reject.getByRole('button', { name: 'Reject', exact: true }).click()
  await expect(reject.getByRole('status')).toHaveText('Rejected: No cover that week')
  await contract.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(contract.getByRole('status')).toHaveText('Approved')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/live-decided.png`, fullPage: true })

  expect((await read<{ status: string }>(hr, `leave-requests/${yes._id}`)).status).toBe('approved')
  expect((await read<{ status: string }>(hr, `leave-requests/${no._id}`)).status).toBe('rejected')
  expect((await read<{ contractValueHalalas: number }>(owner, `fleets/${fleet._id}`)).contractValueHalalas).toBe(4_500_000)

  // Leaving the board clears the decided rows; none of them waits any more.
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: /Waiting on you/ })).toBeVisible()
  await expect(approve).toHaveCount(0)
  await expect(contract).toHaveCount(0)
})
