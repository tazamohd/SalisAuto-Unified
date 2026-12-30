/** Screens of the fleet flow (U3): the garage's four (check-in, estimate,
 *  repair and QC, release), the fleet manager's three in the fleet portal
 *  (dashboard, approvals, statement and payment) and finance's fleet billing.
 *
 *  The portal's chrome (`screens/fleet/fleetManagerShell.tsx`) and the route
 *  table (`routes/fleetFlowRoutes.tsx`) are bound outside this barrel. Routes:
 *  `/fleet-check-in`, `/fleet-estimate`, `/fleet-repair-qc`, `/fleet-release`,
 *  `/fleet-billing`, and the portal's `/fleet-manager`,
 *  `/fleet-manager/approvals`, `/fleet-manager/statement`. */
import type { DomainScreens } from '../registry'
import { FleetCheckIn } from '../fleet/FleetCheckIn'
import { FleetEstimate } from '../fleet/FleetEstimate'
import { FleetRepairQc } from '../fleet/FleetRepairQc'
import { FleetRelease } from '../fleet/FleetRelease'
import { FleetFinanceBilling } from '../fleet/FleetFinanceBilling'
import { FleetManagerHome } from '../fleet/FleetManagerHome'
import { FleetManagerApprovals } from '../fleet/FleetManagerApprovals'
import { FleetManagerStatement } from '../fleet/FleetManagerStatement'

export const SCREENS: DomainScreens = {
  'Fleet-Check-In': { component: FleetCheckIn },
  'Fleet-Estimate': { component: FleetEstimate },
  'Fleet-Repair-QC': { component: FleetRepairQc },
  'Fleet-Release': { component: FleetRelease },
  'Fleet-Billing': { component: FleetFinanceBilling },
  'Fleet-Manager-Home': { component: FleetManagerHome },
  'Fleet-Manager-Approvals': { component: FleetManagerApprovals },
  'Fleet-Manager-Statement': { component: FleetManagerStatement },
}
