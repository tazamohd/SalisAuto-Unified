import { Navigate, useLocation } from 'react-router'
import { useEffect, type ReactNode } from 'react'
import { useSession } from '@/providers/SessionProvider'
import { TechnicianShell } from '@/components/shell/TechnicianShell'
import { CustomerAppShell } from '@/components/shell/LazyCustomerAppShell'
import type { Shell } from '@/screens/registry'
import { PILOT_SCREENS } from '@/lib/pilot-screens'
import { technicianVersionOf } from '@/lib/technician-routes'

/** Guards an operational route.
 *
 *  Four outcomes, and the differences between them are the point:
 *
 *  - **Still deciding.** In live mode the stored refresh token is being
 *    exchanged. Rendering the login screen here would flash it at somebody who
 *    turns out to be signed in, so the route waits instead.
 *  - **Session ended.** A session that existed has expired or been revoked →
 *    `/session-expired`, which says so. Sending them to `/login` would read as
 *    "you were never signed in", and the difference matters when the cause was
 *    an administrator revoking the session.
 *  - **Never signed in** → `/login`.
 *  - **Signed in, wrong role** → `/unauthorized`. A redirect to `/login` would
 *    be a lie: they proved who they are, and the answer is still no.
 *  - **Signed in on a password an administrator reset** → `/force-password-change`
 *    (OC-05/T13). Before the role check, because the answer does not depend on
 *    the role: the server refuses every screen to this session, so routing on
 *    whether the role *would* have been allowed would send some of them to
 *    `/unauthorized` for a reason that is not the real one.
 *
 *  **This is convenience, not security.** Every one of these decisions is made
 *  again on the server, from the same matrix, on every request. Editing the
 *  role in `localStorage` reshapes the sidebar and changes nothing the API will
 *  do — and in live mode the role comes from a signed token, so it is not
 *  editable at all. A guard that only lives in the client is a guard an
 *  attacker skips by not using the client.
 */
export function RequireAccess({
  screen,
  children,
  shell,
}: {
  /** Screen name as used in SCREEN_MODULE, e.g. "JobCards". */
  screen: string
  children: ReactNode
  /** Which chrome to render inside.
   *
   *  Three meanings, and they are deliberately distinct: omitted is the
   *  operational shell (the technician's own shell for a technician), `null` is no chrome at all, and a component is whatever
   *  the owning domain supplies. The last one exists because `PortalShell`,
   *  `PublicShell` and `KioskShell` are not built yet — a string union naming
   *  them would be a file every portal and website agent had to edit at the
   *  same moment to add its own case. The customer app keeps its string for the
   *  same reason it always had one: it is a separate surface with its own 430px
   *  frame and bottom tab bar, not the operational shell. */
  shell?: 'app' | 'customer-app' | Shell | null
}) {
  const { role, signedIn, canScreen, featureOff, status, expired, mustChangePassword } = useSession()
  const location = useLocation()

  /* Marks the document while a pilot-flow screen is open so the phone
   * touch-target rule in styles/index.css reaches it and nothing else. An
   * attribute rather than a wrapper element: a wrapper would sit between the
   * shell's <main> and the screen and change what `space-y-*` and `:first-child`
   * see. */
  const pilot = PILOT_SCREENS.has(screen)
  useEffect(() => {
    if (!pilot) return
    document.body.setAttribute('data-pilot-touch', '')
    return () => document.body.removeAttribute('data-pilot-touch')
  }, [pilot])

  if (status === 'loading') {
    /* Deliberately nothing rather than a spinner: this resolves in one request
     * and a flash of loading chrome is worse than a frame of blank. */
    return null
  }
  if (expired) {
    return <Navigate to="/session-expired" state={{ from: location.pathname }} replace />
  }
  if (!signedIn) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  /* The one screen such a session may open is the one it is being sent to, so
   * the guard must not bounce it there from itself. */
  if (mustChangePassword && screen !== 'ForcePasswordChange') {
    return <Navigate to="/force-password-change" replace />
  }
  if (!canScreen(screen)) {
    return <Navigate to="/unauthorized" replace />
  }
  /* A feature the tenant has switched off is the same answer as a screen the
   * role cannot open: they are signed in, and the page is not theirs to see. */
  if (featureOff(screen)) {
    return <Navigate to="/unauthorized" replace />
  }
  /* A technician gets their own version of the pages that have one (RT5).
   * After the checks above, and only onto a page they may open, so nothing
   * opens or closes for anyone. */
  const own = role === 'technician' ? technicianVersionOf(location.pathname) : undefined
  if (own && canScreen(own.screen) && !featureOff(own.screen)) {
    return <Navigate to={{ pathname: own.route, search: location.search, hash: location.hash }} replace />
  }
  const Chrome = resolveShell(shell)
  return Chrome ? <Chrome>{children}</Chrome> : <>{children}</>
}

function resolveShell(shell: 'app' | 'customer-app' | Shell | null | undefined): Shell | null {
  /* The operational shell, or the technician's own for a technician (RT5):
   * chosen here once, not route by route. */
  if (shell === undefined || shell === 'app') return TechnicianShell
  if (shell === 'customer-app') return CustomerAppShell
  return shell
}
