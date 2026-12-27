/** The chrome every operational screen wears.
 *
 *  The technician's workspace is the portal: its tabs, its rail and the
 *  identity block that belong to that role. A technician also opens workshop
 *  screens — the schedule, the knowledge base, the QC and inspection screens
 *  their job list links to — and those must not switch them to the operational
 *  sidebar, which lists modules that are not their workspace (4.3.3 · RT5).
 *  `RequireAccess` therefore draws this shell wherever it would have drawn
 *  `AppShell`.
 *
 *  This shell is **role-aware** rather than route-aware, and it has to be:
 *  `/technician-schedule` is a technician screen for the technician and a
 *  workshop screen for the service advisor who plans the week. The route
 *  table cannot decide which chrome a route wears, because the answer
 *  depends on who is standing in front of it.
 *
 *  The technician gets the portal; everyone else keeps the operational shell
 *  these screens have always drawn.
 */
import type { ReactNode } from 'react'
import { useSession } from '@/providers/SessionProvider'
import { AppShell } from './AppShell'
import { PortalShell } from './PortalShell'

export function TechnicianShell({ children }: { children: ReactNode }) {
  const { role } = useSession()
  return role === 'technician' ? <PortalShell>{children}</PortalShell> : <AppShell>{children}</AppShell>
}
