/** The daily store-credit check: silent while the books agree, one alert a day
 *  when they do not, and nothing corrected (`src/jobs/wallet-check.ts`). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { checkWalletsForOrg, runWalletCheckTick, type WalletCheckDeps } from '../src/jobs/wallet-check'
import { createNotifier } from '../src/notifications/events'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let deps: WalletCheckDeps
const walletId = ulid()

beforeAll(async () => {
  harness = await startHarness()
  deps = {
    db: harness.handle.db,
    notifier: createNotifier({ db: harness.handle.db, push: { send: async () => ({ ok: true }) } as never }),
  }
  const customerId = ulid()
  await rows(sql`insert into customers (id, org_id, name, phone) values (${customerId}, ${SEED.orgId}, 'Checked', '+966500000001')`)
  await rows(sql`insert into customer_wallets (id, org_id, customer_id) values (${walletId}, ${SEED.orgId}, ${customerId})`)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

const alerts = () =>
  rows<{ org_id: string; message: string }>(
    sql`select org_id, message from notifications where title = 'Store credit does not match the ledger'`,
  )

describe('the store credit check', () => {
  it('visits every organization with a wallet and says nothing while the books agree', async () => {
    expect(await runWalletCheckTick(deps)).toEqual({ tenants: 1, alerts: 0, failures: 0 })
    expect(await alerts()).toHaveLength(0)
  })

  it('alerts once a day on a mismatch, records the figures, and corrects nothing', async () => {
    await rows(sql`update customer_wallets set balance_halalas = 700 where id = ${walletId}`)
    expect(await runWalletCheckTick(deps)).toMatchObject({ alerts: 1, failures: 0 })
    expect(await checkWalletsForOrg(deps, SEED.orgId)).toBe(false)
    expect((await alerts()).map((a) => a.org_id)).toEqual([SEED.orgId])
    const [entry] = await rows<{ after: unknown }>(
      sql`select after from audit_log where entity = 'customer_wallet' and action = 'escalate'`,
    )
    expect(entry!.after).toMatchObject({ walletsHalalas: 700, movementsHalalas: 0, ledgerHalalas: 0, walletsOff: 1 })
    const [wallet] = await rows<{ balance_halalas: string }>(sql`select balance_halalas from customer_wallets where id = ${walletId}`)
    expect(Number(wallet!.balance_halalas)).toBe(700)

    expect(await checkWalletsForOrg(deps, SEED.orgId, new Date(Date.now() + 25 * 60 * 60 * 1000))).toBe(true)
  })
})
