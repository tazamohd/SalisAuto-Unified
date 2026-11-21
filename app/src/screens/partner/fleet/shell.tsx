/** The chrome of the Fleet Partner portal: PortalShell bound to this surface.
 *
 *  Six destinations, so the shell draws them as its desktop rail (the design's
 *  sidebar) and carries the four daily ones — home, vehicles, request,
 *  approvals — on the phone's tab bar; billing and team stay one rail away.
 *  Nav items name no registry `screen`: this portal's screens are not in the
 *  role matrix yet, and an item that names one the matrix does not know is
 *  filtered out of everyone's nav. */
import { portalShellFor, type PortalConfig } from '@/components/shell/PortalShell'

export const FLEET_PARTNER_BASE = '/fleet-partner'

export const FLEET_PARTNER_CONFIG: PortalConfig = {
  base: FLEET_PARTNER_BASE,
  title: 'Fleet Partner',
  icon: 'Truck',
  nav: [
    { to: FLEET_PARTNER_BASE, icon: 'Home', label: 'Home', end: true, primary: true },
    { to: `${FLEET_PARTNER_BASE}/vehicles`, icon: 'Car', label: 'Vehicles & drivers', primary: true },
    { to: `${FLEET_PARTNER_BASE}/request`, icon: 'Plus', label: 'Request a service', primary: true },
    { to: `${FLEET_PARTNER_BASE}/approvals`, icon: 'CheckCircle', label: 'Approvals', primary: true },
    { to: `${FLEET_PARTNER_BASE}/billing`, icon: 'CreditCard', label: 'Invoices & contracts' },
    { to: `${FLEET_PARTNER_BASE}/settings`, icon: 'SlidersHorizontal', label: 'Team & limits' },
  ],
}

export const FleetPartnerShell = portalShellFor(FLEET_PARTNER_CONFIG)
