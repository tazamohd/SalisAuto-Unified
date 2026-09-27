/** Organization configuration: the business values a screen needs that no
 *  ledger can answer and this codebase may not invent.
 *
 *  Each key names its type, the permission module that governs it (viewing
 *  needs `<module>:v`, changing it `<module>:e`), and the open decision it
 *  records in `project-control/DECISIONS.md`. Until an organization sets a key
 *  it is **unconfigured**: the API reports `configured: false` and
 *  `value: null`, and the screens that depend on it say so. There are no
 *  defaults here on purpose — a default is the decision taken silently on the
 *  organization's behalf, which is the fabrication this catalog exists to
 *  stop.
 *
 *  Adding a key: add it below with its schema, module and decision id, and add
 *  the matching `[D]` row to DECISIONS.md. Nothing else changes — the route,
 *  the table and the settings screen read this catalog. */
import { z } from 'zod'
import type { ModuleId } from '../rbac'
import { wasteMonthlyLimit } from './compliance'
import { loyaltyTiers } from './crm-channels'
import { jobService } from './jobCard'

export interface OrgDecisionDef {
  /** What a valid value is. Checked on every write. */
  schema: z.ZodTypeAny
  /** Viewing needs `<module>:v`; changing needs `<module>:e`. */
  module: ModuleId
  /** The `[D]` entry in project-control/DECISIONS.md this key records. */
  decision: string
  /** One sentence: what the value decides. */
  description: string
}

