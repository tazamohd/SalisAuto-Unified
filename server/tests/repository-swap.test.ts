/** The swap itself, end to end.
 *
 *  `seed-fidelity.test.ts` proves the API serves the same rows. This proves the
 *  *client's* repository — the real `app/src/data/repository.ts`, not a copy —
 *  reads them over HTTP and hands a screen exactly what the fixtures hand it
 *  today. The two together are what "no screen has to change" means in
 *  evidence rather than in intention.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as T from '../../app/src/data/generated/tables'
import {
  createHttpRepository,
  setAccessTokenProvider,
  type CollectionKey,
  type Repository,
} from '../../app/src/data/repository'
import { mockRepository } from '../../app/src/data/repository/mock'
import { SEED_COHERENCE_EXTRAS } from '../scripts/seed'
import { startHarness, type Harness } from './harness'

let harness: Harness
let live: Repository
let baseUrl: string

beforeAll(async () => {
  harness = await startHarness()
  await harness.app.listen({ port: 0, host: '127.0.0.1' })
  const address = harness.app.server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  baseUrl = `http://127.0.0.1:${port}/api/v1`
  const token = await harness.token('owner')
  setAccessTokenProvider(() => token)
  live = createHttpRepository(baseUrl)
}, 120_000)

afterAll(async () => {
  setAccessTokenProvider(() => null)
  await harness?.close()
})

const KEYS = Object.keys(mockRepository) as CollectionKey[]

/** The server-assigned fields, which the fixture row types do not declare. */
const meta = (row: unknown) => row as { _id: string; _version: number }

describe('httpRepository serves what mockRepository serves', () => {
  for (const key of KEYS) {
    it(`${key}`, async () => {
      const fromApi = await live[key].list({ pageSize: 200 })
      const fromMock = await mockRepository[key].list()
      /* The fixture rows come first and unchanged; the seed then adds exactly
       * the declared coherence rows (F-015, F-016) and nothing else. */
      expect(fromApi.rows).toHaveLength(fromMock.rows.length + (SEED_COHERENCE_EXTRAS[key] ?? 0))

      fromMock.rows.forEach((expected: unknown, index) => {
        const row = fromApi.rows[index] as unknown as Record<string, unknown>
        if (Array.isArray(expected)) {
          expect(row).toEqual(expected)
          return
        }
        const subset: Record<string, unknown> = {}
        const comparable = { ...(expected as Record<string, unknown>) }
        /* The design's words for a customer's last visit ("2 weeks ago"). The
         * API sends the date of the last job card instead (0221), pinned in
         * tests/customer-activity.test.ts. The vehicle count is the cars the
         * seed holds, not the design's figure. */
        if (key === 'customers') {
          delete comparable.last
          comparable.vehicles = T.VEHICLES.filter((vehicle) => vehicle.owner === comparable.name).length
        }
        for (const field of Object.keys(comparable)) {
          subset[field] = (row as Record<string, unknown>)[field]
        }
        expect(subset, `${key}[${index}]`).toEqual(comparable)
      })
    })
  }
})

describe('the mutation surface the hooks are built on', () => {
  it('creates, reads back, updates with a version and deletes', async () => {
    const created = await live.customers.create({
      name: 'Repository Test Customer',
      phone: '+966 55 424 2424',
    } as never)
    const id = meta(created)._id
    expect(id).toBeTruthy()
    expect((created as { spent: string }).spent).toBe('0 SAR')

    const fetched = await live.customers.get(id)
    expect((fetched as { name: string }).name).toBe('Repository Test Customer')

    const version = meta(created)._version
    const updated = await live.customers.update(id, { name: 'Renamed' } as never, { version })
    expect((updated as { name: string }).name).toBe('Renamed')
    expect(meta(updated)._version).toBe(version + 1)

    await expect(
      live.customers.update(id, { name: 'Too late' } as never, { version }),
    ).rejects.toMatchObject({ code: 'version_conflict' })

    await live.customers.delete(id)
    await expect(live.customers.get(id)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('bulk-updates and bulk-deletes a selection', async () => {
    /* Staff name a new vehicle's owner (audit C7). */
    const owner = meta(await live.customers.create({ name: 'Bulk Owner', phone: '+966 55 000 2323' } as never))._id
    const a = await live.vehicles.create({ plate: 'BLK 0001', makeModel: 'Kia Rio 2024', customerId: owner } as never)
    const b = await live.vehicles.create({ plate: 'BLK 0002', makeModel: 'Kia Rio 2024', customerId: owner } as never)
    const ids = [meta(a)._id, meta(b)._id]

    const updated = await live.vehicles.bulkUpdate(ids, { status: 'service' } as never)
    expect(updated).toHaveLength(2)
    expect(updated.every((row) => (row as { status: string }).status === 'service')).toBe(true)

    await live.vehicles.bulkDelete(ids)
    await expect(live.vehicles.get(ids[0] as string)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('reports a refused write as a typed error rather than a silent failure', async () => {
    const technicianToken = await harness.token('technician')
    setAccessTokenProvider(() => technicianToken)
    try {
      await expect(
        live.customers.create({ name: 'Nope', phone: '+966 55 000 1111' } as never),
      ).rejects.toMatchObject({ code: 'forbidden' })
    } finally {
      const owner = await harness.token('owner')
      setAccessTokenProvider(() => owner)
    }
  })
})

/** The fixture write policy (D1 / SAL-06): reads are the demo, writes refuse.
 *
 * A screen reporting success over a write that went nowhere is a lie, so
 * every write method on the fixture repository answers with the same typed
 * `RepositoryError('unsupported')` and nothing is stored. The rows a test
 * needs arrive through `seedFixtureRows`, the one test-only side door
 * (`app/src/data/repository/mock.ts`; the app's own suites pin the same
 * policy in `app/src/data/repository/repository.test.ts`).
 *
 * This block once asserted the opposite — that a create is really stored and
 * really readable back — which is what the in-memory CRUD work proposed
 * before the refusal policy was decided. It contradicts the implementation
 * and the decision, so it now asserts the policy itself: the write refuses
 * with the named error, and the collection is unchanged afterwards. */
describe('the fixture repository refuses writes rather than faking them', () => {
  it('refuses a create and a delete, and stores nothing', async () => {
    const before = await mockRepository.customers.list({ q: 'In-Memory Customer' })

    await expect(
      mockRepository.customers.create({
        name: 'In-Memory Customer',
        phone: '+966 55 000 2222',
      } as never),
    ).rejects.toMatchObject({ code: 'unsupported', name: 'RepositoryError' })

    await expect(mockRepository.customers.delete('no-such-id')).rejects.toMatchObject({
      code: 'unsupported',
      name: 'RepositoryError',
    })

    const after = await mockRepository.customers.list({ q: 'In-Memory Customer' })
    expect(after.rows).toHaveLength(before.rows.length)
  })

  it('still filters, sorts and paginates in memory', async () => {
    const filtered = await mockRepository.vehicles.list({ filter: { status: 'service' } })
    expect(filtered.rows.length).toBeGreaterThan(0)
    expect(filtered.rows.every((row) => row.status === 'service')).toBe(true)

    const searched = await mockRepository.vehicles.list({ q: 'Patrol' })
    expect(searched.rows).toHaveLength(1)

    const paged = await mockRepository.vehicles.list({ page: 2, pageSize: 2 })
    expect(paged.rows).toHaveLength(2)
    expect(paged.page.total).toBe(T.VEHICLES.length)
  })
})
