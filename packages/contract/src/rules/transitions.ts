/** Lifecycle transitions: one guard for every declared status machine
 *  (`MASTER_BUSINESS_RULES.md` §Workshop, §Money, §Procurement, §HR).
 *
 *  Each lifecycle's legal moves are a typed table beside its status enum in
 *  `entities/*.ts` (`JOB_STAGE_TRANSITIONS`, `ESTIMATE_STATUS_TRANSITIONS`, …)
 *  — the same place the docs registry reads them from, so the rule the server
 *  enforces and the state machine the documentation prints are one object.
 *
 *  Declared lifecycles:
 *
 *   - workshop — the job stage machine and its board-status projection, the
 *     appointment, the inspection-media stage (fixed at upload), the findings
 *     review flow (GL-06), the declined job follow-up;
 *   - money — estimate, invoice, requisition, purchase order, payroll run,
 *     insurance policy and claim, loan contract and repayment;
 *   - people — employment, timesheet, leave request, training course and
 *     enrolment, and time & attendance (the technician punch ledger);
 *   - supply — supplier, warehouse zone, warranty, and the parts network's
 *     member, request, quotation and order;
 *   - customers — vehicle, driver (MM-01), fleet contract (on `contractStatus`),
 *     CRM task, and the tenant's subscription request;
 *   - call center — the call log (logged → follow-up → resolved; pack R);
 *   - part warranty claims against a supplier or the OEM (GL-07);
 *   - the remaining money and stock records (PR-14): commission line, daily
 *     close, fiscal period, saved card, discount code, part line, workshop tool
 *     and tool request, stored item, loan, ZATCA unit and submission, referral,
 *     fleet contract version, repair authorization and claim supplement.
 *
 *  Four rules shape every table:
 *
 *   R1 a terminal state has no way out: resurrection is refused with 422 and
 *      "… X is final.";
 *   R2 a state only a named action may enter is left out of the lifecycle's
 *      `editable` whitelist, so a PATCH gets 422 and the `editHint`;
 *   R3 among non-terminal operational states, every move the app, a route or
 *      an existing test performs is kept, so no form breaks;
 *   R4 a directory-style status (supplier, vehicle, CRM task, network member,
 *      course, fleet contract) may have no terminal state, but the table still
 *      names every state, so an unknown or legacy stored status fails closed.
 *
 *  Deliberately not declared: `receipts.status` (no write path), the free-text
 *  CRM `campaigns.status`, `leads.stage` and `opportunities.stage`, and
 *  `users.status`, which the auth service guards with compare-and-set
 *  predicates.
 *  This module is the single function that consults those tables, so a route,
 *  the generic collection writer and a test all refuse the same moves with the
 *  same words.
 *
 *  The refusal is the existing rule-violation shape, `{ code: 'rule_violated',
 *  message, field }`, which the server turns into 422 with `field: 'status'`
 *  (`'to'` for the job stage machine, whose action body names the target
 *  `to`). The 409/422 split the routes follow is deliberate:
 *
 *   - a SAME-STATE repeat of an action ("already approved", "already posted")
 *     stays 409 conflict at the route — the thing already happened, and the
 *     client's answer is to reload, which is how the finance and HR screens
 *     read a conflict;
 *   - a WRONG-STATE move the table forbids is 422 rule_violated, from here;
 *   - editing a frozen document with no status move (an approved estimate, an
 *     issued invoice, a posted run) stays 409 at the route.
 *
 *  Pure: no I/O and no clock. Creation is not a transition — the initial state
 *  is decided by the create path, not checked here. */
