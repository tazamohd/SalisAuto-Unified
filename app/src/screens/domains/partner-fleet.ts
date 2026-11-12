/** Screens of the fleet partner portal (`kind: fleet`, module `partnerfleet`).
 *
 *  A barrel of its own, beside the foundation's `partner.ts`, so the portal's
 *  agent and the foundation's never edit the same file. The names are the ones
 *  `data/partner-nav.ts` already lists, which is why the nav items appear the
 *  moment these are registered and mapped to a module. The fleet's home is not
 *  here: it is `FleetHome`, shown by `Partner-Home` through `KIND_HOMES`. */
import type { DomainScreens } from '../registry'
import { PartnerShell } from '@/components/shell/PartnerShell'
import { FleetApprovals } from '../partner/fleet/FleetApprovals'
import { FleetBilling } from '../partner/fleet/FleetBilling'
import { FleetRequest } from '../partner/fleet/FleetRequest'
import { FleetSettings } from '../partner/fleet/FleetSettings'
import { FleetVehicles } from '../partner/fleet/FleetVehicles'

export const SCREENS: DomainScreens = {
  'Partner-Fleet-Vehicles': { component: FleetVehicles, shell: PartnerShell },
  'Partner-Fleet-Request': { component: FleetRequest, shell: PartnerShell },
  'Partner-Fleet-Approvals': { component: FleetApprovals, shell: PartnerShell },
  'Partner-Fleet-Billing': { component: FleetBilling, shell: PartnerShell },
  'Partner-Fleet-Settings': { component: FleetSettings, shell: PartnerShell },
}
