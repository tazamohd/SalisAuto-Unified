/** Every route-table name resolves to a component in the barrel it is lazy-loaded from.
 *
 *  `routes/index.tsx` lists screen names per domain barrel and resolves each one
 *  on first render with `barrel.SCREENS[name]`. A name filed under the wrong
 *  barrel is invisible to the type checker and to a direct page load of the
 *  route's neighbours; it fails only when that route renders, as
 *  "Cannot read properties of undefined (reading 'component')".
 *  `Vehicle-Cost-Report` was listed under `accounting` while `domains/workshop`
 *  is the barrel that declares it, so `/vehicle-cost-report` crashed.
 *
 *  This resolves every lazy entry the way React does and requires it to land on
 *  a component. */
import { describe, expect, it } from 'vitest'
import { SCREEN_ENTRIES } from '@/routes'

/* React 19's lazy `_init` returns the resolved `default` export itself. */
type LazyInternals = { _init: (payload: unknown) => unknown; _payload: unknown }

async function resolve(lazyComponent: unknown): Promise<unknown> {
  const { _init, _payload } = lazyComponent as LazyInternals
  for (;;) {
    try {
      return _init(_payload)
    } catch (thrown) {
      if (thrown && typeof (thrown as PromiseLike<unknown>).then === 'function') {
        await (thrown as PromiseLike<unknown>)
        continue
      }
      throw thrown
    }
  }
}

describe('lazy route entries', () => {
  it('resolve /vehicle-cost-report to the workshop screen', async () => {
    expect(await resolve(SCREEN_ENTRIES['Vehicle-Cost-Report'].component)).toBeTypeOf('function')
  })

  it('every name resolves to a component in the barrel it is filed under', async () => {
    const broken: string[] = []
    for (const [name, entry] of Object.entries(SCREEN_ENTRIES)) {
      const c = entry.component as unknown as { _init?: unknown }
      if (typeof c._init !== 'function') continue
      try {
        if (!(await resolve(c))) broken.push(name)
      } catch {
        broken.push(name)
      }
    }
    expect(broken).toEqual([])
  }, 120_000)
})