import {
  JOB_ASSIGNMENT_STATUS_TRANSITIONS,
  JOB_STAGE_TRANSITIONS,
  JOB_STATUS_TRANSITIONS,
} from '../entities/jobCard'
import { ESTIMATE_STATUS_TRANSITIONS } from '../entities/estimate'
import { INVOICE_STATUS_TRANSITIONS, INVOICE_ZATCA_TRANSITIONS } from '../entities/invoice'
import { CREDIT_NOTE_STATUS_TRANSITIONS } from '../entities/creditNote'
import { DEBIT_NOTE_STATUS_TRANSITIONS } from '../entities/debitNote'
import {
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  REQUISITION_STATUS_TRANSITIONS,
  SUPPLIER_STATUS_TRANSITIONS,
} from '../entities/procurement'
import {
  EMPLOYMENT_STATUS_TRANSITIONS,
  LEAVE_STATUS_TRANSITIONS,
  PAYROLL_RUN_STATUS_TRANSITIONS,
  TIMESHEET_STATUS_TRANSITIONS,
} from '../entities/hr'
import { APPOINTMENT_STATUS_TRANSITIONS } from '../entities/appointment'
import {
  INSPECTION_FINDING_REVIEW_TRANSITIONS,
  INSPECTION_MEDIA_STAGE_TRANSITIONS,
} from '../entities/inspection'
import { DECLINED_JOB_STATUS_TRANSITIONS } from '../entities/declined-job'
import {
  PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
  PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
  PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
  PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
} from '../entities/parts-network'
import {
  TRAINING_COURSE_STATUS_TRANSITIONS,
  TRAINING_ENROLMENT_STATUS_TRANSITIONS,
} from '../entities/training'
import { WARRANTY_STATUS_TRANSITIONS } from '../entities/warranty'
import { WAREHOUSE_ZONE_STATUS_TRANSITIONS } from '../entities/warehouse'
import { CRM_TASK_STATUS_TRANSITIONS } from '../entities/crm'
import { SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS } from '../entities/subscription'
import { FLEET_CONTRACT_STATUS_TRANSITIONS } from '../entities/fleet'
import { VEHICLE_STATUS_TRANSITIONS } from '../entities/vehicle'
import { DRIVER_STATUS_TRANSITIONS } from '../entities/driver'
/* ── V5-01: business registration and verification states ── */
import { VERIFICATION_STATUS_TRANSITIONS } from '../entities/registration'
/* ── end V5-01 ── */
/* ── OC-03: PDPL data-subject requests ── */
import { DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS } from '../entities/pdpl'
/* ── end OC-03 ── */
import {
  INSURANCE_CLAIM_STATUS_TRANSITIONS,
  INSURANCE_POLICY_STATUS_TRANSITIONS,
} from '../entities/insurance'
/* ── repair authorization workspace ── */
import { REPAIR_CASE_STAGE_TRANSITIONS } from '../entities/repair-case'
/* ── end repair authorization ── */
import {
  LOAN_CONTRACT_STATUS_TRANSITIONS,
  LOAN_REPAYMENT_STATUS_TRANSITIONS,
} from '../entities/loan'
/* ── BLK-013 pack T: time & attendance ── */
import { TIME_CLOCK_STATUS_TRANSITIONS } from '../entities/time-clock'
/* ── end pack T ── */
/* ── CC-01: per-job timer with pause reasons ── */
import { JOB_TIMER_STATUS_TRANSITIONS } from '../entities/job-timer'
/* ── end CC-01 ── */
/* ── GL-05: technician part requests ── */
import { JOB_PART_REQUEST_STATUS_TRANSITIONS } from '../entities/job-part-request'
/* ── end GL-05 ── */
import type { RuleFailure } from './money'
/* ── BLK-013 pack Q: platform administration ── */
import { ORGANIZATION_STATUS_TRANSITIONS } from '../entities/organization'
/* ── end pack Q ── */
/* ── BLK-013 pack R: call center ── */
import { CALL_LOG_STATUS_TRANSITIONS } from '../entities/call-log'
/* ── end pack R ── */
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { SUPPLIER_BILL_STATUS_TRANSITIONS } from '../entities/supplierBill'
/* ── end pack S ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */
import { PERFORMANCE_REVIEW_STATUS_TRANSITIONS } from '../entities/staff'
/* ── end pack U ── */
/* ── GL-07: part warranty claims ── */
import { PART_WARRANTY_CLAIM_TRANSITIONS } from '../entities/partWarranty'
/* ── end GL-07 ── */
/* ── PR-14: the remaining money and stock lifecycles ── */
import { COMMISSION_LINE_STATUS_TRANSITIONS } from '../entities/commission'
import { DAILY_CLOSE_STATUS_TRANSITIONS } from '../entities/daily-close'
import { FISCAL_PERIOD_STATUS_TRANSITIONS } from '../entities/ledger'
import { PAYMENT_TOKEN_STATUS_TRANSITIONS } from '../entities/payment-token'
import { DISCOUNT_CODE_STATUS_TRANSITIONS } from '../entities/promotion'
import { PART_WARRANTY_STATUS_TRANSITIONS } from '../entities/partWarranty'
import {
  TOOL_STATUS_TRANSITIONS,
  TOOL_REQUEST_STATUS_TRANSITIONS,
} from '../entities/workshop-tool'
import {
  STORED_ITEM_STATUS_TRANSITIONS,
  LOANER_AGREEMENT_STATUS_TRANSITIONS,
} from '../entities/workshop-ops'
import {
  ZATCA_UNIT_STATUS_TRANSITIONS,
  ZATCA_SUBMISSION_STATUS_TRANSITIONS,
} from '../entities/zatca-admin'
import { REFERRAL_STATUS_TRANSITIONS } from '../entities/crm-loyalty'
import { FLEET_VERSION_STATUS_TRANSITIONS } from '../entities/fleet'
import {
  INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS,
  INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS,
} from '../entities/insurance'
/* ── end PR-14 ── */

