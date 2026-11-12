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
// Control Room · tenants group
import { CRBilling } from '../control-room/CRBilling'
import { CRPartners } from '../control-room/CRPartners'
import { CRTenant } from '../control-room/CRTenant'
import { CRTenants } from '../control-room/CRTenants'

export const SCREENS: DomainScreens = {
  'Control-Room': { component: CRHome, shell: ControlRoomShell },
  // Control Room · tenants group
  'Control-Room-Tenants': { component: CRTenants, shell: ControlRoomShell },
  'Control-Room-Tenant': { component: CRTenant, shell: ControlRoomShell },
  'Control-Room-Billing': { component: CRBilling, shell: ControlRoomShell },
  'Control-Room-Partners': { component: CRPartners, shell: ControlRoomShell },
}
