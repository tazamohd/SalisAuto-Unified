/** The chrome of the fleet manager's portal: PortalShell bound to this surface.
 *
 *  Three destinations: the dashboard, the estimates waiting for a decision, and
 *  the statement and payment page. Each names its registry screen, so a role
 *  without `portalfleet` sees no tab for it. */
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

export const FleetManagerShell = portalShellFor(FLEET_MANAGER_CONFIG)