export type LifecycleKey =
  | 'jobStage'
  | 'estimate'
  | 'invoice'
  | 'invoiceZatca'
  | 'creditNote'
  | 'debitNote'
  | 'requisition'
  | 'purchaseOrder'
  | 'payrollRun'
  | 'insurancePolicy'
  | 'insuranceClaim'
  /* ── repair authorization workspace ── */
  | 'repairCase'
  /* ── end repair authorization ── */
  | 'loanContract'
  | 'loanRepayment'
  | 'jobStatus'
  /* ── CC-03: the technician answers an assignment ── */
  | 'jobAssignment'
  /* ── end CC-03 ── */
  | 'appointment'
  | 'inspectionMediaStage'
  /* ── GL-06: findings review flow ── */
  | 'inspectionFindingReview'
  /* ── end GL-06 ── */
  | 'declinedJob'
  | 'supplier'
  | 'employment'
  | 'timesheet'
  | 'leaveRequest'
  | 'partsNetworkMember'
  | 'partsNetworkRequest'
  | 'partsNetworkQuotation'
  | 'partsNetworkOrder'
  | 'trainingCourse'
  | 'trainingEnrolment'
  | 'warranty'
  | 'warehouseZone'
  | 'crmTask'
  | 'subscriptionRequest'
  | 'fleetContract'
  | 'vehicle'
  /* ── MM-01: driver master record ── */
  | 'driver'
  /* ── end MM-01 ── */
  /* ── BLK-013 pack Q: platform administration ── */
  | 'organization'
  /* ── end pack Q ── */
  /* ── BLK-013 pack R: call center ── */
  | 'callLog'
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  | 'supplierBill'
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  | 'timeClockEntry'
  /* ── end pack T ── */
  /* ── CC-01: per-job timer with pause reasons ── */
  | 'jobTimer'
  /* ── end CC-01 ── */
  /* ── GL-05: technician part requests ── */
  | 'jobPartRequest'
  /* ── end GL-05 ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  | 'performanceReview'
  /* ── end pack U ── */
  /* ── GL-07: part warranty claims against a supplier or the OEM ── */
  | 'partWarrantyClaim'
  /* ── end GL-07 ── */
  /* ── V5-01: business registration and verification states ── */
  | 'verificationState'
  /* ── end V5-01 ── */
  /* ── OC-03: PDPL data-subject requests ── */
  | 'dataSubjectRequest'
  /* ── end OC-03 ── */
  /* ── PR-14: the remaining money and stock lifecycles ── */
  | 'commissionLine'
  | 'dailyClose'
  | 'fiscalPeriod'
  | 'paymentToken'
  | 'discountCode'
  | 'partWarranty'
  | 'workshopTool'
  | 'toolRequest'
  | 'storedItem'
  | 'loanerAgreement'
  | 'zatcaUnit'
  | 'zatcaSubmission'
  | 'referral'
  | 'fleetVersion'
  | 'insuranceRepairAuth'
  | 'insuranceSupplement'
  /* ── end PR-14 ── */

export interface Lifecycle {
  /** The declared table: every state a key, terminal states an empty list. */
  table: Readonly<Record<string, readonly string[]>>
  /** The subject of every refusal sentence — "An invoice at paid …". */
  label: string
  /** The field a refusal names; the client highlights it. */
  field: string
  /** Targets a plain edit (PATCH) may set. A fail-closed whitelist: every
   *  other target has its own action carrying its own controls (ceiling,
   *  segregation of duties, the ZATCA chain, a mandatory reason). */
  editable: readonly string[]
  /** Appended to the edit refusal, naming the action to use instead. */
  editHint?: string
}

