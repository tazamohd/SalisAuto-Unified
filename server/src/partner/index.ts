/** Partner Portals - the foundation's route registration.
 *
 *  One call from `app.ts`, after `registerAuth`. The portal agents add their
 *  own `register…Routes` beside it (docs/partner-portals/ARCHITECTURE.md);
 *  they do not edit these files. */
import type { FastifyInstance } from 'fastify'
import type { PartnerOnboarding } from '../auth/partner-onboarding'
import type { OtpTransport } from '../auth/otp'
import type { Database } from '../db/client'
import type { DocumentStore } from '../storage/documents'
import { registerPartnerRoutes } from './partner-routes'
import { registerPartnerPlatformRoutes } from './platform-routes'
import { registerPartnerPublicRoutes } from './public-routes'
import { registerWorkshopPartnerRoutes } from './workshop-routes'

export interface PartnerFoundationDeps {
  db: Database
  onboarding: PartnerOnboarding
  transport: OtpTransport
  documentStore: DocumentStore
}

export function registerPartnerFoundation(app: FastifyInstance, deps: PartnerFoundationDeps): void {
  registerPartnerPublicRoutes(app, { onboarding: deps.onboarding, documentStore: deps.documentStore })
  registerPartnerRoutes(app, { db: deps.db, transport: deps.transport })
  registerWorkshopPartnerRoutes(app, { db: deps.db })
  registerPartnerPlatformRoutes(app, { db: deps.db, transport: deps.transport, documentStore: deps.documentStore })
}

export { withPartner, requirePartnerGrant, requirePartnerKind, mayApproveHalalas, type PartnerContext } from './context'
