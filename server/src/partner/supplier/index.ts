/** Partner Portals · supplier - route registration. One call from `app.ts`,
 *  beside `registerPartnerFoundation`. */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../../db/client'
import { registerSupplierCatalogRoutes } from './catalog-routes'
import { registerSupplierFinanceRoutes } from './finance-routes'
import { registerSupplierOrderRoutes } from './orders-routes'
import { registerSupplierOverviewRoutes } from './overview-routes'
import { registerSupplierRequestRoutes } from './requests-routes'
import { registerSupplierVendorLinkRoutes } from './vendor-link-routes'

export function registerSupplierRoutes(app: FastifyInstance, deps: { db: Database }): void {
  registerSupplierOverviewRoutes(app, deps)
  registerSupplierRequestRoutes(app, deps)
  registerSupplierOrderRoutes(app, deps)
  registerSupplierCatalogRoutes(app, deps)
  registerSupplierFinanceRoutes(app, deps)
  registerSupplierVendorLinkRoutes(app, deps)
}
