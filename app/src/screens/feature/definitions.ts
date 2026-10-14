import type { FeatureDef } from './types'
import { VEHICLE_SERVICE_DEFS } from './definitions/vehicle-service'
import { EMERGING_ENTERPRISE_DEFS } from './definitions/emerging-enterprise'
import { OPERATIONS_DEFS } from './definitions/operations'
import { TECHNICIANS_PROCUREMENT_DEFS } from './definitions/technicians-procurement'
import { PORTALS_PEOPLE_DEFS } from './definitions/portals-people'
import { FINANCE_COMPLIANCE_DEFS } from './definitions/finance-compliance'
import { AI_PLATFORM_DEFS } from './definitions/ai-platform'

/** Feature screens rendered through the kit.
 *
 *  Content comes from each screen's reference screenshot in
 *  `project/spec-shots/` and its spec in `project/spec/`. Where the reference
 *  app shows an empty state (many of these features are not yet populated
 *  there), the empty state is reproduced honestly rather than filled with
 *  invented rows.
 *
 *  Colours follow the design system, not the screenshots: the reference app
 *  uses green for "In Stock" and purple for some metric icons, both forbidden
 *  by handoff README §7. Blue carries positive/neutral, orange carries
 *  attention. */
export const FEATURE_DEFS: readonly FeatureDef[] = [
  ...VEHICLE_SERVICE_DEFS,
  ...EMERGING_ENTERPRISE_DEFS,
  ...OPERATIONS_DEFS,
  ...TECHNICIANS_PROCUREMENT_DEFS,
  ...PORTALS_PEOPLE_DEFS,
  ...FINANCE_COMPLIANCE_DEFS,
  ...AI_PLATFORM_DEFS,
]

/** route → definition, for the router. */
export const FEATURE_DEF_BY_ROUTE = new Map(FEATURE_DEFS.map((def) => [def.route, def]))
