import type { DomainScreens } from '../registry'
import { CallCenter } from '../call-center/CallCenter'
import { CallCenterLogs } from '../call-center/CallCenterLogs'
// ── Workshop Flow · inbox & reviews ──
import { Inbox } from '../call-center/Inbox'

export const SCREENS: DomainScreens = {
  CallCenter,
  'CallCenter.Logs': CallCenterLogs,
  // ── Workshop Flow · inbox & reviews ──
  // Chat, portal messages and logged calls in one desk (Inbox.dc.html),
  // routed explicitly in routes/index.tsx (INBOX_ROUTES).
  Inbox,
}
