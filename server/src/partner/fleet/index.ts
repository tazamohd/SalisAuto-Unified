/** Partner portals · the fleet portal's route registration.
 *
 *  One call from `app.ts`, beside `registerPartnerFoundation`. */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../../db/client'
import { registerFleetRegistryRoutes } from './registry-routes'
import { registerFleetWorkRoutes } from './work-routes'
import { registerFleetWorkshopRoutes } from './workshop-routes'

export interface FleetPortalDeps {
  db: Database
}

export function registerFleetPortal(app: FastifyInstance, deps: FleetPortalDeps): void {
  registerFleetRegistryRoutes(app, deps)
  registerFleetWorkRoutes(app, deps)
  registerFleetWorkshopRoutes(app, deps)
}
