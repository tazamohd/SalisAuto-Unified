import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRepository, deferredFixtureRepository, RepositoryError, type Repository } from './repository'
import { mockRepository, removeFixtureRows, seedFixtureRows } from './repository/mock'

afterEach(() => {
  vi.unstubAllEnvs()
})

/** The one-line swap the seam was written to enable. Both branches of
 *  `createRepository()` need to keep working, so each ends up asserted. The
 *  backend is picked at module load from VITE_API_URL. */
describe('createRepository', () => {
  it('returns the deferred fixture handle when no base URL is set', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const repo = await createRepository()
    expect(repo).toBe(deferredFixtureRepository)
  })

  /** What the deferred handle is for: the fixture rows live behind a dynamic
   *  import so `data/generated/tables.ts` stays out of the entry chunk, and a
   *  read through the handle has to arrive at exactly the rows the mock serves
   *  — otherwise the saving came at the cost of the demo build. */
  it('reads through the deferred handle reach the mock rows', async () => {
    const [deferred, direct] = await Promise.all([
      deferredFixtureRepository.vehicles.list(),
      mockRepository.vehicles.list(),
    ])
    expect(deferred.rows.length).toBeGreaterThan(0)
    expect(deferred.rows).toEqual(direct.rows)
    expect(deferred.page).toEqual(direct.page)
  })

  /** `seedFixtureRows` keys its row stores by collection object, so a test
   *  that arranges through `repository.x` — a deferred collection under the
   *  fixtures — has to land in the same store the mock reads. */
  it('seedFixtureRows accepts a deferred collection and the mock sees the row', async () => {
    const [seeded] = seedFixtureRows(deferredFixtureRepository.equipmentWarranties, [
      { vehicleId: 'VEH-DEFERRED', component: 'Compressor', provider: 'Deferred Co' },
    ] as never)
    const id = (seeded as { _id?: string })._id as string
    try {
      await expect(mockRepository.equipmentWarranties.get(id)).resolves.toMatchObject({ _id: id })
      await expect(deferredFixtureRepository.equipmentWarranties.get(id)).resolves.toMatchObject({
        _id: id,
      })
    } finally {
      removeFixtureRows(deferredFixtureRepository.equipmentWarranties, (row) => row._id === id)
    }
    await expect(mockRepository.equipmentWarranties.get(id)).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('returns an HTTP repository — different reference, same shape — when a base URL is set', async () => {
    // The backend is chosen once, at module load: `API_URL` is resolved from
    // `import.meta.env` at transform time, so neither vi.stubEnv nor
    // vi.resetModules can flip it inside a test (tests/inventory-transport.test.ts
    // records the same finding). createRepository() must not re-read env per
    // call either — `isLive`, SessionProvider's LIVE and every *Api singleton
    // are fixed at that same moment. So the two halves are pinned separately:
    // the load-time choice is exactly
    // `httpRepository ?? deferredFixtureRepository`, and the live branch is
    // what `createHttpRepository(API_URL)` builds.
    const mod = await import('./repository')
    expect(await mod.createRepository()).toBe(mod.repository)
    expect(mod.repository).toBe(mod.httpRepository ?? mod.deferredFixtureRepository)
    const repo = mod.createHttpRepository('https://api.test')
    expect(repo).not.toBe(mockRepository)
    // Shape parity is what makes every screen keep working: adding a
    // collection to the interface fails the typecheck upstream, and the
    // `ENDPOINTS` block in tests/unit/repository-fixture.test.ts asserts every
    // key resolves to a path — this assertion just
    // records that the swap doesn't drop keys silently.
    expect(Object.keys(repo).sort()).toEqual(Object.keys(mockRepository).sort())
  })

  /** The mock branch is the "test and dev with no server" story. If someone
   *  changed it to return a new fixture object every call, screens would
   *  re-render on every provider swap and react-query's cache key wouldn't
   *  hold. Reference stability under repeated calls is the guarantee. */
  it('returns the same reference across repeated no-op calls', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const a = await createRepository()
    const b = await createRepository()
    expect(a).toBe(b)
    expect(a).toBe(deferredFixtureRepository as Repository)
  })
})

/** The fixture write policy (D1 / SAL-06): reads are the demo, writes refuse.
 *  A save the next reload contradicts is not a save, so every write method on
 *  every collection answers with the same `RepositoryError('unsupported')`,
 *  and the only way rows appear in a test is `seedFixtureRows`. */
describe('mockRepository — fixture writes refuse (D1)', () => {
  it('create, update, delete and the bulk variants all refuse', async () => {
    for (const attempt of [
      () => mockRepository.customers.create({ name: 'Refused' } as never),
      () => mockRepository.customers.update('any-id', {} as never),
      () => mockRepository.customers.delete('any-id'),
      () => mockRepository.customers.bulkCreate([{}] as never),
      () => mockRepository.customers.bulkUpdate(['any-id'], {} as never),
      () => mockRepository.customers.bulkDelete(['any-id']),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        code: 'unsupported',
        name: 'RepositoryError',
      })
    }
  })

  it('the refusal is bilingual, so an Arabic session is refused in Arabic', async () => {
    const refusal = await mockRepository.vehicles.create({ plate: 'RUH 0' } as never).catch((cause: unknown) => cause)
    expect(refusal).toBeInstanceOf(RepositoryError)
    const messages = (refusal as RepositoryError).messages
    expect(messages?.en).toContain('demo data')
    expect(messages?.ar).toContain('تجريبية')
  })

  it('reads keep working after a refusal — the demo is still a demo', async () => {
    await expect(mockRepository.customers.create({ name: 'Nope' } as never)).rejects.toBeInstanceOf(RepositoryError)
    const page = await mockRepository.customers.list()
    expect(page.rows.length).toBeGreaterThan(0)
  })

  it('seedFixtureRows arranges rows with live-shaped metadata, and removeFixtureRows takes them back', async () => {
    const created = seedFixtureRows(mockRepository.equipmentWarranties, [
      {
        warrantyNumber: 'W-PROBE-1',
        itemName: 'Lift',
        provider: 'Bosch',
        coverage: 'full',
        start: '2026-01-01',
        end: '2027-01-01',
        status: 'active',
        claimedAt: null,
        claimNotes: null,
        notes: null,
      },
    ])
    expect(created[0]._id).toMatch(/^demo_/)
    expect(created[0]._version).toBe(1)

    const byId = await mockRepository.equipmentWarranties.get(created[0]._id as string)
    expect(byId.itemName).toBe('Lift')

    removeFixtureRows(mockRepository.equipmentWarranties, (row) => row._id === created[0]._id)
    await expect(mockRepository.equipmentWarranties.get(created[0]._id as string)).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('seedFixtureRows refuses collections that are not fixtures', async () => {
    const { createHttpRepository } = await import('./repository')
    const built = createHttpRepository('https://api.test')
    expect(() => seedFixtureRows(built.customers, [{} as never])).toThrow(/not a fixture collection/)
  })
})
