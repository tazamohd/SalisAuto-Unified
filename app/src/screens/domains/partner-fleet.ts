/** Screens of the Fleet Partner portal — the fleet/rental company's own surface:
 *  dashboard, vehicles and drivers, a new service request, the approvals queue,
 *  invoices and contracts, and team and limits.
 *
 *  The portal's rail and tab bar (`partner/fleet/shell.tsx`) are bound in the
 *  route table rather than here. Routes: `/fleet-partner`,
 *  `/fleet-partner/vehicles`, `/request`, `/approvals`, `/billing`,
 *  `/settings`. */
import type { DomainScreens } from '../registry'
import { FleetPartnerHome } from '../partner/fleet/FleetPartnerHome'
import { FleetPartnerVehicles } from '../partner/fleet/FleetPartnerVehicles'
import { FleetPartnerRequest } from '../partner/fleet/FleetPartnerRequest'
import { FleetPartnerApprovals } from '../partner/fleet/FleetPartnerApprovals'
import { FleetPartnerBilling } from '../partner/fleet/FleetPartnerBilling'
import { FleetPartnerSettings } from '../partner/fleet/FleetPartnerSettings'

export const SCREENS: DomainScreens = {
  'Fleet-Partner-Home': { component: FleetPartnerHome },
  'Fleet-Partner-Vehicles': { component: FleetPartnerVehicles },
  'Fleet-Partner-Request': { component: FleetPartnerRequest },
  'Fleet-Partner-Approvals': { component: FleetPartnerApprovals },
  'Fleet-Partner-Billing': { component: FleetPartnerBilling },
  'Fleet-Partner-Settings': { component: FleetPartnerSettings },
}
