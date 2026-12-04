/** The supplier partner portal's chrome: `portalShellFor` bound to the six
 *  destinations of the SUP* artboards' sidebar. The shell supplies the rail on
 *  desktop and the bottom bar on a phone; nothing here draws navigation.
 *
 *  No item names a registry `screen`: the role filter would otherwise ask
 *  `canScreen` about names the operational permission table does not carry,
 *  and remove every tab. The partner portal's own sign-in is the gate. */
import { portalShellFor, type PortalConfig } from '@/components/shell/PortalFrame'

export const SUPPLIER_BASE = '/supplier-partner'

export const SUPPLIER_ROUTES = {
  home: SUPPLIER_BASE,
  requests: `${SUPPLIER_BASE}/requests`,
  orders: `${SUPPLIER_BASE}/orders`,
  catalog: `${SUPPLIER_BASE}/catalog`,
  finance: `${SUPPLIER_BASE}/finance`,
  delivery: `${SUPPLIER_BASE}/delivery`,
} as const

export const SUPPLIER_PORTAL: PortalConfig = {
  base: SUPPLIER_BASE,
  title: 'Supplier partner portal',
  icon: 'Truck',
  nav: [
    { to: SUPPLIER_ROUTES.home, icon: 'Home', label: 'Supplier home', end: true },
    { to: SUPPLIER_ROUTES.requests, icon: 'ScanLine', label: 'Part requests' },
    { to: SUPPLIER_ROUTES.orders, icon: 'Truck', label: 'Orders and delivery' },
    { to: SUPPLIER_ROUTES.delivery, icon: 'Navigation', label: 'Driver app' },
    { to: SUPPLIER_ROUTES.catalog, icon: 'Package', label: 'Catalogue and prices' },
    { to: SUPPLIER_ROUTES.finance, icon: 'CreditCard', label: 'Invoices and returns' },
  ],
}

export const SupplierPartnerShell = portalShellFor(SUPPLIER_PORTAL)
