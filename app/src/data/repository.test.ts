import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Repository } from './repository'

afterEach(() => {
  vi.doUnmock('./env')
  vi.resetModules()
})

/* The seam reads the env once, at module-eval time, and `vi.stubEnv` cannot
 * reach an import-time read in this setup — vitest fixes `import.meta.env`
 * before any test code runs. So the env module is substituted instead (the
 * same discovery `tests/finance-transport.test.ts` made), and repository.ts
 * is imported fresh per case. This file was also outside the suite's include
 * for months, which is how it came to stub `VITE_API_BASE_URL` — a variable
 * the runtime never reads — and still pass. */
async function loadRepository(viteEnv: Record<string, string | undefined> | undefined) {
  vi.doMock('./env', () => ({ viteEnv }))
  vi.resetModules()
  return await import('./repository')
}

/** The one-line swap the seam was written to enable. Both branches of
 *  `createRepository()` need to keep working, so each ends up asserted. */
describe('createRepository', () => {
  it('returns the same mockRepository reference when no API URL is set', async () => {
    const { createRepository, mockRepository } = await loadRepository({})
    const repo = await createRepository()
    expect(repo).toBe(mockRepository)
  })

  it('returns an HTTP repository — different reference, same shape — when an API URL is set', async () => {
    const { createRepository, mockRepository } = await loadRepository({ VITE_API_URL: 'https://api.test' })
    const repo = await createRepository()
    expect(repo).not.toBe(mockRepository)
    // Shape parity is what makes every screen keep working: adding a
    // collection to the interface fails the typecheck upstream, and this
    // assertion records that the swap doesn't drop keys silently.
    expect(Object.keys(repo).sort()).toEqual(Object.keys(mockRepository).sort())
  })

  it('marks the build live only when the API URL is set', async () => {
    const fixture = await loadRepository({})
    expect(fixture.isLive).toBe(false)
    expect(fixture.repository).toBe(fixture.mockRepository)

    const live = await loadRepository({ VITE_API_URL: 'https://api.test' })
    expect(live.isLive).toBe(true)
    expect(live.repository).not.toBe(live.mockRepository)
    expect(live.API_URL).toBe('https://api.test')
  })

  it('builds same-origin relative request URLs from a path-only base', async () => {
    /* The container deploy sets VITE_API_URL=/api/v1 and lets nginx proxy
     * /api/ to the server, so the page's own origin is the only correct
     * host. `new URL` cannot parse a bare path — this pins the fix. */
    const { repository } = await loadRepository({ VITE_API_URL: '/api/v1' })
    const calls: string[] = []
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      calls.push(String(input))
      return new Response(
        JSON.stringify({ rows: [], page: { page: 1, pageSize: 50, total: 0, totalPages: 0 } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    })
    try {
      await repository.customers.list()
      expect(calls[0]).toBe('/api/v1/customers')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  /** The mock branch is the "test and dev with no server" story. If someone
   *  changed it to return a new fixture object every call, screens would
   *  re-render on every provider swap and react-query's cache key wouldn't
   *  hold. Reference stability under repeated calls is the guarantee. */
  it('returns the same mockRepository across repeated no-op calls', async () => {
    const { createRepository, mockRepository } = await loadRepository({})
    const a = await createRepository()
    const b = await createRepository()
    expect(a).toBe(b)
    expect(a).toBe(mockRepository as Repository)
  })
})
