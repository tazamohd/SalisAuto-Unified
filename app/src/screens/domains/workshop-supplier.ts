/** Screens of the workshop's side of the supplier flow (spec ids 290-294).
 *
 *  What a workshop's own staff see of the partner suppliers: the offers on a
 *  parts request, the delivery of a purchase order they sent, and the invoices
 *  that come back. They run in the ordinary workshop shell on the `network` and
 *  `procurement` modules; the supplier portal that writes these rows is
 *  `partner-supplier`. Each is a spec screen, routed by the spec route loop. */
import type { DomainScreens } from '../registry'
import { WorkshopSupplierDeliveries } from '../network/workshop-supplier/SupplierDeliveries'
import { WorkshopSupplierDelivery } from '../network/workshop-supplier/SupplierDelivery'
import { WorkshopSupplierInvoice } from '../network/workshop-supplier/SupplierInvoice'
import { WorkshopSupplierInvoices } from '../network/workshop-supplier/SupplierInvoices'
import { WorkshopSupplierOffers } from '../network/workshop-supplier/SupplierOffers'

export const SCREENS: DomainScreens = {
  'Workshop-Supplier-Offers': WorkshopSupplierOffers,
  'Workshop-Supplier-Deliveries': WorkshopSupplierDeliveries,
  'Workshop-Supplier-Delivery': WorkshopSupplierDelivery,
  'Workshop-Supplier-Invoices': WorkshopSupplierInvoices,
  'Workshop-Supplier-Invoice': WorkshopSupplierInvoice,
}
