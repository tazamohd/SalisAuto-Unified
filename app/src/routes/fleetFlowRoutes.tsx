import { lazy, Suspense } from 'react'
import { RouteLoader } from '@/components/shell/RouteLoader'
import type { Shell } from '@/screens/registry'
import { lazyBarrel } from './lazyScreens'

/** The fleet flow's routes (U3). The garage's screens wear the staff shell;
 *  the fleet manager's three wear the fleet portal's own chrome, loaded with
 *  the first of them rather than with the entry chunk (which sits near its
 *  size budget). `routes/index.tsx` routes the table below with
 *  PARTS_FLOW_ROUTES, behind `RequireAccess`, and the registry reads it here. */
function lazyShell(load: () => Promise<{ default: Shell }>): Shell {
  const Chunk = lazy(load)
  return ({ children }) => (
    <Suspense fallback={<RouteLoader />}>
      <Chunk>{children}</Chunk>
    </Suspense>
  )
}
const FleetManagerShell = lazyShell(() =>
  import('@/screens/fleet/fleetManagerShell').then((m) => ({ default: m.FleetManagerShell }))
)

export const FLEET_FLOW_ROUTES = [
  { name: 'Fleet-Check-In', path: '/fleet-check-in' },
  { name: 'Fleet-Estimate', path: '/fleet-estimate' },
  { name: 'Fleet-Repair-QC', path: '/fleet-repair-qc' },
  { name: 'Fleet-Release', path: '/fleet-release' },
  { name: 'Fleet-Billing', path: '/fleet-billing' },
  { name: 'Fleet-Manager-Home', path: '/fleet-manager' },
  { name: 'Fleet-Manager-Approvals', path: '/fleet-manager/approvals' },
  { name: 'Fleet-Manager-Statement', path: '/fleet-manager/statement' },
] as const

const isPortal = (name: string) => name.startsWith('Fleet-Manager-')

/** The lazy domain entries, keyed like `SCREEN_ENTRIES`. */
export function fleetFlowScreenEntries() {
  return {
    'fleet-flow': lazyBarrel(
      () => import('@/screens/domains/fleet-flow'),
      FLEET_FLOW_ROUTES.map((route) => route.name).filter((name) => !isPortal(name))
    ),
    'fleet-flow-portal': lazyBarrel(
      () => import('@/screens/domains/fleet-flow'),
      FLEET_FLOW_ROUTES.map((route) => route.name).filter(isPortal),
      { shell: FleetManagerShell }
    ),
  }
}
