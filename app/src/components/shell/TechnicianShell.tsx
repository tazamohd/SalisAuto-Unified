/** The chrome the technician's own screens wear.
 *
 *  The technician's workspace is the portal: its tabs, its rail and the
 *  identity block that belong to that role. Two of the technician's screens
 *  are workshop screens — the schedule and the knowledge base — and they used
 *  to draw the operational shell, so the technician's chrome changed shape
 *  every time they opened one: the operational sidebar here, the portal tabs
 *  there. That is the one place a technician's experience fell between two
 *  shells (4.3.3 · RT5).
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
