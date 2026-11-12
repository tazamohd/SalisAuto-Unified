/* Split out of rows-control-room.ts for the 1,000-line ratchet; the main
 * file re-exports everything, so import sites keep using
 * `@/data/repository/rows-control-room`. */
import type {
  CrComponentHealthRow,
  CrComponentKey,
  CrIncidentRow,
  CrPriority,
  CrStaffRow,
  CrTenantRow,
  CrTicketRow,
  CrUndoable,
} from './rows-control-room'

/* ── tickets group: CRTickets · CRTicket · CRComms · CRWhatsApp ─────────
 * Control Room · tickets group. Append-only block; the shapes above are
 * reused, never restated. */

/* ---------------------------------------------------------- tickets board */

/** The one next step the triage proposes for a ticket (the button on its
 *  line in «التذاكر»). Codes only; the screen writes the words. */
export type CrTicketNextAction =
  | { kind: 'link_incident'; incidentId: string; incidentCode: string }
  | { kind: 'take' }
  | { kind: 'route'; staffId: string }
  /** A prepared answer, as the support team wrote it. */
  | { kind: 'canned_reply'; body: string }
  /** A complaint about a workshop goes to that workshop, with a copy kept. */
  | { kind: 'refer_tenant'; tenantId: string; tenantName: string; tenantNameAr: string | null }
  /** An internal ticket waiting on a sign-off: a refund (the request it is
   *  about) or a deployment. */
  | { kind: 'approve'; what: 'refund' | 'deploy'; requestId: string | null; amountHalalas: number | null }

export type CrTicketActionKind = CrTicketNextAction['kind']

/** A next step already taken this session; Undo clears it. */
export interface CrTicketOutcome {
  ticketId: string
  kind: CrTicketActionKind
  /** Who now holds the ticket, when the step assigned it. */
  assigneeId: string | null
  assigneeName: string | null
  at: string
}

export interface CrTicketListItem {
  ticket: CrTicketRow
  next: CrTicketNextAction | null
  outcome: CrTicketOutcome | null
}

/** «التوزيع التلقائي» — the routing switches. */
export type CrTicketRuleKey = 'by_skill' | 'enterprise_first' | 'incident_autoreply' | 'auto_close'

export interface CrTicketRule {
  key: CrTicketRuleKey
  enabled: boolean
}

export interface CrTicketBoard {
  items: CrTicketListItem[]
  rules: CrTicketRule[]
  staff: CrStaffRow[]
  activeIncident: CrIncidentRow | null
}

/** What «توزيع» did: how many went to whom. */
export interface CrTicketsDistributed extends CrUndoable {
  assigned: { staffId: string; count: number }[]
}

/* --------------------------------------------------------- ticket detail */

/** A line the system writes into a conversation; the screen words it. */
export type CrTicketEvent =
  | { kind: 'created'; priority: CrPriority; assigneeId: string | null }
  | { kind: 'linked'; incidentCode: string }
  | { kind: 'routed'; staffId: string }
  | { kind: 'referred'; tenantName: string; tenantNameAr: string | null }
  | { kind: 'approved' }
  | { kind: 'resolved' }

export interface CrTicketMessage {
  id: string
  ticketId: string
  /** `requester` wrote in; `staff` answered them; `note` is internal and
   *  never shown to the requester; `system` is an event. */
  author: 'requester' | 'staff' | 'note' | 'system'
  name: string | null
  nameAr: string | null
  /** As written. Null for a system line. */
  body: string | null
  event: CrTicketEvent | null
  at: string
}

export interface CrTicketDetail {
  ticket: CrTicketRow
  messages: CrTicketMessage[]
  tenant: CrTenantRow | null
  /** The incident the ticket is linked to. */
  incident: CrIncidentRow | null
  /** An open incident this ticket looks like part of, while it is not linked
   *  yet — the suggestion card offers the link. */
  suggestedIncident: CrIncidentRow | null
  next: CrTicketNextAction | null
  outcome: CrTicketOutcome | null
  staff: CrStaffRow[]
}

/** «الرد»: an answer to the requester or an internal note. */
export interface CrTicketReply {
  body: string
  internal: boolean
  /** Resolve the ticket with this reply («إرسال وحل»). */
  resolve: boolean
}

/* ------------------------------------------------------------------ comms */

export type CrAudienceKey = 'all' | 'incident_affected' | 'enterprise' | 'region_eastern' | 'zatca_unlinked'

export interface CrAudience {
  key: CrAudienceKey
  tenants: number
}

