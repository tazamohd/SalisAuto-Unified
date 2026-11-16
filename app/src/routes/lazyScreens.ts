import { lazy } from 'react'
import type { ComponentType } from 'react'
import { entryOf, type DomainScreens, type ScreenEntry } from '@/screens/registry'

/** Wrap a named module export in `React.lazy`; one import specifier, one chunk. */
export function lazyNamed(
  load: () => Promise<Record<string, unknown>>,
  name: string
): ComponentType {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }))
}

type BarrelModule = { SCREENS: DomainScreens }

/** Turn a domain barrel into lazy entries: each named screen becomes a chunk
 *  that pulls the barrel on first render, and `meta` carries the sync chrome the
 *  router needs before the chunk lands (a portal/public shell, or `ungated`). */
export function lazyBarrel(
  load: () => Promise<BarrelModule>,
  names: readonly string[],
  meta: Omit<ScreenEntry, 'component'> = {}
): DomainScreens {
  return Object.fromEntries(
    names.map((name) => [
      name,
      {
        ...meta,
        component: lazy(async () => ({
          default: entryOf((await load()).SCREENS[name]).component,
        })),
      },
    ])
  )
}
