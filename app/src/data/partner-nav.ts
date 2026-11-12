import type { PartnerKind } from '@contract'

/** The partner portals' navigation, one table per kind.
 *
 *  Transcribed from the boards' sidebars (`project/partner-portals/INSHome`,
 *  `FLTHome`, `SUPHome`): the groups, the order, and the Arabic names. The
 *  table lists every destination the boards draw, including the ones the
 *  portal agents have not built yet.
 *
 *  That is safe because the shell shows an item only when
 *  `canScreen(item.screen)` is true, and `canScreen` fails closed for a screen
 *  with no `SCREEN_MODULE` entry. So a destination appears in the nav at the
 *  moment its screen is registered and mapped to a module — and never as a
 *  link that lands on a placeholder. The agent who builds a screen does not
 *  touch this file; the item is already here, waiting for its screen name.
 *
 *  Only `Partner-Home` is a foundation screen. The rest are named here so
 *  that the portal agents and the shell agree on the screen names:
 *  `Partner-<Kind>-<Name>`.
 *
 *  Routes are logical paths with no direction in them; the shell mirrors on
 *  its own. */
export interface PartnerNavItem {
  key: string
  /** English source string, translated at render. */
  en: string
  ar: string
  /** lucide icon name; must exist in `components/ui/icon-registry.ts`. */
  icon: string
  to: string
  /** Registry screen name — the key `canScreen` and `SCREEN_MODULE` use. */
  screen: string
  /** React Router `end` matching, for the home item. */
  end?: boolean
  /** Carried by the phone's bottom tab bar (four at most). */
  tab?: boolean
}

export interface PartnerNavGroup {
  key: string
  en: string
  ar: string
  items: readonly PartnerNavItem[]
}

/** The overview every kind lands on. Foundation-owned. */
const HOME: PartnerNavItem = {
  key: 'home',
  en: 'Home',
  ar: 'الرئيسية',
  icon: 'Home',
  to: '/partner',
  screen: 'Partner-Home',
  end: true,
  tab: true,
}

const insurer = (name: string, slug: string): { screen: string; to: string } => ({
  screen: `Partner-Insurer-${name}`,
  to: `/partner/insurer/${slug}`,
})
const fleet = (name: string, slug: string): { screen: string; to: string } => ({
  screen: `Partner-Fleet-${name}`,
  to: `/partner/fleet/${slug}`,
})
const supplier = (name: string, slug: string): { screen: string; to: string } => ({
  screen: `Partner-Supplier-${name}`,
  to: `/partner/supplier/${slug}`,
})

export const PARTNER_NAV: Readonly<Record<PartnerKind, readonly PartnerNavGroup[]>> = {
  insurer: [
    {
      key: 'claims',
      en: 'Claims',
      ar: 'المطالبات',
      items: [
        HOME,
        { key: 'claims', en: 'Claims', ar: 'المطالبات', icon: 'ClipboardList', tab: true, ...insurer('Claims', 'claims') },
        { key: 'surveys', en: 'Surveys', ar: 'المعاينات', icon: 'ClipboardCheck', tab: true, ...insurer('Surveys', 'surveys') },
        {
          key: 'payments',
          en: 'Payments and settlements',
          ar: 'المدفوعات والتسويات',
          icon: 'CreditCard',
          tab: true,
          ...insurer('Payments', 'payments'),
        },
      ],
    },
    {
      key: 'network',
      en: 'Network',
      ar: 'الشبكة',
      items: [
        { key: 'network', en: 'Workshop network', ar: 'شبكة الورش', icon: 'Building2', ...insurer('Network', 'network') },
        { key: 'settings', en: 'Team and settings', ar: 'الفريق والإعدادات', icon: 'Settings', ...insurer('Settings', 'settings') },
      ],
    },
  ],
  fleet: [
    {
      key: 'fleet',
      en: 'Fleet',
      ar: 'الأسطول',
      items: [
        HOME,
        { key: 'vehicles', en: 'Vehicles and drivers', ar: 'المركبات والسائقون', icon: 'Car', tab: true, ...fleet('Vehicles', 'vehicles') },
        { key: 'request', en: 'Service request', ar: 'طلب خدمة', icon: 'Wrench', tab: true, ...fleet('Request', 'request') },
        { key: 'approvals', en: 'Approvals', ar: 'الموافقات', icon: 'CheckCircle', tab: true, ...fleet('Approvals', 'approvals') },
      ],
    },
    {
      key: 'finance',
      en: 'Finance',
      ar: 'المالية',
      items: [
        { key: 'billing', en: 'Invoices and contracts', ar: 'الفواتير والعقود', icon: 'Receipt', ...fleet('Billing', 'billing') },
        { key: 'settings', en: 'Team and limits', ar: 'الفريق والحدود', icon: 'Settings', ...fleet('Settings', 'settings') },
      ],
    },
  ],
  supplier: [
    {
      key: 'sales',
      en: 'Sales',
      ar: 'المبيعات',
      items: [
        HOME,
        { key: 'requests', en: 'Parts requests', ar: 'طلبات القطع', icon: 'Package', tab: true, ...supplier('Requests', 'requests') },
        { key: 'orders', en: 'Orders and delivery', ar: 'الأوامر والتوصيل', icon: 'Truck', tab: true, ...supplier('Orders', 'orders') },
        { key: 'delivery', en: 'Driver app', ar: 'تطبيق السائق', icon: 'Smartphone', tab: true, ...supplier('Delivery', 'delivery') },
      ],
    },
    {
      key: 'store',
      en: 'Store',
      ar: 'المتجر',
      items: [
        { key: 'catalog', en: 'Catalogue and prices', ar: 'الكتالوج والأسعار', icon: 'Store', ...supplier('Catalog', 'catalog') },
        { key: 'finance', en: 'Invoices and returns', ar: 'الفواتير والمرتجعات', icon: 'Receipt', ...supplier('Finance', 'finance') },
      ],
    },
  ],
}

/** The rail's short label (Tablet boards): one word where the sidebar has a phrase. */
export const PARTNER_RAIL_LABEL: Readonly<Record<string, { en: string; ar: string }>> = {
  payments: { en: 'Payments', ar: 'المدفوعات' },
  network: { en: 'Network', ar: 'شبكة' },
  settings: { en: 'Team', ar: 'الفريق' },
  vehicles: { en: 'Vehicles', ar: 'المركبات' },
  billing: { en: 'Billing', ar: 'الفواتير' },
  requests: { en: 'Requests', ar: 'الطلبات' },
  orders: { en: 'Orders', ar: 'الأوامر' },
  delivery: { en: 'Driver', ar: 'السائق' },
  catalog: { en: 'Catalogue', ar: 'الكتالوج' },
  finance: { en: 'Invoices', ar: 'الفواتير' },
}
