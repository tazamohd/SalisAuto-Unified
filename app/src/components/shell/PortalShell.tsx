import { lazy, Suspense, type ReactNode } from 'react'
import { RouteLoader } from './RouteLoader'

export type { PortalConfig, PortalNavItem } from './PortalFrame'

/** The portal chrome loads with the portal, not with the entry chunk — the same
 *  move `routes/index.tsx` makes for the Control Room's shell.
 *
 *  This component is the `Shell` the route table and the domain barrels name,
 *  and it stays one stable identity so `composeScreens` and
 *  `tests/unit/route-shells.test.ts` can compare the shell a barrel declares
 *  with the one a route renders. Everything else — the frame, and the
 *  `SURFACES` table that resolves which portal a route belongs to — lives in
 *  `./PortalFrame`, which nothing in the entry imports statically. Code that is
 *  already inside a portal chunk (the partner shells' `portalShellFor`) imports
 *  from `./PortalFrame` directly. */
const RoutedPortalFrame = lazy(() =>
  import('./PortalFrame').then((m) => ({ default: m.RoutedPortalFrame }))
)

/** The `Shell` the domain barrels declare: resolves the portal from the route. */
export function PortalShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<RouteLoader />}>
      <RoutedPortalFrame>{children}</RoutedPortalFrame>
    </Suspense>
  )
}