export const LIFECYCLES: Readonly<Record<LifecycleKey, Lifecycle>> = {
  jobStage: { table: JOB_STAGE_TRANSITIONS, label: 'A job', field: 'to', editable: [] },
  estimate: {
    table: ESTIMATE_STATUS_TRANSITIONS,
    label: 'An estimate',
    field: 'status',
    editable: ['draft', 'sent', 'expired'],
    editHint:
      'Use Approve, which checks the approval ceiling and segregation of duties, or Reject, which records the reason.',
  },
  invoice: {
    table: INVOICE_STATUS_TRANSITIONS,
    label: 'An invoice',
    field: 'status',
    /* Mirrors `invoiceUpdate.status` — issuing and payment are actions. */
    editable: ['draft', 'cancelled'],
    editHint: 'Issue it, or record a payment against it.',
  },
  invoiceZatca: {
    table: INVOICE_ZATCA_TRANSITIONS,
    label: 'A ZATCA submission',
    field: 'zatcaStatus',
    /* Only the clearance/reporting client moves it, from the authority's
     * answer. Nothing is set by an edit. */
    editable: [],
    editHint: 'It follows the authority; resubmission goes through the ZATCA queue.',
  },
  creditNote: {
    table: CREDIT_NOTE_STATUS_TRANSITIONS,
    label: 'A credit note',
    field: 'status',
    /* Both moves are actions: issue posts the ledger reversal under the
     * approval ceiling, cancel is explicit. Nothing is set by an edit. */
    editable: [],
    editHint: 'Issue it or cancel it.',
  },
  debitNote: {
    table: DEBIT_NOTE_STATUS_TRANSITIONS,
    label: 'A debit note',
    field: 'status',
    /* As for credit notes: issue signs, chains and posts under the ceiling;
     * cancel is explicit. Nothing is set by an edit. */
    editable: [],
    editHint: 'Issue it or cancel it.',
  },
  requisition: {
    table: REQUISITION_STATUS_TRANSITIONS,
    label: 'A requisition',
    field: 'status',
    editable: [],
  },
  purchaseOrder: {
    table: PURCHASE_ORDER_STATUS_TRANSITIONS,
    label: 'A purchase order',
    field: 'status',
    editable: [],
  },
  payrollRun: {
    table: PAYROLL_RUN_STATUS_TRANSITIONS,
    label: 'A payroll run',
    field: 'status',
    editable: [],
    editHint: 'Post it.',
  },
  insurancePolicy: {
    table: INSURANCE_POLICY_STATUS_TRANSITIONS,
    label: 'An insurance policy',
    field: 'status',
    editable: [],
  },
  insuranceClaim: {
    table: INSURANCE_CLAIM_STATUS_TRANSITIONS,
    label: 'An insurance claim',
    field: 'status',
    editable: [],
  },
  loanContract: {
    table: LOAN_CONTRACT_STATUS_TRANSITIONS,
    label: 'A loan contract',
    field: 'status',
    editable: [],
  },
  loanRepayment: {
    table: LOAN_REPAYMENT_STATUS_TRANSITIONS,
    label: 'A loan repayment',
    field: 'status',
    editable: [],
  },

  /* ------------------------------------------------------------- workshop */
  jobStatus: {
    table: JOB_STATUS_TRANSITIONS,
    label: 'A job status',
    field: 'status',
    editable: [],
    editHint: 'It follows the stage; use POST /jobs/:id/transition.',
  },
  /* ── CC-03: the technician answers an assignment (W9 · N20) ── */
  jobAssignment: {
    table: JOB_ASSIGNMENT_STATUS_TRANSITIONS,
    label: 'An assignment',
    field: 'status',
    /* No PATCH reaches this table: it is not a registered collection, and the
     * two routes that move it (`respond`, `answer`) each carry their own
     * identity check — only the technician the job was offered to answers it,
     * and only a caller with `jobcards:e` answers the change request. */
    editable: [],
    editHint: 'Use Accept, Reject or Request change on the job, or answer the change request.',
  },
  /* ── end CC-03 ── */
  appointment: {
    table: APPOINTMENT_STATUS_TRANSITIONS,
    label: 'An appointment',
    field: 'status',
    /* `completed` means "kept, with a job card behind it" — only the
     * open-a-job-card action enters it. */
    editable: ['awaiting', 'confirmed', 'cancelled', 'no-show'],
    editHint: 'Open a job card from it, which marks it completed.',
  },
  inspectionMediaStage: {
    table: INSPECTION_MEDIA_STAGE_TRANSITIONS,
    label: 'An inspection photo',
    field: 'stage',
    editable: [],
  },
  /* ── GL-06: findings review flow ── */
  /* Every move is an action on `routes/inspection.ts` (request a check, the
   * supervisor's decision, the advisor's release) or a customer answer
   * settled by the estimate's approval paths. Nothing is set by an edit, so a
   * PATCH can never carry a finding past a gate. */
  inspectionFindingReview: {
    table: INSPECTION_FINDING_REVIEW_TRANSITIONS,
    label: 'An inspection finding',
    field: 'reviewStatus',
    editable: [],
    editHint: 'Request a check, record the supervisor decision, then release it from the advisor review.',
  },
  /* ── end GL-06 ── */
  declinedJob: {
    table: DECLINED_JOB_STATUS_TRANSITIONS,
    label: 'A declined job',
    field: 'status',
    /* Every state; the table alone decides. `declined` is in the list but no
     * edge enters it, so an edit back to it is still refused. */
    editable: [
      'declined',
      'follow_up_scheduled',
      'contacted',
      'reconsidering',
      'approved_later',
      'permanently_declined',
      'expired',
    ],
  },

  /* --------------------------------------------------------------- people */
  employment: {
    table: EMPLOYMENT_STATUS_TRANSITIONS,
    label: 'An employee',
    field: 'status',
    editable: ['active', 'on_leave', 'terminated'],
  },
  timesheet: {
    table: TIMESHEET_STATUS_TRANSITIONS,
    label: 'A timesheet',
    field: 'status',
    /* Approval is a plain edit today; there is no action route. */
    editable: ['submitted', 'approved', 'rejected'],
  },
  leaveRequest: {
    table: LEAVE_STATUS_TRANSITIONS,
    label: 'A leave request',
    field: 'status',
    editable: [],
    editHint: 'Approve or reject it.',
  },
  trainingCourse: {
    table: TRAINING_COURSE_STATUS_TRANSITIONS,
    label: 'A training course',
    field: 'status',
    editable: ['draft', 'active', 'archived'],
  },
  trainingEnrolment: {
    table: TRAINING_ENROLMENT_STATUS_TRANSITIONS,
    label: 'An enrolment',
    field: 'status',
    editable: ['enrolled', 'in_progress', 'completed', 'withdrawn'],
  },

  /* --------------------------------------------------------------- supply */
  supplier: {
    table: SUPPLIER_STATUS_TRANSITIONS,
    label: 'A supplier',
    field: 'status',
    editable: ['active', 'inactive'],
  },
  warehouseZone: {
    table: WAREHOUSE_ZONE_STATUS_TRANSITIONS,
    label: 'A warehouse zone',
    field: 'status',
    editable: ['active', 'maintenance', 'closed'],
  },
  warranty: {
    table: WARRANTY_STATUS_TRANSITIONS,
    label: 'A warranty',
    field: 'status',
    editable: ['active', 'claimed', 'expired'],
  },
  partsNetworkMember: {
    table: PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
    label: 'A network member',
    field: 'status',
    editable: ['pending', 'active', 'suspended'],
  },
  partsNetworkRequest: {
    table: PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
    label: 'A network request',
    field: 'status',
    editable: ['open', 'closed', 'cancelled'],
    editHint: 'A request is quoted when a quotation arrives and ordered when one is accepted.',
  },
  partsNetworkQuotation: {
    table: PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
    label: 'A quotation',
    field: 'status',
    /* Mirrors `partsNetworkQuotationUpdate.status`. */
    editable: ['pending', 'rejected', 'withdrawn'],
    editHint: 'Accept it, which also rejects the others and raises the order.',
  },
  partsNetworkOrder: {
    table: PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
    label: 'A network order',
    field: 'status',
    editable: ['placed', 'shipped', 'received', 'cancelled'],
  },

  /* ------------------------------------------------------------ customers */
  vehicle: {
    table: VEHICLE_STATUS_TRANSITIONS,
    label: 'A vehicle',
    field: 'status',
    editable: ['active', 'service', 'inactive'],
  },
  /* ── GL-05: technician part requests ── */
  /* Every move is an action with its own control — the approver's configured
   * role and independence from the requester, the storekeeper's stock
   * movement — so nothing is editable (R2). */
  jobPartRequest: {
    table: JOB_PART_REQUEST_STATUS_TRANSITIONS,
    label: 'A part request',
    field: 'status',
    editable: [],
    editHint: 'An approver approves or declines it; the storekeeper issues it.',
  },
  /* ── end GL-05 ── */
  /* ── MM-01: driver master record ── */
  /* A directory status, like the vehicle's: a driver is on the road, away
   * from it, stood down, or no longer driving here. Every state is editable —
   * the move is a roster change, not a document that needs an action. */
  driver: {
    table: DRIVER_STATUS_TRANSITIONS,
    label: 'A driver',
    field: 'status',
    editable: ['active', 'on_leave', 'suspended', 'inactive'],
  },
  /* ── end MM-01 ── */
  fleetContract: {
    table: FLEET_CONTRACT_STATUS_TRANSITIONS,
    label: 'A fleet contract',
    field: 'contractStatus',
    /* `active` is renewal's alone: a reactivation always carries a new term. */
    editable: ['renewal', 'expired', 'suspended'],
    editHint: 'Renew it, which moves the term forward and sets it active.',
  },
  crmTask: {
    table: CRM_TASK_STATUS_TRANSITIONS,
    label: 'A CRM task',
    field: 'status',
    editable: ['todo', 'in_progress', 'done'],
  },
  subscriptionRequest: {
    table: SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS,
    label: 'A subscription request',
    field: 'status',
    editable: [],
    editHint: 'The platform approves or rejects it.',
  },
  /* ── BLK-013 pack Q: platform administration ── */
  /* The tenant itself (`organizations.status`). No writer and no collection:
   * the platform route (`server/src/routes/platform.ts`) is the only path that
   * moves it, via `assertTransition('organization', …)` as an action, and
   * 0036's trigger refuses the move outside the platform scope. Nothing is
   * editable, so even a future generic edit path could not set it. */
  organization: {
    table: ORGANIZATION_STATUS_TRANSITIONS,
    label: 'An organization',
    field: 'status',
    editable: [],
    editHint: 'The platform suspends or activates it.',
  },
  /* ── end pack Q ── */

  /* ── V5-01: business registration and verification states ── */
  /* One of the six verification states on a business registration. Six rows
   * move through this table independently: verifying the tax registration is
   * not a statement about the industry licence, so there is no combined status
   * and no order between them. Nothing is terminal (R4) — a verified CR
   * expires, a licence lapses, a representative leaves — and every move but
   * the one back to `pending` carries a mandatory reason, enforced by
   * `verificationDecision`. Nothing is editable: the only path is the
   * platform's own decision route. */
  verificationState: {
    table: VERIFICATION_STATUS_TRANSITIONS,
    label: 'A verification state',
    field: 'status',
    editable: [],
    editHint: 'The platform decides each verification state.',
  },
  /* ── end V5-01 ── */

  /* ── BLK-013 pack R: call center ── */
  callLog: {
    table: CALL_LOG_STATUS_TRANSITIONS,
    label: 'A call log',
    field: 'status',
    /* Every state: no call-log move has a named action of its own, the same as
     * `crmTask`. `logged` is listed but no edge enters it, and `resolved` has
     * no way out, so the table alone refuses a reopened call (R1). */
    editable: ['logged', 'follow_up_required', 'resolved'],
  },
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  supplierBill: {
    table: SUPPLIER_BILL_STATUS_TRANSITIONS,
    label: 'A supplier bill',
    field: 'status',
    /* Every move is an action with a ledger consequence — post (ceiling and
     * segregation of duties), pay (Idempotency-Key, cumulative ceiling), void
     * (a reason, and the mirror entry) — so nothing is set by an edit. */
    editable: [],
    editHint: 'Post it, record a payment against it, or void it.',
  },
  /* ── end pack S ── */

  /* ── BLK-013 pack T: time & attendance ── */
  timeClockEntry: {
    table: TIME_CLOCK_STATUS_TRANSITIONS,
    label: 'A time entry',
    field: 'status',
    /* Clock-out, break start/end and void are actions on
     * `routes/time-clock.ts`. The one edit-shaped move is a manager correction
     * that adds a clock-out to a live shift, which closes it. */
    editable: ['closed'],
    editHint: 'Clock in, clock out and breaks are punches; a manager voids an entry with a reason.',
  },
  /* ── end pack T ── */
  /* ── CC-01: per-job timer with pause reasons ── */
  jobTimer: {
    table: JOB_TIMER_STATUS_TRANSITIONS,
    label: 'A job timer',
    field: 'status',
    /* Start, pause, resume and stop are all actions on
     * `routes/job-timer.ts`; no generic edit moves a timer. */
    editable: [],
    editHint: 'Start, pause, resume and stop are the job timer actions.',
  },
  /* ── end CC-01 ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  /* Both moves are actions: submit freezes the ratings (reviewer or HR), and
   * acknowledge is the employee's alone. Nothing is set by an edit. Staff
   * schedules carry a `published` flag, not a status, so they have no
   * lifecycle here. */
  performanceReview: {
    table: PERFORMANCE_REVIEW_STATUS_TRANSITIONS,
    label: 'A performance review',
    field: 'status',
    editable: [],
    editHint: 'Submit it, or have the employee acknowledge it.',
  },
  /* ── end pack U ── */
  /* ── GL-07: part warranty claims ── */
  /* Every move is `POST /part-warranty-claims/:id/transition`, which stamps
   * the submitted/decided/settled time and, on settling, the settlement. The
   * collection has no generic write, so nothing is editable. */
  partWarrantyClaim: {
    table: PART_WARRANTY_CLAIM_TRANSITIONS,
    label: 'A warranty claim',
    field: 'status',
    editable: [],
    editHint: 'Submit, decide, settle or cancel it with the claim actions.',
  },
  /* ── end GL-07 ── */
  /* ── repair authorization workspace ── */
  repairCase: {
    table: REPAIR_CASE_STAGE_TRANSITIONS,
    label: 'A repair case',
    field: 'stage',
    /* Every move is a named action on routes/repair-cases.ts: verification,
     * consent, submission, the insurer's decision, completion and the close
     * each carry their own controls. Nothing is set by an edit. */
    editable: [],
    editHint: 'Use the stage actions on the repair-authorization workspace.',
  },
  /* ── end repair authorization ── */
  /* ── OC-03: PDPL data-subject requests ── */
  dataSubjectRequest: {
    table: DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS,
    label: 'A data-subject request',
    field: 'status',
    /* Nothing is set by a plain edit. Every move carries something an edit
     * cannot: accepting the identity, recording who handled it, or stating the
     * outcome that closing one requires. */
    editable: [],
    editHint:
      'Move it with the request action, which records who handled it and what was done.',
  },
  /* ── end OC-03 ── */
  /* ── PR-14: the remaining money and stock lifecycles ── */
  /* Each table says why beside its enum. Where the enum names a state nothing
   * writes, the table gives it no way in rather than inventing a move. */
  commissionLine: {
    table: COMMISSION_LINE_STATUS_TRANSITIONS,
    label: 'A commission line',
    field: 'status',
    editable: [],
    editHint: 'A reversal is a new line.',
  },
  dailyClose: {
    table: DAILY_CLOSE_STATUS_TRANSITIONS,
    label: 'A daily close',
    field: 'status',
    editable: [],
    editHint: 'Close the day from the daily close screen.',
  },
  fiscalPeriod: {
    table: FISCAL_PERIOD_STATUS_TRANSITIONS,
    label: 'A fiscal period',
    field: 'status',
    editable: [],
    editHint: 'Lock or reopen it with the period action.',
  },
  paymentToken: {
    table: PAYMENT_TOKEN_STATUS_TRANSITIONS,
    label: 'A saved card',
    field: 'status',
    editable: [],
    editHint: 'The customer removes it.',
  },
  discountCode: {
    table: DISCOUNT_CODE_STATUS_TRANSITIONS,
    label: 'A discount code',
    field: 'status',
    editable: ['active', 'paused'],
  },
  partWarranty: {
    table: PART_WARRANTY_STATUS_TRANSITIONS,
    label: 'A part line',
    field: 'status',
    editable: [],
    editHint: 'Close the part line.',
  },
  workshopTool: {
    table: TOOL_STATUS_TRANSITIONS,
    label: 'A tool',
    field: 'status',
    editable: ['available', 'maintenance', 'retired'],
    editHint: 'Check it out to a technician.',
  },
  toolRequest: {
    table: TOOL_REQUEST_STATUS_TRANSITIONS,
    label: 'A tool request',
    field: 'status',
    editable: [],
    editHint: 'Approve, reject or cancel it; a checkout fulfils it.',
  },
  storedItem: {
    table: STORED_ITEM_STATUS_TRANSITIONS,
    label: 'A stored item',
    field: 'status',
    editable: [],
    editHint: 'Release it.',
  },
  loanerAgreement: {
    table: LOANER_AGREEMENT_STATUS_TRANSITIONS,
    label: 'A loan',
    field: 'status',
    editable: [],
    editHint: 'Record the return.',
  },
  zatcaUnit: {
    table: ZATCA_UNIT_STATUS_TRANSITIONS,
    label: 'An EGS unit',
    field: 'status',
    editable: [],
    editHint: 'Use the onboarding steps.',
  },
  zatcaSubmission: {
    table: ZATCA_SUBMISSION_STATUS_TRANSITIONS,
    label: 'A queued ZATCA submission',
    field: 'status',
    editable: [],
    editHint: "Only the authority's answer settles it.",
  },
  referral: {
    table: REFERRAL_STATUS_TRANSITIONS,
    label: 'A referral',
    field: 'status',
    editable: [],
    editHint: 'Reward or cancel it.',
  },
  fleetVersion: {
    table: FLEET_VERSION_STATUS_TRANSITIONS,
    label: 'A contract version',
    field: 'status',
    editable: [],
    editHint: 'Approve or reject it.',
  },
  insuranceRepairAuth: {
    table: INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS,
    label: 'A repair authorization',
    field: 'status',
    editable: [],
    editHint: 'Record a new authorization, which supersedes it.',
  },
  insuranceSupplement: {
    table: INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS,
    label: 'A claim supplement',
    field: 'status',
    editable: [],
    editHint: "Record the insurer's answer.",
  },
  /* ── end PR-14 ── */
}

