/** The insurer claims portal's chrome: «لوحة المطالبات», bound from the
 *  design's sidebar (INS*.Web) with `portalShellFor`, so the shell file itself
 *  is untouched. Six destinations is past the rail threshold, so desktop gets
 *  the side rail the design draws and a phone gets the tab bar.
 *
 *  Every destination is a built screen; none names a registry `screen`, so the
 *  portal's own sign-in decides who reaches it rather than the workshop role
 *  table, which knows nothing of an insurer's staff. */
import { portalShellFor, type PortalConfig } from '@/components/shell/PortalShell'

export const INSURER_PORTAL_BASE = '/insurer-portal'

export const INSURER_ROUTES = {
  home: INSURER_PORTAL_BASE,
  claims: `${INSURER_PORTAL_BASE}/claims`,
  claim: `${INSURER_PORTAL_BASE}/claim`,
  network: `${INSURER_PORTAL_BASE}/network`,
  payments: `${INSURER_PORTAL_BASE}/payments`,
  settings: `${INSURER_PORTAL_BASE}/settings`,
  survey: `${INSURER_PORTAL_BASE}/survey`,
  review: `${INSURER_PORTAL_BASE}/review`,
} as const

export const INSURER_PORTAL_CONFIG: PortalConfig = {
  base: INSURER_PORTAL_BASE,
  title: 'Claims dashboard',
  icon: 'ShieldCheck',
  nav: [
    { to: INSURER_ROUTES.home, icon: 'Home', label: 'Home', end: true },
    { to: INSURER_ROUTES.claims, icon: 'ShieldCheck', label: 'Claims' },
    { to: INSURER_ROUTES.review, icon: 'ClipboardCheck', label: 'Approvals' },
    { to: INSURER_ROUTES.survey, icon: 'ScanLine', label: 'Surveys' },
    { to: INSURER_ROUTES.payments, icon: 'Receipt', label: 'Payments and settlements' },
    { to: INSURER_ROUTES.network, icon: 'Users', label: 'Workshop network' },
    { to: INSURER_ROUTES.settings, icon: 'SlidersHorizontal', label: 'Team and settings' },
  ],
}

export const InsurerShell = portalShellFor(INSURER_PORTAL_CONFIG)
