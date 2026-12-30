/** The chrome of every screen that would wear the operational shell.
 *
 *  A technician's workspace is the portal: its tabs, its rail and the identity
 *  block that belong to that role. The workshop screens they open used to draw
 *  the operational shell, so their menu changed from one screen to the next
 *  (RT5).
 *
 *  This shell is **role-aware** rather than route-aware, and it has to be:
 *  `/technician-schedule` is a technician screen for the technician and a
 *  workshop screen for the service advisor who plans the week. `RequireAccess`
 *  uses it wherever a route names no other shell.
 *
 *  The technician gets the portal, with a way back on a phone; everyone else
 *  keeps the operational shell.
 */
import type { ReactNode } from 'react'
import { useSession } from '@/providers/SessionProvider'
import { AppShell } from './AppShell'
import { PortalShell } from './PortalShell'

export function TechnicianShell({ children }: { children: ReactNode }) {
  const { role } = useSession()
  return role === 'technician' ? <PortalShell back>{children}</PortalShell> : <AppShell>{children}</AppShell>
}