function hasState(table: Readonly<Record<string, readonly string[]>>, state: string): boolean {
  return Object.prototype.hasOwnProperty.call(table, state)
}

/** `true` iff the table lists `to` among `from`'s targets. No same-state
 *  allowance: a state never lists itself. */
export function isTransitionAllowed(entity: LifecycleKey, from: string, to: string): boolean {
  const table = LIFECYCLES[entity].table
  return hasState(table, from) && (table[from] ?? []).includes(to)
}

/** The states `from` may move to; empty for a terminal or unknown state. */
export function allowedTransitions(entity: LifecycleKey, from: string): readonly string[] {
  const table = LIFECYCLES[entity].table
  return hasState(table, from) ? (table[from] ?? []) : []
}

/** A declared state with no way out. */
export function isTerminalStatus(entity: LifecycleKey, status: string): boolean {
  const table = LIFECYCLES[entity].table
  return hasState(table, status) && (table[status] ?? []).length === 0
}

export interface TransitionOptions {
  /** A move to the current state. Default `true`: a full-object PATCH that
   *  repeats the current status is a no-op, not a refusal. Actions pass
   *  `false` after handling their own "already done" 409. */
  allowSame?: boolean
  /** `'edit'` additionally restricts the target to the lifecycle's editable
   *  whitelist, so a PATCH cannot perform a move that has its own action. */
  via?: 'action' | 'edit'
}