/** A channel an announcement can go out on. */
export type CrCommsChannel = 'in_app' | 'whatsapp' | 'email' | 'sms'

export type CrAnnouncementStatus = 'draft' | 'scheduled' | 'queued' | 'active'

export interface CrAnnouncementRow {
  id: string
  /** As the team wrote it. */
  title: string
  audience: CrAudienceKey
  channels: CrCommsChannel[]
  status: CrAnnouncementStatus
  /** When it goes out, for a scheduled or queued one. */
  sendAt: string | null
  /** The time a draft proposes, for «جدولة». */
  proposedAt: string | null
  createdAt: string
}

export type CrTeamChannelKey = 'on_call' | 'billing' | 'success'

export interface CrTeamChannelRow {
  key: CrTeamChannelKey
  /** Who wrote the newest message (`CrStaffRow.id`), and what — as written. */
  lastAuthorId: string
  lastMessage: string
  unread: number
}

/** The end-of-shift handover, summarised from the board. */
export interface CrHandover {
  at: string
  toId: string
  incidents: number
  p2Tickets: number
  deploysTonight: number
  sentAt: string | null
}

/** A reply template the support team uses (the «القوالب» tab). */
export type CrReplyTemplateKey = 'received' | 'incident_update' | 'welcome' | 'missing_document'

export interface CrStatusPage {
  subscribers: number
  updatesPublished: number
  lastPublishedAt: string | null
}

export interface CrComms {
  announcements: CrAnnouncementRow[]
  components: CrComponentHealthRow[]
  statusPage: CrStatusPage
  activeIncident: CrIncidentRow | null
  team: CrTeamChannelRow[]
  handover: CrHandover
  templates: CrReplyTemplateKey[]
  audiences: CrAudience[]
  channels: { key: CrCommsChannel; enabled: boolean }[]
  reach: { owners: number; users: number; statusSubscribers: number }
  staff: CrStaffRow[]
}

/** One action a comms line offers. */
export type CrCommsAction =
  | { kind: 'schedule'; announcementId: string }
  | { kind: 'publish_status'; component: CrComponentKey }
  | { kind: 'mark_read'; channel: CrTeamChannelKey }
  | { kind: 'send_handover' }

export interface CrAnnouncementDraft {
  audience: CrAudienceKey
  channels: CrCommsChannel[]
  message: string
  /** Null sends now; an ISO time schedules it. */
  sendAt: string | null
}

export interface CrAnnouncementCreated extends CrUndoable {
  announcement: CrAnnouncementRow
  tenants: number
}

/* --------------------------------------------------------------- WhatsApp */

export type CrWaCategory = 'utility' | 'marketing' | 'authentication'

/** Meta's review state of a template, as the provider reports it. */
export type CrWaStatus = 'approved' | 'pending' | 'rejected'

export type CrWaButton = 'pay_now' | 'location' | 'review_sign' | 'download_pdf' | 'unsubscribe' | 'confirm' | 'copy_code'

export interface CrWaTemplateRow {
  id: string
  /** Meta's template name: lowercase letters, digits and underscores. */
  name: string
  /** The display title, as written. */
  title: string
  category: CrWaCategory
  status: CrWaStatus
  /** The body as written, with `{variable}` tokens. */
  body: string
  buttons: CrWaButton[]
  sentThisMonth: number | null
  readRatePct: number | null
  /** A marketing template that goes only to customers who agreed to it. */
  optInOnly: boolean
  /** The reviewer's reason, as Meta gave it. */
  rejectionReason: string | null
  submittedAt: string
}

export interface CrWaAccount {
  verified: boolean
  dailyLimit: number
  quality: 'high' | 'medium' | 'low'
  /** A text message follows a WhatsApp message unread for this long. */
  smsFallbackMinutes: number | null
}

/** The sample a preview fills the variables with. */
export interface CrWaPreviewSample {
  senderName: string
  senderNameAr: string
  /** Keyed by the variable token as written in the body. */
  values: Record<string, string>
  /** The token that carries money; filled from `amountHalalas`. */
  amountToken: string
  amountHalalas: number
  at: string
}

export interface CrWaBoard {
  templates: CrWaTemplateRow[]
  account: CrWaAccount
  sample: CrWaPreviewSample
}

export interface CrWaTemplateDraft {
  name: string
  category: CrWaCategory
  body: string
  button: 'download_pdf' | 'none'
}

export interface CrWaTemplateSubmitted extends CrUndoable {
  template: CrWaTemplateRow
}

/* ── end tickets group ── */