export const ORG_DECISIONS = {
  /** Which calendar month the financial year opens in. Period filters on the
   *  finance and BI screens ("this fiscal year", "YTD") are computed from it;
   *  unset, those screens offer calendar periods only and say why. */
  'finance.fiscalYearStartMonth': {
    schema: z.number().int().min(1).max(12),
    module: 'accounting',
    decision: 'D-001',
    description: 'The calendar month (1–12) the financial year starts in.',
  },
  /* BLK-013 wave 2 — pack AA (Finance/BI). The KPI Dashboard compares what the
   * ledger and the records show for a month against these targets. A target is
   * the organization's ambition, not a derivation, so each is a key with no
   * default: unset, the KPI shows its actual and says the target is not
   * configured. Governed by `settings` so the people who run the business
   * (owner, manager) set them; the KPI endpoint echoes them to its own
   * audience. */
  'kpi.monthlyRevenueTargetHalalas': {
    schema: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    module: 'settings',
    decision: 'D-010',
    description: 'Revenue the ledger should recognise in a month, in halalas.',
  },
  'kpi.monthlyJobsOpenedTarget': {
    schema: z.number().int().min(0).max(1_000_000),
    module: 'settings',
    decision: 'D-011',
    description: 'Job cards the workshop aims to open in a month.',
  },
  'kpi.averageInvoiceTargetHalalas': {
    schema: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    module: 'settings',
    decision: 'D-012',
    description: 'Target average value of an invoice raised in a month, in halalas.',
  },
  'kpi.collectionRateTargetBps': {
    schema: z.number().int().min(0).max(10_000),
    module: 'settings',
    decision: 'D-013',
    description: 'Target share of a month’s invoiced value that is collected, in basis points.',
  },
  'kpi.customerRatingTargetTenths': {
    schema: z.number().int().min(10).max(50),
    module: 'settings',
    decision: 'D-014',
    description: 'Target average customer rating in a month, in tenths of a star (45 = 4.5).',
  },
  'kpi.netMarginTargetBps': {
    schema: z.number().int().min(-10_000).max(10_000),
    module: 'settings',
    decision: 'D-015',
    description: 'Target net income as a share of revenue in a month, in basis points.',
  },
  /** The IANA time zone the weekday × hour heatmap reads recorded timestamps
   *  in. Timestamps are stored in UTC; which local clock a "Tuesday 10:00"
   *  means is the organization's to say. Unset, the heatmap is drawn in UTC
   *  and labelled as such. */
  'bi.reportingTimeZone': {
    schema: z.string().min(1).max(64).refine(isTimeZone, 'not an IANA time zone'),
    module: 'settings',
    decision: 'D-016',
    description: 'The IANA time zone (e.g. Asia/Riyadh) weekday and hour reports are read in.',
  },
  /** How long since a customer's last invoice before Customer LTV Analysis
   *  counts them as lapsing. Unset, no customer is labelled at risk. */
  'crm.lapsedCustomerDays': {
    schema: z.number().int().min(1).max(3650),
    module: 'settings',
    decision: 'D-017',
    description: 'Days since a customer’s last invoice after which they count as lapsing.',
  },
  // BLK-013 wave 2 — pack AB
  /** How many days after an automatic reorder a drafted requisition's goods
   *  are needed by. The auto-reorder evaluation stamps `neededBy = today +
   *  this` on each draft; unset, drafts carry no needed-by date and the
   *  Auto-Reorder screen says the lead time is not configured. */
  'procurement.reorderLeadTimeDays': {
    schema: z.number().int().min(0).max(365),
    module: 'procurement',
    decision: 'D-030',
    description: 'Days between an automatic reorder and the date the goods are needed by.',
  },
  /* BLK-013 wave 2 — pack AE (portals). */
  /** How long after a vehicle's last recorded service the next one is due.
   *  The customer portal's service reminders are derived from it and from
   *  `vehicles.last_service_at`; unset, the reminders list upcoming
   *  appointments only and say that service-due dates are not configured.
   *  In the `portal.` namespace because customers read it (0032 lets portal
   *  principals read `portal.*` keys and nothing else). */
  'portal.serviceIntervalDays': {
    schema: z.number().int().min(1).max(1095),
    module: 'settings',
    decision: 'D-050',
    description: 'Days after a vehicle’s last recorded service at which the next service is due.',
  },
  /** The time zone the workshop keeps time in. A clock-in is stamped as an
   *  instant; which *work date* it falls on and the `HH:MM` it shows are
   *  that instant in this zone. Unset, the technician time clock refuses to
   *  punch rather than guess a zone. */
  'hr.timeZone': {
    schema: z.string().min(1).max(64).refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone })
        return true
      } catch {
        return false
      }
    }, 'an IANA time zone such as Asia/Riyadh'),
    module: 'hr',
    decision: 'D-051',
    description: 'The IANA time zone work dates and clock times are recorded in.',
  },
  /** A standard working day, in minutes. Overtime on the technician time
   *  clock is recorded minutes beyond it; unset, no overtime figure is shown. */
  'hr.standardDailyMinutes': {
    schema: z.number().int().min(1).max(24 * 60),
    module: 'hr',
    decision: 'D-052',
    description: 'Minutes in a standard working day; time recorded beyond it counts as overtime.',
  },
  /** How many days before a tool's derived next-calibration date it counts as
   *  "due soon" on Equipment Calibration (BLK-013 wave 2, pack AF). Unset, the
   *  screen shows overdue and valid only and names the decision — the next due
   *  date itself needs no setting, it comes from each tool's own recorded
   *  interval. */
  'quality.calibrationDueSoonDays': {
    schema: z.number().int().min(1).max(365),
    module: 'quality',
    decision: 'D-070',
    description: 'Days before a tool’s next calibration date that it counts as due soon.',
  },
  /** The environmental permit's monthly limits, per waste type and unit
   *  (BLK-013 wave 2, pack AF). Environmental Compliance compares each month's
   *  collected quantities against them; unset, it shows the quantities with no
   *  limit and names the decision rather than assuming one. */
  'environment.monthlyWasteLimits': {
    schema: z.array(wasteMonthlyLimit).max(50),
    module: 'compliance',
    decision: 'D-071',
    description: 'The most of each waste type the permit allows to be disposed of per calendar month.',
  },
  // BLK-013 wave 2 — pack AC
  /** How many days before an appointment its reminder falls due. Appointment
   *  Reminders marks an upcoming booking "due" once today is within this many
   *  days of it; unset, bookings are listed with no due state and the screen
   *  names the decision. Governed by `settings` (owner, manager) because it is
   *  customer-contact policy; the reminders endpoint echoes it to the front
   *  desk that works the queue. */
  'appointments.reminderLeadDays': {
    schema: z.number().int().min(0).max(30),
    module: 'settings',
    decision: 'D-100',
    description: 'Days before an appointment that its reminder falls due (0 = on the day).',
  },
  /** How many days before an OEM subscription's recorded expiry it counts as
   *  expiring soon. Unset, OEM Software Subscriptions shows expired and active
   *  only. */
  'oem.renewalNoticeDays': {
    schema: z.number().int().min(1).max(365),
    module: 'settings',
    decision: 'D-101',
    description: 'Days before an OEM subscription’s expiry that it counts as expiring soon.',
  },
  /** The top of the performance-review rating scale (5 = ratings 1–5). Unset,
   *  a review carries no rating at all rather than one on an assumed scale. */
  'hr.performanceRatingMax': {
    schema: z.number().int().min(2).max(100),
    module: 'hr',
    decision: 'D-102',
    description: 'The highest rating on the performance-review scale; ratings run from 1 to it.',
  },
  /* BLK-013 wave 2 — pack AD (vehicle & mobility services). Governed by
   * `settings` (owner and manager may change them); the storage and tire
   * report endpoints echo each value to their own `vehicles:v` audience. */
  /** What one chargeable day of vehicle storage costs, in halalas. Unset,
   *  Vehicle Storage shows days stored and no fee. */
  'storage.dailyFeeHalalas': {
    schema: z.number().int().min(0).max(100_000_000),
    module: 'settings',
    decision: 'D-120',
    description: 'The storage fee for one chargeable day a vehicle is held on site, in halalas.',
  },
  /** How many days a vehicle may be held before storage becomes chargeable.
   *  Unset, no vehicle is counted as chargeable. */
  'storage.freeDays': {
    schema: z.number().int().min(0).max(3650),
    module: 'settings',
    decision: 'D-121',
    description: 'Days a vehicle may be stored free of charge before the daily fee applies.',
  },
  /** The legal minimum tread depth, in tenths of a millimetre. Unset, Tire
   *  Management shows each tire's recorded depth and flags none as illegal. */
  'tires.legalMinTreadTenthsMm': {
    schema: z.number().int().min(1).max(100),
    module: 'settings',
    decision: 'D-122',
    description: 'The minimum legal tread depth, in tenths of a millimetre (1.6 mm = 16).',
  },
  /** The depth at which the workshop recommends replacement, in tenths of a
   *  millimetre. Unset, no tire is flagged "replace soon". */
  'tires.replaceSoonTreadTenthsMm': {
    schema: z.number().int().min(1).max(100),
    module: 'settings',
    decision: 'D-123',
    description: 'The tread depth at or below which a tire is flagged for replacement soon, in tenths of a millimetre.',
  },
  /* BLK-013 wave 2 — pack AG (CRM, loyalty and customer channels). The four
   * loyalty keys sit in the `portal.` namespace because the customer's own
   * wallet reads them (0032 lets a portal principal read `portal.*` keys and
   * nothing else); they are governed by `crm`, so the people who run the
   * programme set them. Unset: no points are earned automatically, a balance
   * has no money value, no tier is shown and nothing expires. */
  'portal.loyaltyEarnHalalasPerPoint': {
    schema: z.number().int().min(1).max(100_000_000),
    module: 'crm',
    decision: 'D-140',
    description: 'How many halalas of a paid invoice earn one loyalty point (100 = one point per SAR).',
  },
  'portal.loyaltyPointValueHalalas': {
    schema: z.number().int().min(1).max(100_000),
    module: 'crm',
    decision: 'D-141',
    description: 'What one loyalty point is worth when redeemed, in halalas.',
  },
  'portal.loyaltyTiers': {
    schema: loyaltyTiers,
    module: 'crm',
    decision: 'D-142',
    description: 'The loyalty tiers and the lifetime earned points each one starts at.',
  },
  'portal.loyaltyPointsExpiryDays': {
    schema: z.number().int().min(1).max(3650),
    module: 'crm',
    decision: 'D-143',
    description: 'Days after they are earned that unspent loyalty points expire.',
  },
  /** What a referrer receives once the person they referred has converted.
   *  Staff-only (no `portal.` prefix). Unset, a referral can be recorded and
   *  converted but not marked rewarded. */
  'crm.referralRewardHalalas': {
    schema: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    module: 'crm',
    decision: 'D-144',
    description: 'The reward a referrer receives for a converted referral, in halalas.',
  },
  /* BLK-013 wave 2 — pack AI. The rule-based transaction review
   * (ML-Fraud-Detection) flags records against these two thresholds. Neither
   * is derivable: what discount or cash amount deserves a second look is the
   * organization's own risk appetite. Unset, the check does not run and the
   * screen names the decision. Governed by `aiadmin` (the owner); the review
   * endpoint echoes them to the people who read the review. */
  'fraud.discountReviewBps': {
    schema: z.number().int().min(1).max(10_000),
    module: 'aiadmin',
    decision: 'D-180',
    description: 'A discount above this share of an invoice’s subtotal, in basis points, is flagged for review.',
  },
  'fraud.cashPaymentReviewHalalas': {
    schema: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    module: 'aiadmin',
    decision: 'D-181',
    description: 'A single cash payment above this amount, in halalas, is flagged for review.',
  },
  // BLK-013 wave 2 — pack AJ (predictive, forecasting & optimization)
  /* Every parameter the forecasting, recommendation and optimization screens
   * run on. The methods are fixed and named on screen (`rules/predictive.ts`);
   * how they are tuned is the organization's call, so each is a key with no
   * default and the screen says "not configured" with the decision id.
   * Governed by `settings`, like part I's KPI targets and D-050: the people
   * who run the business (owner, manager) decide them, and each endpoint
   * echoes them to its own audience. Not `inventory` / `vehicles` /
   * `appointments`, whose view grant reaches technicians and customers —
   * neither should read the organization's pricing or planning policy
   * through GET /org-decisions. */
  'forecast.method': {
    schema: z.enum(['moving_average', 'exponential_smoothing']),
    module: 'settings',
    decision: 'D-200',
    description: 'How weekly parts demand is forecast: a moving average or simple exponential smoothing.',
  },
  'forecast.windowWeeks': {
    schema: z.number().int().min(1).max(104),
    module: 'settings',
    decision: 'D-201',
    description: 'How many recent weeks of recorded stock issues the demand forecast reads.',
  },
  'forecast.smoothingAlphaPct': {
    schema: z.number().int().min(1).max(99),
    module: 'settings',
    decision: 'D-202',
    description: 'The smoothing factor, in percent, when the forecast uses exponential smoothing.',
  },
  'forecast.horizonDays': {
    schema: z.number().int().min(1).max(365),
    module: 'settings',
    decision: 'D-203',
    description: 'How many days ahead projected need and shortfall are computed for.',
  },
  'recommend.minSupportCount': {
    schema: z.number().int().min(1).max(1_000_000),
    module: 'settings',
    decision: 'D-204',
    description: 'The fewest past invoices two parts must share before one is recommended with the other.',
  },
  'recommend.minConfidenceBps': {
    schema: z.number().int().min(0).max(10_000),
    module: 'settings',
    decision: 'D-205',
    description: 'The lowest share of invoices carrying a part that must also carry the recommended one, in basis points.',
  },
  'maintenance.minRecordedIntervals': {
    schema: z.number().int().min(1).max(50),
    module: 'settings',
    decision: 'D-206',
    description: 'How many recorded service intervals a vehicle needs before its own average interval is used.',
  },
  'maintenance.dueSoonDays': {
    schema: z.number().int().min(1).max(365),
    module: 'settings',
    decision: 'D-207',
    description: 'Days before a projected service date that a vehicle counts as due soon.',
  },
  'assignment.serviceSpecialties': {
    schema: z.record(jobService, z.array(z.string().min(1).max(160)).max(50)),
    module: 'settings',
    decision: 'D-208',
    description: 'Which recorded technician specialties qualify for each job service.',
  },
  'scheduling.bays': {
    schema: z.array(z.string().min(1).max(32)).min(1).max(50),
    module: 'settings',
    decision: 'D-209',
    description: 'The workshop bays that can be booked, by the name appointments record.',
  },
  'scheduling.workdayStartMinute': {
    schema: z.number().int().min(0).max(24 * 60 - 1),
    module: 'settings',
    decision: 'D-210',
    description: 'When the working day opens, in minutes past midnight (480 = 08:00).',
  },
  'scheduling.workdayEndMinute': {
    schema: z.number().int().min(1).max(24 * 60),
    module: 'settings',
    decision: 'D-211',
    description: 'When the working day closes, in minutes past midnight (1020 = 17:00).',
  },
  'pricing.targetMarginMinBps': {
    schema: z.number().int().min(-10_000).max(9_999),
    module: 'settings',
    decision: 'D-212',
    description: 'The lowest gross margin on a part’s sell price the organization targets, in basis points.',
  },
  'pricing.targetMarginMaxBps': {
    schema: z.number().int().min(-10_000).max(9_999),
    module: 'settings',
    decision: 'D-213',
    description: 'The highest gross margin on a part’s sell price the organization targets, in basis points.',
  },
} as const satisfies Record<string, OrgDecisionDef>

/** Whether the runtime recognises `value` as an IANA time zone. */
function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export type OrgDecisionKey = keyof typeof ORG_DECISIONS
export type OrgDecisionValue<K extends OrgDecisionKey> = z.infer<(typeof ORG_DECISIONS)[K]['schema']>

export const orgDecisionKey = z.enum(
  Object.keys(ORG_DECISIONS) as [OrgDecisionKey, ...OrgDecisionKey[]],
)

export function isOrgDecisionKey(value: string): value is OrgDecisionKey {
  return Object.prototype.hasOwnProperty.call(ORG_DECISIONS, value)
}

/** `PUT /org-decisions/:key` body. The value is checked against the key's own
 *  schema by the route, since its type depends on the key. */
export const orgDecisionPut = z.object({ value: z.unknown() })

export const orgDecisionRow = z.object({
  key: z.string(),
  module: z.string(),
  decision: z.string(),
  description: z.string(),
  configured: z.boolean(),
  value: z.unknown().nullable(),
  updatedAt: z.string().nullable(),
  version: z.number().int().nullable(),
})
export type OrgDecisionRow = z.infer<typeof orgDecisionRow>