/** The one transition guard. Checks, in order: the target is a known state;
 *  the current state is known (a legacy or corrupt row fails closed — nothing
 *  may move from a state the table does not recognise); same-state handling;
 *  the edit whitelist; the table. */
export function checkTransition(
  entity: LifecycleKey,
  from: string,
  to: string,
  options: TransitionOptions = {},
): RuleFailure | null {
  const lifecycle = LIFECYCLES[entity]
  const fail = (message: string): RuleFailure => ({
    code: 'rule_violated',
    message,
    field: lifecycle.field,
  })
  if (!hasState(lifecycle.table, to)) {
    return fail(`${lifecycle.label} cannot move to an unknown status (${to}).`)
  }
  if (!hasState(lifecycle.table, from)) {
    return fail(`${lifecycle.label} has an unrecognised status (${from}); no move is allowed from it.`)
  }
  if (from === to) {
    if (options.allowSame !== false) return null
    return fail(`${lifecycle.label} is already ${to}.`)
  }
  if (options.via === 'edit' && !lifecycle.editable.includes(to)) {
    const hint = lifecycle.editHint ? ` ${lifecycle.editHint}` : ''
    return fail(`${lifecycle.label} cannot be set to ${to} by an edit; that move has its own action.${hint}`)
  }
  if (!isTransitionAllowed(entity, from, to)) {
    const final = isTerminalStatus(entity, from) ? ` ${from} is final.` : ''
    return fail(`${lifecycle.label} at ${from} cannot move to ${to}.${final}`)
  }
  return null
}

