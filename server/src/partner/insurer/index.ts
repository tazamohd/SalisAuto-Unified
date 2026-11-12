/** The insurer portal's route registration: one call from `app.ts`, beside
 *  `registerPartnerFoundation`. */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../../db/client'
import type { MediaStore } from '../../storage/media'
import { registerInsurerClaimRoutes } from './claims-routes'
import { registerInsurerNetworkRoutes } from './network-routes'
import { registerInsurerPaymentRoutes } from './payments-routes'
import { registerInsurerSurveyRoutes } from './survey-routes'
import { registerInsurerWorkshopRoutes } from './workshop-routes'

export interface InsurerPortalDeps {
  db: Database
  mediaStore: MediaStore
}

export function registerInsurerRoutes(app: FastifyInstance, deps: InsurerPortalDeps): void {
  registerInsurerClaimRoutes(app, deps)
  registerInsurerSurveyRoutes(app, deps)
  registerInsurerPaymentRoutes(app, { db: deps.db })
  registerInsurerNetworkRoutes(app, { db: deps.db })
  registerInsurerWorkshopRoutes(app, { db: deps.db })
}
