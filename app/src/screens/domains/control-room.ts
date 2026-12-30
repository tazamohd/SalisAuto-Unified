/** Screens of the Control Room (غرفة التحكم) — the SALIS AUTO platform
 *  operator's console over every tenant workshop (design: SALIS AUTO —
 *  Control Room, twenty boards).
 *
 *  **Only the orchestrator extends this barrel.** Screen agents build their
 *  screen as a file under `screens/control-room/` and stop there; adding it
 *  here, adding its key to `CONTROL_ROOM_ROUTED` in `screens/control-room/nav.ts`
 *  and its `SCREEN_MODULE` entry in `data/generated/rbac.ts` is one change,
 *  made once, so twenty screens never meet in this file.
 *
 *  Every name is the `screen` of its `CR_DESTINATIONS` entry in that nav
 *  table, which is also where its route comes from; `routes/index.tsx` routes
 *  whatever `CONTROL_ROOM_ROUTED` lists, inside `ControlRoomShell`. `composeScreens`
 *  refuses a name another domain already claims. */
import type { DomainScreens } from '../registry'
import { ControlRoomShell } from '../control-room/ControlRoomShell'
import { CRHome } from '../control-room/CRHome'
// Control Room · staff group
import { CRHelp } from '../control-room/CRHelp'
import { CRMore } from '../control-room/CRMore'
import { CRSecurity } from '../control-room/CRSecurity'
import { CRStaff } from '../control-room/CRStaff'
// Control Room · requests group
import { CRRequests } from '../control-room/CRRequests'
import { CRReview } from '../control-room/CRReview'
import { CRStates } from '../control-room/CRStates'
// Control Room · tickets group
import { CRComms } from '../control-room/CRComms'
import { CRTicket } from '../control-room/CRTicket'
import { CRTickets } from '../control-room/CRTickets'
import { CRWhatsApp } from '../control-room/CRWhatsApp'
// Control Room · tenants group
import { CRBilling } from '../control-room/CRBilling'
import { CRPartners } from '../control-room/CRPartners'
import { CRTenant } from '../control-room/CRTenant'
import { CRTenants } from '../control-room/CRTenants'
// Control Room · health group
import { CRAnalytics } from '../control-room/CRAnalytics'
import { CRHealth } from '../control-room/CRHealth'
import { CRIncident } from '../control-room/CRIncident'
import { CRReleases } from '../control-room/CRReleases'
// Control Room · support sessions and audit log
import { CRAudit } from '../control-room/CRAudit'
import { CRSupport } from '../control-room/CRSupport'

export const SCREENS: DomainScreens = {
  'Control-Room': { component: CRHome, shell: ControlRoomShell },
  // Control Room · staff group
  'Control-Room-Staff': { component: CRStaff, shell: ControlRoomShell },
  'Control-Room-Security': { component: CRSecurity, shell: ControlRoomShell },
  'Control-Room-Help': { component: CRHelp, shell: ControlRoomShell },
  'Control-Room-More': { component: CRMore, shell: ControlRoomShell },
  // Control Room · requests group
  'Control-Room-Requests': { component: CRRequests, shell: ControlRoomShell },
  'Control-Room-Review': { component: CRReview, shell: ControlRoomShell },
  'Control-Room-States': { component: CRStates, shell: ControlRoomShell },
  // Control Room · tickets group
  'Control-Room-Tickets': { component: CRTickets, shell: ControlRoomShell },
  'Control-Room-Ticket': { component: CRTicket, shell: ControlRoomShell },
  'Control-Room-Comms': { component: CRComms, shell: ControlRoomShell },
  'Control-Room-WhatsApp': { component: CRWhatsApp, shell: ControlRoomShell },
  // Control Room · tenants group
  'Control-Room-Tenants': { component: CRTenants, shell: ControlRoomShell },
  'Control-Room-Tenant': { component: CRTenant, shell: ControlRoomShell },
  'Control-Room-Billing': { component: CRBilling, shell: ControlRoomShell },
  'Control-Room-Partners': { component: CRPartners, shell: ControlRoomShell },
  // Control Room · health group
  'Control-Room-Health': { component: CRHealth, shell: ControlRoomShell },
  'Control-Room-Incident': { component: CRIncident, shell: ControlRoomShell },
  'Control-Room-Analytics': { component: CRAnalytics, shell: ControlRoomShell },
  'Control-Room-Releases': { component: CRReleases, shell: ControlRoomShell },
  // Control Room · support sessions and audit log
  'Control-Room-Support': { component: CRSupport, shell: ControlRoomShell },
  'Control-Room-Audit': { component: CRAudit, shell: ControlRoomShell },
}
