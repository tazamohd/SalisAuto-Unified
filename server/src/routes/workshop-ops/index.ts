/** BLK-013 wave 2 · pack AC — workshop operations A. One registration for the
 *  whole pack, so `app.ts` gains one line rather than eight. */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../../db/client'
import type { IntegrationConfig } from '../../integrations/config'
import type { VisionScorer } from '../../integrations/vision'
import type { MediaStore } from '../../storage/media'
import { registerLoanerRoutes } from './loaners'
import { registerServiceBayRoutes } from './service-bays'
import { registerTechnicianBoardRoutes } from './technician-board'
import { registerServiceTemplateRoutes } from './service-templates'
import { registerTyreRoutes } from './tyres'
import { registerVehicleChecklistRoutes } from './vehicle-checklists'
import { registerVehicleStorageRoutes } from './vehicle-storage'
import { registerWalkaroundRoutes } from './walkarounds'
import { registerWorkshopQcRoutes } from './workshop-qc'

export interface WorkshopOpsDeps {
  db: Database
  mediaStore: MediaStore
  vision: VisionScorer
  config: IntegrationConfig
}

export function registerWorkshopOpsRoutes(app: FastifyInstance, deps: WorkshopOpsDeps): void {
  registerServiceBayRoutes(app, deps)
  registerTechnicianBoardRoutes(app, deps)
  registerWorkshopQcRoutes(app, deps)
  registerVehicleChecklistRoutes(app, deps)
  registerWalkaroundRoutes(app, deps)
  registerServiceTemplateRoutes(app, deps)
  registerTyreRoutes(app, deps)
  registerVehicleStorageRoutes(app, deps)
  registerLoanerRoutes(app, deps)
}
