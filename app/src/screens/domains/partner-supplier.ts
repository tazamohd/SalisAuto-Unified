/** Screens owned by the supplier partner lane.
 *
 *  The portal a parts supplier's staff use: dashboard, part requests, orders
 *  and delivery, catalogue and prices, invoices and returns, and the driver's
 *  delivery view. Separate from the older `screens/portals/SupplierPortal*`.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the
 *  other domains and refuses to let two of them claim the same screen name. All
 *  six screens render inside the supplier portal's own bound shell. */
import type { DomainScreens } from '../registry'
import { SupplierPartnerHome } from '../partner/supplier/SupplierPartnerHome'
import { SupplierPartnerRequests } from '../partner/supplier/SupplierPartnerRequests'
import { SupplierPartnerOrders } from '../partner/supplier/SupplierPartnerOrders'
import { SupplierPartnerCatalog } from '../partner/supplier/SupplierPartnerCatalog'
import { SupplierPartnerFinance } from '../partner/supplier/SupplierPartnerFinance'
import { SupplierPartnerDelivery } from '../partner/supplier/SupplierPartnerDelivery'

export const SCREENS: DomainScreens = {
  'Supplier-Partner-Home': { component: SupplierPartnerHome },
  'Supplier-Partner-Requests': { component: SupplierPartnerRequests },
  'Supplier-Partner-Orders': { component: SupplierPartnerOrders },
  'Supplier-Partner-Catalog': { component: SupplierPartnerCatalog },
  'Supplier-Partner-Finance': { component: SupplierPartnerFinance },
  'Supplier-Partner-Delivery': { component: SupplierPartnerDelivery },
}
