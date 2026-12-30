/** The insurer claims portal's chrome: «لوحة المطالبات», bound from the
 *  design's sidebar (INS*.Web) with `portalShellFor`, so the shell file itself
 *  is untouched. Six destinations is past the rail threshold, so desktop gets
 *  the side rail the design draws and a phone gets the tab bar.
 *
 *  Every destination is a built screen; none names a registry `screen`, so the
 *  portal's own sign-in decides who reaches it rather than the workshop role
 *  table, which knows nothing of an insurer's staff. */
import type { ReactNode } from 'react'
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

const PortalChrome = portalShellFor(INSURER_PORTAL_CONFIG)

/** Every control in the chrome (header links and buttons, the rail and the tab
 *  bar) is at least 44 by 44 px. The shared PortalShell sizes its header
 *  controls at 32 to 40 px; this wrapper lifts them for the insurer portal
 *  only, so no other portal's chrome moves. `contents` keeps the shell's own
 *  layout intact. */
const CONTROL_FLOOR =
  'contents [&_header_a]:min-h-11 [&_header_a]:min-w-11 [&_header_button]:min-h-11 [&_header_button]:min-w-11 [&_nav_a]:min-h-11 [&_nav_a]:min-w-11'

export function InsurerShell({ children }: { children: ReactNode }) {
  return (
    <div className={CONTROL_FLOOR}>
      <PortalChrome>{children}</PortalChrome>
    </div>
  )
}
