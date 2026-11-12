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
// Control Room · health group
import { CRAnalytics } from '../control-room/CRAnalytics'
import { CRHealth } from '../control-room/CRHealth'
import { CRIncident } from '../control-room/CRIncident'
import { CRReleases } from '../control-room/CRReleases'

export const SCREENS: DomainScreens = {
  'Control-Room': { component: CRHome, shell: ControlRoomShell },
  // Control Room · health group
  'Control-Room-Health': { component: CRHealth, shell: ControlRoomShell },
  'Control-Room-Incident': { component: CRIncident, shell: ControlRoomShell },
  'Control-Room-Releases': { component: CRReleases, shell: ControlRoomShell },
  'Control-Room-Analytics': { component: CRAnalytics, shell: ControlRoomShell },
}
