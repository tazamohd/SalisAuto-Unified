import { describe, expect, it } from 'vitest'
import { RepositoryError, isVersionConflict, ENDPOINTS } from '@/data/repository'
import { mockRepository, removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { VEHICLES, INVOICES } from '@/data/generated/tables'

/** The mock fixture — the in-memory repository every screen reads when no API
 *  is set. Reads behave exactly as the design bundle does (list, get, search,
 *  filter, sort, pagination). Writes refuse (D1): a save the next reload would
 *  contradict is not a save, so every write method answers with the same
 *  `RepositoryError('unsupported')` and rows a test needs are arranged through
 *  `seedFixtureRows` — the test-only path that applies the entity metadata a
 *  live create would return — and taken back out with `removeFixtureRows`. */

describe('fixture list', () => {
  it('returns all seeded rows for a populated collection', async () => {
    const result = await mockRepository.vehicles.list()
    expect(result.rows).toHaveLength(VEHICLES.length)
    expect(result.page.total).toBe(VEHICLES.length)
    expect(result.page.page).toBe(1)
  })

  it('returns an empty list for a collection with no seed data', async () => {
    const result = await mockRepository.branches.list()
    expect(result.rows).toHaveLength(0)
    expect(result.page.total).toBe(0)
  })

  it('paginates: page 1 of 2 when pageSize splits the data', async () => {
    const result = await mockRepository.vehicles.list({ page: 1, pageSize: 2 })
    expect(result.rows).toHaveLength(2)
    expect(result.page.totalPages).toBe(Math.ceil(VEHICLES.length / 2))
  })

  it('returns the remainder on the last page', async () => {
    const totalPages = Math.ceil(VEHICLES.length / 2)
    const result = await mockRepository.vehicles.list({ page: totalPages, pageSize: 2 })
    expect(result.rows.length).toBeLessThanOrEqual(2)
    expect(result.rows.length).toBeGreaterThan(0)
  })

  it('filters by a field value', async () => {
    const result = await mockRepository.vehicles.list({ filter: { status: 'active' } })
    const activeCount = VEHICLES.filter((v) => v.status === 'active').length
    expect(result.rows).toHaveLength(activeCount)
    for (const row of result.rows) {
      expect(row.status).toBe('active')
    }
  })

  it('searches across string fields', async () => {
    const result = await mockRepository.vehicles.list({ q: 'Toyota' })
    expect(result.rows.length).toBeGreaterThan(0)
    for (const row of result.rows) {
      const values = Object.values(row as Record<string, unknown>)
      expect(values.some((v) => typeof v === 'string' && v.toLowerCase().includes('toyota'))).toBe(true)
    }
  })

  it('sorts by a field ascending', async () => {
    const result = await mockRepository.invoices.list({ sort: 'cust:asc' })
    const names = result.rows.map((r) => r.cust)
    expect(names).toEqual([...names].sort())
  })

  it('sorts by a field descending', async () => {
    const result = await mockRepository.invoices.list({ sort: 'cust:desc' })
    const names = result.rows.map((r) => r.cust)
    expect(names).toEqual([...names].sort().reverse())
  })
})

describe('fixture get', () => {
  it('finds a seeded row by its id field', async () => {
    const row = await mockRepository.invoices.get('INV-2026-0142')
    expect(row.cust).toBe('Ahmed Al-Rashid')
  })

  it('throws not_found for a missing id', async () => {
    await expect(mockRepository.invoices.get('INV-9999-9999')).rejects.toThrow(RepositoryError)
    try {
      await mockRepository.invoices.get('INV-9999-9999')
    } catch (error) {
      expect(error).toBeInstanceOf(RepositoryError)
      expect((error as RepositoryError).code).toBe('not_found')
    }
  })
})

describe('fixture writes refuse (D1)', () => {
  it('create refuses rather than pretending to save — with or without an idempotency key', async () => {
    const input = { name: 'Test Part', sku: 'TEST-001', stock: 10, reorder: 5, price: 'SAR 50' }
    await expect(mockRepository.parts.create(input as never)).rejects.toMatchObject({
      code: 'unsupported',
      name: 'RepositoryError',
    })
    await expect(
      mockRepository.parts.create(input as never, { idempotencyKey: 'idem-test' }),
    ).rejects.toMatchObject({ code: 'unsupported' })
  })

  it('update refuses for an id that exists and one that does not', async () => {
    await expect(mockRepository.parts.update('INV-2026-0142', { name: 'X' } as never)).rejects.toMatchObject({
      code: 'unsupported',
    })
    await expect(mockRepository.parts.update('nonexistent-id', { name: 'X' } as never)).rejects.toMatchObject({
      code: 'unsupported',
    })
  })

  it('delete refuses for an id that exists and one that does not', async () => {
    await expect(mockRepository.invoices.delete('INV-2026-0142')).rejects.toMatchObject({
      code: 'unsupported',
    })
    await expect(mockRepository.parts.delete('nonexistent-id')).rejects.toMatchObject({
      code: 'unsupported',
    })
  })

  it('bulkCreate, bulkUpdate and bulkDelete all refuse', async () => {
    await expect(
      mockRepository.parts.bulkCreate([{ name: 'Bulk A' } as never]),
    ).rejects.toMatchObject({ code: 'unsupported' })
    await expect(
      mockRepository.parts.bulkUpdate(['a', 'b'], { stock: 99 } as never),
    ).rejects.toMatchObject({ code: 'unsupported' })
    await expect(mockRepository.parts.bulkDelete(['a', 'b'])).rejects.toMatchObject({
      code: 'unsupported',
    })
  })
})

describe('fixture seeding — the test-only arrange path', () => {
  it('applies live-shaped entity metadata to every seeded row', () => {
    const [created] = seedFixtureRows(mockRepository.parts, [
      { name: 'Test Part', sku: 'TEST-001', stock: 10, reorder: 5, price: 'SAR 50' } as never,
    ])
    expect(created.name).toBe('Test Part')
    expect(created._id).toMatch(/^demo_/)
    expect(created._version).toBe(1)
    expect(created._createdAt).toBeTruthy()
    removeFixtureRows(mockRepository.parts, (row) => row._id === created._id)
  })

  it('makes the row findable in a subsequent list, and removeFixtureRows takes it back', async () => {
    const [created] = seedFixtureRows(mockRepository.parts, [
      { name: 'Findable Part', sku: 'FIND-001', stock: 1, reorder: 0, price: 'SAR 10' } as never,
    ])
    const result = await mockRepository.parts.list({ q: 'Findable Part' })
    expect(result.rows.some((r) => r._id === created._id)).toBe(true)

    removeFixtureRows(mockRepository.parts, (row) => row._id === created._id)
    await expect(mockRepository.parts.get(created._id as string)).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('seeds several rows at once and they lead the list, like fresh live rows', async () => {
    const created = seedFixtureRows(mockRepository.parts, [
      { name: 'Bulk A', sku: 'BULK-A', stock: 0, reorder: 0, price: 'SAR 10' } as never,
      { name: 'Bulk B', sku: 'BULK-B', stock: 0, reorder: 0, price: 'SAR 20' } as never,
    ])
    expect(created).toHaveLength(2)

    const page = await mockRepository.parts.list({ pageSize: 2 })
    expect(page.rows.map((r) => r.name)).toEqual(['Bulk A', 'Bulk B'])

    removeFixtureRows(mockRepository.parts, (row) => row._id === created[0]._id || row._id === created[1]._id)
    const after = await mockRepository.parts.list({ q: 'BULK-' })
    expect(after.rows).toHaveLength(0)
  })
})

describe('RepositoryError', () => {
  it('carries a code, message, and optional fields', () => {
    const error = new RepositoryError('version_conflict', 'Stale version', {
      field: 'name',
      status: 409,
      requestId: 'req-123',
    })
    expect(error.code).toBe('version_conflict')
    expect(error.message).toBe('Stale version')
    expect(error.field).toBe('name')
    expect(error.status).toBe(409)
    expect(error.requestId).toBe('req-123')
    expect(error.name).toBe('RepositoryError')
    expect(error).toBeInstanceOf(Error)
  })

  it('isVersionConflict returns true only for version_conflict', () => {
    expect(isVersionConflict(new RepositoryError('version_conflict', 'x'))).toBe(true)
    expect(isVersionConflict(new RepositoryError('not_found', 'x'))).toBe(false)
    expect(isVersionConflict(new RepositoryError('unsupported', 'x'))).toBe(false)
    expect(isVersionConflict(new Error('not a repo error'))).toBe(false)
    expect(isVersionConflict(null)).toBe(false)
    expect(isVersionConflict(undefined)).toBe(false)
  })
})

describe('ENDPOINTS', () => {
  it('has an endpoint path for every collection key in the repository', () => {
    const repoKeys = Object.keys(mockRepository).sort()
    const endpointKeys = Object.keys(ENDPOINTS).sort()
    expect(endpointKeys).toEqual(repoKeys)
  })

  it('every endpoint path is a non-empty string', () => {
    for (const [key, path] of Object.entries(ENDPOINTS)) {
      expect(typeof path).toBe('string')
      expect(path.length, `ENDPOINTS["${key}"] is empty`).toBeGreaterThan(0)
    }
  })

  it('no two collections share an endpoint path', () => {
    const paths = Object.values(ENDPOINTS)
    expect(new Set(paths).size).toBe(paths.length)
  })
})
