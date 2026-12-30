/** Losing a database connection must reject the query that was using it, and
 *  nothing more.
 *
 *  postgres.js 3.x could throw from a timer when a connection died inside a
 *  transaction: the ROLLBACK was written to a socket that was already gone.
 *  No `catch` can reach that, so a PostgreSQL restart would end the API
 *  process. In CI it failed a run whose tests had all passed. */
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDb, type DbHandle } from '../src/db/client'
import { loadDotEnvFile, loadEnv } from '../src/env'

const POOL = 5
const ROUNDS = 40

let handle: DbHandle
let admin: postgres.Sql

/** Rejects with whatever is thrown outside every `catch`. Raced against the
 *  work below, because after such a throw the transaction never settles. */
let onUncaught: (error: unknown) => void
const thrownOutside = new Promise<never>((_resolve, reject) => {
  onUncaught = reject
})
thrownOutside.catch(() => {})

beforeAll(async () => {
  loadDotEnvFile()
  const env = loadEnv()
  const url = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  handle = createDb(url, POOL)
  admin = postgres(url, { max: 1, onnotice: () => {} })
  process.on('uncaughtException', onUncaught)
})

afterAll(async () => {
  process.off('uncaughtException', onUncaught)
  await handle?.close()
  await admin?.end({ timeout: 5 })
})

/** Kills every connection of a full pool mid-transaction, over and over, and
 *  counts the transactions that rejected. */
async function loseConnections(): Promise<number> {
  let rejected = 0
  for (let round = 0; round < ROUNDS; round += 1) {
    const pids: number[] = []
    const work = Array.from({ length: POOL }, () =>
      handle.db.transaction(async (tx) => {
        const [row] = (await tx.execute(sql`select pg_backend_pid() as pid`)) as unknown as { pid: number }[]
        pids.push(row!.pid)
        await tx.execute(sql`select pg_sleep(5)`)
      }),
    )
    const settled = Promise.allSettled(work)
    while (pids.length < POOL) await new Promise((resolve) => setTimeout(resolve, 1))
    await admin`select pg_terminate_backend(pid) from unnest(${pids}::int[]) as pid`
    rejected += (await settled).filter((result) => result.status === 'rejected').length
  }
  return rejected
}

describe('a connection lost inside a transaction', () => {
  it('rejects that transaction, throws nothing else, and leaves the pool usable', async () => {
    expect(await Promise.race([loseConnections(), thrownOutside])).toBe(ROUNDS * POOL)

    // The throw came from a timer, one turn after the rejection.
    await Promise.race([new Promise((resolve) => setTimeout(resolve, 50)), thrownOutside])

    const rows = (await handle.db.execute(sql`select 1 as one`)) as unknown as { one: number }[]
    expect(rows[0]?.one).toBe(1)
  })
})
