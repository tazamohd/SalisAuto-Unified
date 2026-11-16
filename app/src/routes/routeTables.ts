import type { ScreenMeta, SpecScreenRef } from '@/data/types'

/** The generated route tables (every designed screen and the feature map's
 *  routing refs, ~52 kB) are fetched as one chunk instead of riding in the
 *  entry. Nothing renders a route until they land, so no URL is ever judged
 *  against a half-built table; a screen's own chunk loads after, as before. */
interface RouteTables {
  SCREENS: readonly ScreenMeta[]
  SPEC_SCREENS: readonly SpecScreenRef[]
}
let routeTables: RouteTables | null = null
let routeTablesLoad: Promise<void> | null = null

/** Reads the tables, suspending to the nearest boundary while they load. A
 *  failed fetch is dropped so the next render retries it. */
export function useRouteTables(): RouteTables {
  if (routeTables) return routeTables
  routeTablesLoad ??= Promise.all([
    import('@/data/generated/screens'),
    import('@/data/generated/spec-screens'),
  ]).then(
    ([screens, specs]) => {
      routeTables = { SCREENS: screens.SCREENS, SPEC_SCREENS: specs.SPEC_SCREENS }
    },
    (error: unknown) => {
      routeTablesLoad = null
      throw error
    }
  )
  throw routeTablesLoad
}
