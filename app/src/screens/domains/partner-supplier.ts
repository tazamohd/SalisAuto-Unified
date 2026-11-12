/** Screens of the supplier portal (module `partnersupplier`).
 *
 *  A parts supplier that works with many workshops: the price requests they
 *  send, the purchase orders, the catalogue, the invoices and the deliveries.
 *  The supplier's home board is not a screen of its own: it is registered in
 *  `screens/partner/kind-homes.ts` and shown on `/partner`. */
import type { DomainScreens } from '../registry'
import { PartnerShell } from '@/components/shell/PartnerShell'
import { SupplierCatalog } from '../partner/supplier/SupplierCatalog'
import { SupplierDelivery } from '../partner/supplier/SupplierDelivery'
import { SupplierFinance } from '../partner/supplier/SupplierFinance'
import { SupplierOrders } from '../partner/supplier/SupplierOrders'
import { SupplierRequests } from '../partner/supplier/SupplierRequests'

export const SCREENS: DomainScreens = {
  'Partner-Supplier-Requests': { component: SupplierRequests, shell: PartnerShell },
  'Partner-Supplier-Orders': { component: SupplierOrders, shell: PartnerShell },
  'Partner-Supplier-Delivery': { component: SupplierDelivery, shell: PartnerShell },
  'Partner-Supplier-Catalog': { component: SupplierCatalog, shell: PartnerShell },
  'Partner-Supplier-Finance': { component: SupplierFinance, shell: PartnerShell },
}
