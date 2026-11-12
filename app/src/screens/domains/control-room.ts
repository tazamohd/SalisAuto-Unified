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
// Control Room · tickets group
import { CRComms } from '../control-room/CRComms'
import { CRTicket } from '../control-room/CRTicket'
import { CRTickets } from '../control-room/CRTickets'
import { CRWhatsApp } from '../control-room/CRWhatsApp'
// ── end tickets group

export const SCREENS: DomainScreens = {
  'Control-Room': { component: CRHome, shell: ControlRoomShell },
  // Control Room · tickets group
  'Control-Room-Tickets': { component: CRTickets, shell: ControlRoomShell },
  'Control-Room-Ticket': { component: CRTicket, shell: ControlRoomShell },
  'Control-Room-Comms': { component: CRComms, shell: ControlRoomShell },
  'Control-Room-WhatsApp': { component: CRWhatsApp, shell: ControlRoomShell },
  // ── end tickets group
}
