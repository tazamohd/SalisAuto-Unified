import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRepository, mockRepository, type Repository } from './repository'

afterEach(() => {
  vi.unstubAllEnvs()
})

/** The one-line swap the seam was written to enable. Both branches of
 *  `createRepository()` need to keep working, so each ends up asserted. The
 *  backend is picked at module load from VITE_API_URL. */
describe('createRepository', () => {
  it('returns the same mockRepository reference when no base URL is set', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const repo = await createRepository()
    expect(repo).toBe(mockRepository)
  })

  it('returns an HTTP repository — different reference, same shape — when a base URL is set', async () => {
    // The backend is chosen once, at module load: `API_URL` is resolved from
    // `import.meta.env` at transform time, so neither vi.stubEnv nor
    // vi.resetModules can flip it inside a test (tests/inventory-transport.test.ts
    // records the same finding). createRepository() must not re-read env per
    // call either — `isLive`, SessionProvider's LIVE and every *Api singleton
    // are fixed at that same moment. So the two halves are pinned separately:
    // the load-time choice is exactly `httpRepository ?? mockRepository`, and
    // the live branch is what `createHttpRepository(API_URL)` builds.
    const mod = await import('./repository')
    expect(await mod.createRepository()).toBe(mod.repository)
    expect(mod.repository).toBe(mod.httpRepository ?? mod.mockRepository)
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
  it('returns the same mockRepository across repeated no-op calls', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const a = await createRepository()
    const b = await createRepository()
    expect(a).toBe(b)
    expect(a).toBe(mockRepository as Repository)
  })
})
