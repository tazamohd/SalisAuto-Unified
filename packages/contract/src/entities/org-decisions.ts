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
import { ulid } from '../primitives'
import { roleId, type ModuleId } from '../rbac'
import { wasteMonthlyLimit } from './compliance'
import { partRequestApproverRole } from './job-part-request'
import { qcChecklistItem } from './jobCard'

export interface OrgDecisionDef {
  /** What a valid value is. Checked on every write. */
  schema: z.ZodTypeAny
  /** Viewing needs `<module>:v`; changing needs `<module>:e`. */
  module: ModuleId
  /** The other modules whose grants open this key as well.
   *
   *  A setting that is the organization's, not one department's, is governed
   *  by more than one module: the owner and the manager hold `settings`, the
   *  accountant holds `accounting`, and the default payment term is a
   *  decision all three of them take. A caller who may view any of the
   *  modules may view the key; a caller who may edit any of them may change
   *  it. */
  alsoModules?: readonly ModuleId[]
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
  /** Which of the organization's existing payment terms (`payment_terms`,
   *  the `paymentTerm` entity's stored rows) sets the due date of the invoices
   *  it raises. The value is the term's id — not a free number of days, so the
   *  due date comes from the term's own lines through `computeDueDate`.
   *
   *  Until it is set there is no answer: each invoice carries the due date it
   *  was raised with, because payment terms are a commercial decision the
   *  workshop takes per customer — a fleet that pays on the thirtieth and a
   *  walk-in customer who pays on the day are not the same workshop.
   *
   *  There is no default here on purpose, for the reason this catalog
   *  exists: a default is the decision taken silently on the organization's
   *  behalf, and choosing a term is a decision somebody has to make.
   *
   *  Governed by `settings` and `accounting` together, because it is the
   *  organization's standing answer and not one department's: the owner and
   *  the manager, who hold `settings`, may set it, and so may the
   *  accountant who keeps the books and holds `accounting`. A role that
   *  holds neither can neither see it nor change it. The route also checks
   *  that the id names an active payment term of this organization. */
  'finance.defaultPaymentTermId': {
    schema: ulid,
    module: 'settings',
    /* The accountant's module as well: this is the organization's standing
     * answer, so the person who keeps the books may set it too — and the
     * owner and the manager, who hold `settings`, may as well. */
    alsoModules: ['accounting'],
    decision: 'D-002',
    description: 'The organization’s payment term that sets the due date of the invoices it raises.',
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
  /** How many days after a customer's first recorded workshop visit a further
   *  visit counts as that first visit having converted (BLK-013, MM-13
   *  First-Visit Conversion). A "first visit" is the customer's earliest
   *  recorded job card; a "return" is a later job card no more than this many
   *  days after it. Unset, no customer is counted as converted and no rate is
   *  reported — the window is the organization's, the same reason D-017 has no
   *  default. Governed by `settings`, like D-017. */
  'crm.firstVisitReturnDays': {
    schema: z.number().int().min(1).max(3650),
    module: 'settings',
    decision: 'D-018',
    description: 'Days after a customer’s first visit in which a further visit counts as a conversion.',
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
  // BLK-013 wave 2 — pack AJ (pricing)
  /* The margin band the pricing screens compare against. The method is fixed
   * and named on screen (`rules/predictive.ts`); the band is the
   * organization's call, so each bound is a key with no default and the screen
   * says "not configured" with the decision id.
   * Governed by `settings`, like part I's KPI targets and D-050: the people
   * who run the business (owner, manager) decide them, and each endpoint
   * echoes them to its own audience. Not `inventory` / `vehicles` /
   * `appointments`, whose view grant reaches technicians and customers —
   * neither should read the organization's pricing or planning policy
   * through GET /org-decisions. */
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
  /* CC-09 check-in policy. Booleans with no default: unset means the rule is
   * off. Owner and manager configure them through the org-decisions editor;
   * the check-in screen and the `checkin → inspection` transition read them. */
  'workshop.checkInRequirePhoto': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-090',
    description: 'Whether a vehicle check-in cannot complete without at least one walkaround photo.',
  },
  'workshop.checkInConditionLog': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-091',
    description: 'Whether a vehicle check-in requires the exterior-condition walkaround to be recorded.',
  },
  'workshop.checkInAddOnSuggestions': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-092',
    description: 'Whether the check-in offers add-on suggestions.',
  },
  'workshop.checkInLateArrivalApproval': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-093',
    description: 'Whether a late arrival needs approval before check-in proceeds.',
  },
  /* Workshop flow stage gates (phase 2). Unlike the check-in flags above,
   * unset means **on**: the owner chose that every garage gets the full flow
   * until it switches a gate off. Each key is read by the
   * `POST /jobs/:id/transition` gate and by the automatic moves, through
   * `readStageGatePolicy`, so the two cannot disagree. */
  'workshop.gateCheckInComplete': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-230',
    description: 'Whether a job card cannot leave check-in until the odometer, the fuel level and a complaint are recorded.',
  },
  'workshop.gateInspectionComplete': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-231',
    description: 'Whether a job card cannot leave inspection until every point on the inspection checklist has a result.',
  },
  'workshop.gateFindingsReviewed': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-214',
    description: 'Whether a job card cannot leave inspection while a finding is still waiting on a supervisor check.',
  },
  'workshop.gateCustomerApproval': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-215',
    description: 'Whether repair cannot start until the shop has approved the estimate and the customer has signed it.',
  },
  'workshop.gateWorkDone': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-216',
    description: 'Whether a job card cannot go to quality check while a job timer is running or paused on it, a hold is open, or an approved line is not marked done.',
  },
  'workshop.gateInvoiceIssued': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-217',
    description: 'Whether a job card cannot be marked invoiced until an invoice for it has been issued.',
  },
  'workshop.gatePaidAndSignedOff': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-218',
    description: 'Whether a job card cannot close until its issued invoices are paid in full and the delivery is signed off.',
  },
  'workshop.gateQcRecorded': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-219',
    description: 'Whether a job card leaves quality check only after the QC result is recorded: a pass to go to delivery, a return with its reason to go back to repair.',
  },
  'workshop.qcChecklist': {
    schema: z.array(qcChecklistItem).min(1).max(30),
    module: 'settings',
    decision: 'D-220',
    description: 'The items quality control checks on every car. Unset, the six standard items are used.',
  },
  /* Workshop flow phase 6. Read by `POST /job-cards/:id/gate-pass` alone.
   * Unset means **on**, like the stage gates above; a garage that releases
   * cars on account (fleet, insurance) switches it off. */
  /* Stuck-job escalation. How many minutes a job card may stay at one
   * stage before managers are told. Unset, the contract's
   * `STUCK_JOB_DEFAULT_MINUTES` applies; a stored 0 switches it off for that
   * stage. Read by `GET /workshop/stuck-jobs` and the escalation worker
   * (`server/src/jobs/stuck-jobs.ts`). */
  'workshop.stuckCheckinMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-223',
    description: 'How many minutes a job card may stay at check-in before managers are told it is stuck. Unset, 60; 0 switches it off.',
  },
  'workshop.stuckInspectionMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-224',
    description: 'How many minutes a job card may stay at inspection before managers are told it is stuck. Unset, 240; 0 switches it off.',
  },
  'workshop.stuckEstimateMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-225',
    description: 'How many minutes a job card may stay at estimate (waiting on the customer) before managers are told it is stuck. Unset, 480; 0 switches it off.',
  },
  'workshop.stuckRepairMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-226',
    description: 'How many minutes a job card may stay at repair before managers are told it is stuck. Unset, 1440; 0 switches it off.',
  },
  'workshop.stuckQcMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-227',
    description: 'How many minutes a job card may stay at quality check before managers are told it is stuck. Unset, 240; 0 switches it off.',
  },
  'workshop.stuckDeliveryMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-228',
    description: 'How many minutes a job card may stay at delivery (ready, not collected) before managers are told it is stuck. Unset, 1440; 0 switches it off.',
  },
  'workshop.stuckInvoicedMinutes': {
    schema: z.number().int().min(0).max(43_200),
    module: 'settings',
    decision: 'D-229',
    description: 'How many minutes a job card may stay at invoiced (billed, not settled) before managers are told it is stuck. Unset, 2880; 0 switches it off.',
  },
  'workshop.gatePassRequiresPayment': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-221',
    description: 'Whether a gate pass is issued only once every issued invoice on the job card is paid in full.',
  },
  /* CC-02 expected duration. Who may assign a job and set its expected
   * duration, and whether an omitted duration is auto-filled from the garage's
   * own median net time.
   *
   * The roles are this system's own `roleId` values, not the four job titles
   * the brief names — `advisor` is `advisor`, a *mechanic* is `technician`, and
   * a *team leader* or *supervisor* is whichever of `manager` and `qc` the
   * garage actually gives that job to. Inventing three new roles to match the
   * wording would have put them outside the permission matrix, where nothing
   * would enforce them.
   *
   * Unset means the decision has not been taken, and the assign route then
   * behaves exactly as it did before CC-02: `jobcards:e` alone governs. That is
   * deliberately not a silent default of "everyone" or "owner only" — the first
   * would be a least-privilege claim nobody made, the second would break every
   * garage on upgrade. */
  'workshop.expectedDurationRoles': {
    schema: z.array(roleId).min(1).max(roleId.options.length),
    module: 'settings',
    decision: 'D-094',
    description: 'Which roles may assign a job card and set its expected duration.',
  },
  'workshop.expectedDurationAutoFill': {
    schema: z.boolean(),
    module: 'settings',
    decision: 'D-095',
    description:
      'Whether an assignment with no expected duration auto-fills the median net time of this garage’s completed jobs of the same service.',
  },
  /* GL-05: who decides a technician's request for more parts on a job. The
   * roles listed may approve or decline; the requester never may, whatever
   * their role. A new organization starts with owner, manager and storekeeper
   * (`parts`), seeded at sign-up (`server/src/modules/org-defaults`); unset,
   * no request can be decided and the queue says D-096 is open.
   * Governed by `settings`, like the check-in policy: owner and manager set
   * it, and a technician (who holds `inventory:v`) cannot read or widen it. */
  'inventory.partRequestApproverRoles': {
    schema: z.array(partRequestApproverRole).min(1).max(16),
    module: 'settings',
    decision: 'D-096',
    description: 'The roles that may approve or decline a technician’s request for more parts on a job.',
  },
  /* C4 spare parts: what a supplier part sells for, as a markup on the quote's
   * cost in basis points (1500 = 15%). The owner's decision; no default. Unset,
   * nothing is sent to a customer for approval, because a sale price would have
   * to be guessed. Stock parts sell at their catalogue price. */
  'inventory.partsMarkupBps': {
    schema: z.number().int().min(0).max(100_000),
    module: 'settings',
    decision: 'D-223',
    description: 'The markup, in basis points, a supplier part’s sale price adds to the supplier’s quoted cost.',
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
  /** Every module whose grants open this key: the first is the one that
   *  governs it, the rest open it as well. */
  modules: z.array(z.string()),
  decision: z.string(),
  description: z.string(),
  configured: z.boolean(),
  value: z.unknown().nullable(),
  updatedAt: z.string().nullable(),
  version: z.number().int().nullable(),
})
export type OrgDecisionRow = z.infer<typeof orgDecisionRow>
