import { lazy, Suspense } from 'react'
import { Route } from 'react-router'
import { CustomerAppShell } from '@/components/shell/LazyCustomerAppShell'
import { RouteLoader } from '@/components/shell/RouteLoader'
import type { ScreenEntry, Shell } from '@/screens/registry'
import { RequireAccess } from './RequireAccess'
import { lazyBarrel } from './lazyScreens'

/** A partner portal's chrome, loaded with its first screen rather than with
 *  the entry chunk (which sits near its size budget). */
function lazyShell(load: () => Promise<{ default: Shell }>): Shell {
  const Chunk = lazy(load)
  return ({ children }) => (
    <Suspense fallback={<RouteLoader />}>
      <Chunk>{children}</Chunk>
    </Suspense>
  )
}
const FleetPartnerShell = lazyShell(() =>
  import('@/screens/partner/fleet/shell').then((m) => ({ default: m.FleetPartnerShell }))
)
const InsurerShell = lazyShell(() =>
  import('@/screens/partner/insurance/shell').then((m) => ({ default: m.InsurerShell }))
)
const SupplierPartnerShell = lazyShell(() =>
  import('@/screens/partner/supplier/shell').then((m) => ({ default: m.SupplierPartnerShell }))
)

/** Partner portals (fleet, insurer, supplier) and their onboarding screens.
 *  The portal screens are gated; the onboarding ones are reached before sign-in. */
const PARTNER_PORTAL_ROUTES: ReadonlyArray<{ name: string; path: string }> = [
  { name: 'Fleet-Partner-Home', path: '/fleet-partner' },
  { name: 'Fleet-Partner-Vehicles', path: '/fleet-partner/vehicles' },
  { name: 'Fleet-Partner-Request', path: '/fleet-partner/request' },
  { name: 'Fleet-Partner-Approvals', path: '/fleet-partner/approvals' },
  { name: 'Fleet-Partner-Billing', path: '/fleet-partner/billing' },
  { name: 'Fleet-Partner-Settings', path: '/fleet-partner/settings' },
  { name: 'Insurer-Home', path: '/insurer-portal' },
  { name: 'Insurer-Claims', path: '/insurer-portal/claims' },
  { name: 'Insurer-Claim-Detail', path: '/insurer-portal/claim' },
  { name: 'Insurer-Network', path: '/insurer-portal/network' },
  { name: 'Insurer-Payments', path: '/insurer-portal/payments' },
  { name: 'Insurer-Settings', path: '/insurer-portal/settings' },
  { name: 'Insurer-Survey', path: '/insurer-portal/survey' },
  { name: 'Supplier-Partner-Home', path: '/supplier-partner' },
  { name: 'Supplier-Partner-Requests', path: '/supplier-partner/requests' },
  { name: 'Supplier-Partner-Orders', path: '/supplier-partner/orders' },
  { name: 'Supplier-Partner-Catalog', path: '/supplier-partner/catalog' },
  { name: 'Supplier-Partner-Finance', path: '/supplier-partner/finance' },
  { name: 'Supplier-Partner-Delivery', path: '/supplier-partner/delivery' },
  { name: 'Partner-Portal-States', path: '/partners/states' },
]
/** The insurance payer flow's other three screens (I1, I3, I4). They are not a
 *  partner portal, but they ride this table so the route file `index.tsx` stays
 *  under its line budget: the garage's claim on the job card (`?job=`), the
 *  finance settlement of insurer invoices, and the policyholder's tracker
 *  (`?id=`, in the customer frame). I2 is `Insurer-Review`, in the insurer's shell. */
export const INSURANCE_FLOW_ROUTES = [
  { name: 'Insurer-Review', path: '/insurer-portal/review' },
  { name: 'Insurance-Job-Claim', path: '/insurance-claim' },
  { name: 'Insurance-Settlement', path: '/insurance-settlement' },
  { name: 'Customer-Claim-Tracker', path: '/customer-app/claim' },
] as const
const PARTNER_ONBOARDING_ROUTES: ReadonlyArray<{ name: string; path: string }> = [
  { name: 'Partner-Sign-In', path: '/partners/sign-in' },
  { name: 'Partner-Join', path: '/partners/join' },
  { name: 'Partner-Invite', path: '/partners/invite' },
]


/** The lazy domain entries for the partner portals, keyed like `SCREEN_ENTRIES`. */
export function partnerScreenEntries() {
  return {
  'partner-fleet': lazyBarrel(
    () => import('@/screens/domains/partner-fleet'),
    PARTNER_PORTAL_ROUTES.filter((r) => r.name.startsWith('Fleet-Partner-')).map((r) => r.name),
    { shell: FleetPartnerShell }
  ),
  'partner-insurance': lazyBarrel(
    () => import('@/screens/domains/partner-insurance'),
    [...PARTNER_PORTAL_ROUTES.filter((r) => r.name.startsWith('Insurer-')).map((r) => r.name), 'Insurer-Review'],
    { shell: InsurerShell }
  ),
  'partner-supplier': lazyBarrel(
    () => import('@/screens/domains/partner-supplier'),
    PARTNER_PORTAL_ROUTES.filter((r) => r.name.startsWith('Supplier-Partner-')).map((r) => r.name),
    { shell: SupplierPartnerShell }
  ),
  'insurance-flow': lazyBarrel(
    () => import('@/screens/domains/insurance-flow'),
    ['Insurance-Job-Claim', 'Insurance-Settlement']
  ),
  'insurance-flow-customer': lazyBarrel(
    () => import('@/screens/domains/insurance-flow'),
    ['Customer-Claim-Tracker'],
    { shell: CustomerAppShell }
  ),
  'partner-onboarding': lazyBarrel(
    () => import('@/screens/domains/partner-onboarding'),
    PARTNER_ONBOARDING_ROUTES.map((r) => r.name),
    { shell: null, ungated: true }
  ),
  'partner-states': lazyBarrel(() => import('@/screens/domains/partner-onboarding'), [
    'Partner-Portal-States',
  ]),
  }
}

/** The route elements for the partner portals. Portal screens are gated and
 *  wear their portal's chrome; onboarding screens are reached before sign-in. */
export function partnerRouteElements(entries: Readonly<Record<string, ScreenEntry | undefined>>) {
  return [
    ...PARTNER_PORTAL_ROUTES.map(({ name, path }) => {
      const entry = entries[name]
      const Screen = entry?.component
      return (
        <Route
          key={name}
          path={path}
          element={
            <RequireAccess screen={name} shell={entry?.shell}>
              {Screen ? <Screen /> : null}
            </RequireAccess>
          }
        />
      )
    }),
    ...INSURANCE_FLOW_ROUTES.map(({ name, path }) => {
      const entry = entries[name]
      const Screen = entry?.component
      return (
        <Route
          key={name}
          path={path}
          element={
            <RequireAccess screen={name} shell={entry?.shell}>
              {Screen ? <Screen /> : null}
            </RequireAccess>
          }
        />
      )
    }),
    ...PARTNER_ONBOARDING_ROUTES.map(({ name, path }) => {
      const Screen = entries[name]?.component
      return (
        <Route
          key={name}
          path={path}
          element={<Suspense fallback={<RouteLoader />}>{Screen ? <Screen /> : null}</Suspense>}
        />
      )
    }),
  ]
}
