/** The chrome of the fleet manager's portal: PortalShell bound to this surface.
 *
 *  Three destinations: the dashboard, the estimates waiting for a decision, and
 *  the statement and payment page. Each names its registry screen, so a role
 *  without `portalfleet` sees no tab for it. */
import type { ReactNode } from 'react'
import { portalShellFor, type PortalConfig } from '@/components/shell/PortalShell'

export const FLEET_MANAGER_BASE = '/fleet-manager'

export const FLEET_MANAGER_CONFIG: PortalConfig = {
  base: FLEET_MANAGER_BASE,
  title: 'Fleet Manager',
  icon: 'Truck',
  nav: [
    { to: FLEET_MANAGER_BASE, icon: 'LayoutDashboard', label: 'Fleet dashboard', end: true, screen: 'Fleet-Manager-Home' },
    { to: `${FLEET_MANAGER_BASE}/approvals`, icon: 'CheckCircle', label: 'Approvals', screen: 'Fleet-Manager-Approvals' },
    { to: `${FLEET_MANAGER_BASE}/statement`, icon: 'CreditCard', label: 'Statement and payment', screen: 'Fleet-Manager-Statement' },
  ],
}

const PortalChrome = portalShellFor(FLEET_MANAGER_CONFIG)

/** Every control in the chrome (the header's links and buttons, the inline
 *  tabs, the rail and the bottom tab bar) is at least 44 by 44 px. The shared
 *  PortalShell sizes its header controls at 32 to 40 px for the portals that
 *  chose that; this wrapper lifts them for the fleet portal only, so no other
 *  portal's chrome moves. `contents` keeps the shell's own layout intact. */
const CONTROL_FLOOR =
  'contents [&_header_a]:min-h-11 [&_header_a]:min-w-11 [&_header_button]:min-h-11 [&_header_button]:min-w-11 [&_nav_a]:min-h-11 [&_nav_a]:min-w-11'

export function FleetManagerShell({ children }: { children: ReactNode }) {
  return (
    <div className={CONTROL_FLOOR}>
      <PortalChrome>{children}</PortalChrome>
    </div>
  )
}
