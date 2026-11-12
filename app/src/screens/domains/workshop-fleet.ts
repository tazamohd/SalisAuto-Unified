/** The workshop's own screens for working with fleet partners.
 *
 *  Staff screens in the normal workshop shell, not `PartnerShell`: the
 *  partner-side half is `partner-fleet.ts`. A bare component renders in the
 *  operational shell. */
import type { DomainScreens } from '../registry'
import { FleetAccounts } from '../workshop-fleet/FleetAccounts'
import { FleetApprovals } from '../workshop-fleet/FleetApprovals'
import { FleetRequests } from '../workshop-fleet/FleetRequests'

export const SCREENS: DomainScreens = {
  'Workshop-Fleet-Accounts': FleetAccounts,
  'Workshop-Fleet-Requests': FleetRequests,
  'Workshop-Fleet-Approvals': FleetApprovals,
}
