/** Row shapes of the insurer claims portal («لوحة المطالبات») — the partner
 *  surface an insurance company's claims staff use over the workshop network.
 *
 *  Separate from the workshop-side insurance rows: the two audiences read the
 *  same claims from opposite ends, and sharing shapes would couple screens
 *  that different owners edit. Money is integer halalas throughout, as
 *  everywhere else (`18.40 SAR` is `1840`). */

/** A name in both languages; screens pick by the reader's direction. */
export interface InsName {
  name: string
  nameAr: string | null
}

/** The chip a queue line carries. Codes, not labels: the text module turns
 *  each into a `t()` literal so the Arabic gate sees every one. */
export type InsChipCode =
  | 'new'
  | 'missing'
  | 'surveyor'
  | 'suspect'
  | 'for_payment'
  | 'repair'
  | 'extra'
  | 'completed'
  | 'rejected'
  | 'accepted'
  | 'reduced'
  | 'declined'
  | 'featured'
  | 'watch'
  | 'invited'
  | 'ready'
  | 'difference'
  | 'paid_out'
  | 'collecting'
  | 'connected'
  | 'online'

/** The one action a queue line offers. */
export type InsActionCode =
  | 'review'
  | 'request_photos'
  | 'book_surveyor'
  | 'refer_investigation'
  | 'create_payout'
  | 'remind_workshop'
  | 'review_extra'
  | 'adjust'
  | 'back_to_original'
  | 'request_photo'
  | 'schedule_review'
  | 'remind'
  | 'request_correction'

/** What a taken action turned into, shown in place of the button. Its own
 *  code, not derived from the action: the board says «فُتحت المراجعة» where
 *  the claims list says «فُتحت» for the same action. */
export type InsOutcomeCode =
  | 'review_opened'
  | 'opened'
  | 'photos_requested'
  | 'surveyor_booked'
  | 'referred_fraud'
  | 'payout_created'
  | 'reminder_sent'
  | 'extra_approved'
  | 'adjust_opened'
  | 'back_original_done'
  | 'underside_photo_requested'
  | 'review_scheduled'
  | 'correction_requested'

/** One line of a board: a titled row with a chip, a muted line, an optional
 *  amount and at most one action. `tags` are the filter/tab keys the line
 *  answers to ('new', 'srv', 'pay', 'mine', 'due', 't0'…). */
export interface InsQueueRow {
  id: string
  title: string
  titleAr: string | null
  subtitle: string
  subtitleAr: string | null
  amountHalalas: number | null
  /** A figure that is not money — a workshop rating — shown as given. */
  figure: string | null
  chip: InsChipCode | null
  action: InsActionCode | null
  /** Required with `action`: the words the line shows once acted. */
  outcome: InsOutcomeCode | null
  tags: readonly string[]
}

/* ------------------------------------------------------------------ home */

export type InsHomeFilter = 'all' | 'new' | 'srv' | 'pay'

export interface InsHome {
  /** The board's date, for the subtitle. */
  date: string
  counts: { needsDecision: number; newEstimates: number; awaitingSurveyor: number; readyToPay: number }
  rows: InsQueueRow[]
  /** Row id → acted this session (the line shows its outcome in place). */
  outcomes: Record<string, boolean>
  suggestion: { count: number; thresholdHalalas: number; done: boolean }
  month: {
    claims: number
    avgDecisionTime: string
    avgRepairHalalas: number
    savedByReviewHalalas: number
  }
  /** The «افتح» shortcuts. */
  openClaim: { code: string; caption: string; captionAr: string | null }
  approvedWorkshops: number
}

/* ---------------------------------------------------------------- claims */

export type InsClaimsFilter = 'all' | 'mine' | 'due'
export type InsAutoRuleKey = 'under_threshold' | 'original_parts' | 'reject_expired'

export interface InsAutoRule {
  key: InsAutoRuleKey
  on: boolean
}

export interface InsClaims {
  counts: { open: number; mine: number; dueToday: number }
  rows: InsQueueRow[]
  outcomes: Record<string, boolean>
  deadlines: { estimateHours: number; surveyDays: number; paymentDays: number }
  autoRules: InsAutoRule[]
}

/* ---------------------------------------------------------- claim detail */

export type InsDecisionChoice = 'approve_adjusted' | 'approve_full' | 'request_surveyor' | 'reject'

export interface InsClaimDetail {
  code: string
  customer: InsName
  vehicle: InsName
  plate: string
  workshop: InsName
  lines: InsQueueRow[]
  outcomes: Record<string, boolean>
  /** Photo tile keys, in the design's order. */
  photos: readonly InsPhotoKey[]
  najmRef: string
  summary: {
    requestedHalalas: number
    approvedHalalas: number
    taxHalalas: number
    deductibleHalalas: number
    payWorkshopHalalas: number
  }
  policy: { previousClaims: number }
  decisionSent: boolean
}

export type InsPhotoKey =
  | 'front'
  | 'back'
  | 'right'
  | 'left'
  | 'right_side'
  | 'bumper_close'
  | 'headlamp'
  | 'headlamp_close'
  | 'front_underside'
  | 'odometer'
  | 'vin'

export interface InsDecisionDraft {
  choice: InsDecisionChoice
  note: string
  tellCustomer: boolean
}

/* --------------------------------------------------------------- network */

export type InsNetworkFilter = 'all' | 'inv' | 'watch'

export interface InsNetwork {
  counts: { approved: number; pendingInvites: number; underWatch: number }
  rows: InsQueueRow[]
  outcomes: Record<string, boolean>
  rates: {
    bodyworkHourHalalas: number
    mechanicalHourHalalas: number
    partsMarginPct: number
    paintPerPanelHalalas: number
  }
  invited: InsName
}

export interface InsWorkshopInviteDraft {
  name: string
  agreement: 'network_rates' | 'special_rates'
  allowAlternativeParts: boolean
}

/* -------------------------------------------------------------- payments */

export interface InsPayments {
  rows: InsQueueRow[]
  outcomes: Record<string, boolean>
  suggestion: { invoices: number; totalHalalas: number; workshops: number; payoutCode: string; done: boolean }
  month: { paidHalalas: number; dueHalalas: number; avgDaysToPay: string }
}

/* -------------------------------------------------------------- settings */

export type InsStaffRole = 'reviewer' | 'surveyor' | 'finance' | 'manager'

export interface InsSettings {
  rows: InsQueueRow[]
  outcomes: Record<string, boolean>
}

export interface InsStaffInviteDraft {
  name: string
  email: string
  role: InsStaffRole
}

/* ---------------------------------------------------------------- survey */

export type InsLineChoice = 'accept' | 'alternative' | 'reduce'

export interface InsSurveyItem {
  id: string
  title: string
  titleAr: string | null
  amountHalalas: number
  choice: InsLineChoice
}

export interface InsSurveyShot {
  key: InsPhotoKey
  taken: boolean
}

export interface InsSurveyVisit {
  id: string
  place: string
  placeAr: string | null
  code: string
  time: string
  /** Null for the visit underway; a distance in km otherwise. */
  distanceKm: string | null
}

export interface InsSurvey {
  claimCode: string
  headline: InsName
  arrival: InsName
  najmLine: InsName
  shots: InsSurveyShot[]
  items: InsSurveyItem[]
  note: InsName
  approvedHalalas: number
  visits: InsSurveyVisit[]
  sent: boolean
}
