/** The lifecycle transition framework (S3-T1/S3-T2), tested without a database.
 *
 *  Three things are pinned here:
 *
 *   1. Every declared table is well-formed against its zod enum — every state a
 *      key, every target a state, no self-loops — and its terminal states are
 *      exactly the ones the business treats as final. A table that silently
 *      gained an edge out of `paid` or `cancelled` fails here, not in an audit.
 *   2. `checkTransition`'s semantics: legal, illegal, terminal, same-state,
 *      unknown states (fail closed) and the edit whitelist.
 *   3. The job stage machine behaves byte-for-byte as before it was moved onto
 *      the framework, and the generic collection writer runs the guard before
 *      the writer's own refusals.
 *
 *  Route-level behaviour (every legal move succeeds over HTTP, illegal ones are
 *  422) is `money-transitions.test.ts` for the money lifecycles and
 *  `lifecycle-transitions.test.ts` for the rest.
 */
import { describe, expect, it } from 'vitest'
import {
  DEBIT_NOTE_STATUS_TRANSITIONS,
  debitNoteStatus,
  INVOICE_ZATCA_TRANSITIONS,
  zatcaStatus,
  CREDIT_NOTE_STATUS_TRANSITIONS,
  APPOINTMENT_STATUS_TRANSITIONS,
  CRM_TASK_STATUS_TRANSITIONS,
  DECLINED_JOB_STATUS_TRANSITIONS,
  EMPLOYMENT_STATUS_TRANSITIONS,
  FLEET_CONTRACT_STATUS_TRANSITIONS,
  INSPECTION_FINDING_REVIEW_TRANSITIONS,
  INSPECTION_MEDIA_STAGE_TRANSITIONS,
  JOB_STATUS_TRANSITIONS,
  LEAVE_STATUS_TRANSITIONS,
  PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
  PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
  PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
  PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
  SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS,
  SUPPLIER_STATUS_TRANSITIONS,
  TIMESHEET_STATUS_TRANSITIONS,
  TRAINING_COURSE_STATUS_TRANSITIONS,
  TRAINING_ENROLMENT_STATUS_TRANSITIONS,
  VEHICLE_STATUS_TRANSITIONS,
  WAREHOUSE_ZONE_STATUS_TRANSITIONS,
  WARRANTY_STATUS_TRANSITIONS,
  /* ── MM-01: driver master record ── */
  DRIVER_STATUS_TRANSITIONS,
  DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS,
  dataSubjectRequestStatus,
  driverStatus,
  /* ── GL-05: technician part requests ── */
  JOB_PART_REQUEST_STATUS_TRANSITIONS,
  jobPartRequestStatus,
  appointmentStatus,
  crmTaskStatus,
  declinedJobStatus,
  employmentStatus,
  fleetContractStatus,
  inspectionFindingReviewStatus,
  inspectionMediaStage,
  jobStatus,
  leaveStatus,
  partsNetworkMemberStatus,
  partsNetworkOrderStatus,
  partsNetworkQuotationStatus,
  partsNetworkRequestStatus,
  subscriptionRequestStatus,
  supplierStatus,
  timesheetStatus,
  trainingCourseStatus,
  trainingEnrolmentStatus,
  vehicleStatus,
  warehouseZoneStatus,
  warrantyStatus,
  ESTIMATE_STATUS_TRANSITIONS,
  INSURANCE_CLAIM_STATUS_TRANSITIONS,
  INSURANCE_POLICY_STATUS_TRANSITIONS,
  INVOICE_STATUS_TRANSITIONS,
  JOB_STAGE_TRANSITIONS,
  REPAIR_CASE_STAGE_TRANSITIONS,
  repairCaseStage,
  LOAN_CONTRACT_STATUS_TRANSITIONS,
  LOAN_REPAYMENT_STATUS_TRANSITIONS,
  PAYROLL_RUN_STATUS_TRANSITIONS,
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  REQUISITION_STATUS_TRANSITIONS,
  estimateStatus,
  insuranceClaimStatus,
  insurancePolicyStatus,
  invoiceStatus,
  jobStage,
  loanContractStatus,
  loanRepaymentStatus,
  payrollRunStatus,
  purchaseOrderStatus,
  requisitionStatus,
  creditNoteStatus,
  type JobStage,
} from '@salis/contract'
import {
  LIFECYCLES,
  allowedTransitions,
  checkStageTransition,
  checkTransition,
  isTerminalStatus,
  isTransitionAllowed,
  type LifecycleKey,
} from '@salis/contract/rules'
import { ApiError } from '../src/http/errors'
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { SUPPLIER_BILL_STATUS_TRANSITIONS, supplierBillStatus } from '@salis/contract'
/* ── end pack S ── */
import { STATUS_FOR_STAGE } from '../src/routes/workshop'
/* ── BLK-013 pack R: call center ── */
import { CALL_LOG_STATUS_TRANSITIONS, callLogStatus } from '@salis/contract'
/* ── end pack R ── */
import { WRITERS } from '../src/writers/writers'
/* ── BLK-013 pack Q: platform administration ── */
import { ORGANIZATION_STATUS_TRANSITIONS, organizationStatus } from '@salis/contract'
/* ── end pack Q ── */
/* ── BLK-013 pack T: time & attendance ── */
import { TIME_CLOCK_STATUS_TRANSITIONS, timeClockStatus } from '@salis/contract'
import { JOB_ASSIGNMENT_STATUS_TRANSITIONS, jobAssignmentStatus, JOB_TIMER_STATUS_TRANSITIONS, jobTimerStatus } from '@salis/contract'
/* ── end pack T ── */
/* ── BLK-013 pack U ── */
import { PERFORMANCE_REVIEW_STATUS_TRANSITIONS, performanceReviewStatus } from '@salis/contract'
/* ── end pack U ── */
/* ── GL-07 ── */
import { PART_WARRANTY_CLAIM_TRANSITIONS, partWarrantyClaimStatus } from '@salis/contract'
/* ── end GL-07 ── */
/* ── V5-01: business registration and verification states ── */
import { VERIFICATION_STATUS_TRANSITIONS, verificationStatus } from '@salis/contract'
/* ── end V5-01 ── */
/* ── PR-14: the remaining money and stock lifecycles ── */
import {
  COMMISSION_LINE_STATUS_TRANSITIONS,
  commissionLineStatus,
  DAILY_CLOSE_STATUS_TRANSITIONS,
  dailyCloseStatus,
  FISCAL_PERIOD_STATUS_TRANSITIONS,
  fiscalPeriodStatus,
  PAYMENT_TOKEN_STATUS_TRANSITIONS,
  paymentTokenStatus,
  DISCOUNT_CODE_STATUS_TRANSITIONS,
  discountCodeStatus,
  PART_WARRANTY_STATUS_TRANSITIONS,
  partWarrantyStatus,
  TOOL_STATUS_TRANSITIONS,
  toolStatus,
  TOOL_REQUEST_STATUS_TRANSITIONS,
  toolRequestStatus,
  STORED_ITEM_STATUS_TRANSITIONS,
  storedItemStatus,
  LOANER_AGREEMENT_STATUS_TRANSITIONS,
  loanerAgreementStatus,
  ZATCA_UNIT_STATUS_TRANSITIONS,
  zatcaUnitStatus,
  ZATCA_SUBMISSION_STATUS_TRANSITIONS,
  zatcaSubmissionStatus,
  REFERRAL_STATUS_TRANSITIONS,
  referralStatus,
  FLEET_VERSION_STATUS_TRANSITIONS,
  fleetVersionStatus,
  INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS,
  insuranceRepairAuthStatus,
  INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS,
  insuranceSupplementStatus,
} from '@salis/contract'
/* ── end PR-14 ── */

type Table = Readonly<Record<string, readonly string[]>>

const CASES: readonly {
  key: LifecycleKey
  table: Table
  states: readonly string[]
  terminal: readonly string[]
}[] = [
  { key: 'jobStage', table: JOB_STAGE_TRANSITIONS, states: jobStage.options, terminal: ['closed'] },
  {
    key: 'estimate',
    table: ESTIMATE_STATUS_TRANSITIONS,
    states: estimateStatus.options,
    terminal: ['approved', 'rejected'],
  },
  {
    key: 'invoice',
    table: INVOICE_STATUS_TRANSITIONS,
    states: invoiceStatus.options,
    terminal: ['paid', 'cancelled', 'credited'],
  },
  {
    key: 'invoiceZatca',
    table: INVOICE_ZATCA_TRANSITIONS,
    states: zatcaStatus.options,
    terminal: ['cleared', 'reported', 'rejected'],
  },
  {
    key: 'debitNote',
    table: DEBIT_NOTE_STATUS_TRANSITIONS,
    states: debitNoteStatus.options,
    terminal: ['issued', 'cancelled'],
  },
  {
    key: 'creditNote',
    table: CREDIT_NOTE_STATUS_TRANSITIONS,
    states: creditNoteStatus.options,
    terminal: ['issued', 'cancelled'],
  },
  {
    key: 'requisition',
    table: REQUISITION_STATUS_TRANSITIONS,
    states: requisitionStatus.options,
    terminal: ['rejected', 'ordered'],
  },
  {
    key: 'purchaseOrder',
    table: PURCHASE_ORDER_STATUS_TRANSITIONS,
    states: purchaseOrderStatus.options,
    terminal: ['closed'],
  },
  {
    key: 'payrollRun',
    table: PAYROLL_RUN_STATUS_TRANSITIONS,
    states: payrollRunStatus.options,
    terminal: ['posted'],
  },
  {
    key: 'insurancePolicy',
    table: INSURANCE_POLICY_STATUS_TRANSITIONS,
    states: insurancePolicyStatus.options,
    terminal: ['expired', 'cancelled'],
  },
  {
    key: 'insuranceClaim',
    table: INSURANCE_CLAIM_STATUS_TRANSITIONS,
    states: insuranceClaimStatus.options,
    terminal: ['rejected', 'paid'],
  },
  {
    key: 'loanContract',
    table: LOAN_CONTRACT_STATUS_TRANSITIONS,
    states: loanContractStatus.options,
    terminal: ['settled', 'cancelled'],
  },
  {
    key: 'loanRepayment',
    table: LOAN_REPAYMENT_STATUS_TRANSITIONS,
    states: loanRepaymentStatus.options,
    terminal: ['paid'],
  },
  /* The remaining lifecycles (S3-T3). An empty `terminal` is a directory-style
   * status with no final state — the table still names every state, so an
   * unknown one fails closed. */
  { key: 'jobStatus', table: JOB_STATUS_TRANSITIONS, states: jobStatus.options, terminal: ['delivered', 'cancelled'] },
  {
    key: 'appointment',
    table: APPOINTMENT_STATUS_TRANSITIONS,
    states: appointmentStatus.options,
    terminal: ['completed', 'cancelled', 'no-show'],
  },
  {
    key: 'inspectionMediaStage',
    table: INSPECTION_MEDIA_STAGE_TRANSITIONS,
    states: inspectionMediaStage.options,
    terminal: ['before', 'after'],
  },
  /* ── GL-06: findings review flow ── */
  {
    key: 'inspectionFindingReview',
    table: INSPECTION_FINDING_REVIEW_TRANSITIONS,
    states: inspectionFindingReviewStatus.options,
    terminal: ['supervisor_declined', 'customer_approved', 'customer_declined'],
  },
  /* ── end GL-06 ── */
  {
    key: 'declinedJob',
    table: DECLINED_JOB_STATUS_TRANSITIONS,
    states: declinedJobStatus.options,
    terminal: ['permanently_declined', 'expired'],
  },
  { key: 'supplier', table: SUPPLIER_STATUS_TRANSITIONS, states: supplierStatus.options, terminal: [] },
  {
    key: 'employment',
    table: EMPLOYMENT_STATUS_TRANSITIONS,
    states: employmentStatus.options,
    terminal: ['terminated'],
  },
  { key: 'timesheet', table: TIMESHEET_STATUS_TRANSITIONS, states: timesheetStatus.options, terminal: ['approved'] },
  {
    key: 'leaveRequest',
    table: LEAVE_STATUS_TRANSITIONS,
    states: leaveStatus.options,
    terminal: ['approved', 'rejected'],
  },
  {
    key: 'partsNetworkMember',
    table: PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS,
    states: partsNetworkMemberStatus.options,
    terminal: [],
  },
  {
    key: 'partsNetworkRequest',
    table: PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS,
    states: partsNetworkRequestStatus.options,
    terminal: ['closed', 'cancelled'],
  },
  {
    key: 'partsNetworkQuotation',
    table: PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS,
    states: partsNetworkQuotationStatus.options,
    terminal: ['accepted', 'rejected', 'withdrawn'],
  },
  {
    key: 'partsNetworkOrder',
    table: PARTS_NETWORK_ORDER_STATUS_TRANSITIONS,
    states: partsNetworkOrderStatus.options,
    terminal: ['received', 'cancelled'],
  },
  {
    key: 'trainingCourse',
    table: TRAINING_COURSE_STATUS_TRANSITIONS,
    states: trainingCourseStatus.options,
    terminal: [],
  },
  {
    key: 'trainingEnrolment',
    table: TRAINING_ENROLMENT_STATUS_TRANSITIONS,
    states: trainingEnrolmentStatus.options,
    terminal: ['withdrawn'],
  },
  { key: 'warranty', table: WARRANTY_STATUS_TRANSITIONS, states: warrantyStatus.options, terminal: ['expired'] },
  {
    key: 'warehouseZone',
    table: WAREHOUSE_ZONE_STATUS_TRANSITIONS,
    states: warehouseZoneStatus.options,
    terminal: ['closed'],
  },
  { key: 'crmTask', table: CRM_TASK_STATUS_TRANSITIONS, states: crmTaskStatus.options, terminal: [] },
  {
    key: 'subscriptionRequest',
    table: SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS,
    states: subscriptionRequestStatus.options,
    terminal: ['approved', 'rejected'],
  },
  {
    key: 'fleetContract',
    table: FLEET_CONTRACT_STATUS_TRANSITIONS,
    states: fleetContractStatus.options,
    terminal: [],
  },
  { key: 'vehicle', table: VEHICLE_STATUS_TRANSITIONS, states: vehicleStatus.options, terminal: [] },
  /* ── MM-01: driver master record. A directory status like the vehicle's —
   * no final state, so a driver who comes back onto the roster is not
   * refused. ── */
  { key: 'driver', table: DRIVER_STATUS_TRANSITIONS, states: driverStatus.options, terminal: [] },
  /* ── GL-05: technician part requests. Not in WIRED: no writer — each move
   * is an action on `routes/part-requests.ts`. ── */
  {
    key: 'jobPartRequest',
    table: JOB_PART_REQUEST_STATUS_TRANSITIONS,
    states: jobPartRequestStatus.options,
    terminal: ['declined', 'issued'],
  },
  /* ── OC-03: PDPL data-subject requests. Forward only, and all three endings
   * are final: a completed erasure cannot be reopened, because the data it
   * anonymised is gone and a reopened request would promise work that can no
   * longer be done. A second ask is a new request. ── */
  {
    key: 'dataSubjectRequest',
    table: DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS,
    states: dataSubjectRequestStatus.options,
    terminal: ['completed', 'refused', 'withdrawn'],
  },
  /* ── BLK-013 pack Q: platform administration. Not in WIRED below: there is
   * no writer — `routes/platform.ts` moves it as an action, backed by 0036's
   * trigger. ── */
  {
    key: 'organization',
    table: ORGANIZATION_STATUS_TRANSITIONS,
    states: organizationStatus.options,
    terminal: [],
  },
  /* ── end pack Q ── */
  /* ── BLK-013 pack R: call center ── */
  { key: 'callLog', table: CALL_LOG_STATUS_TRANSITIONS, states: callLogStatus.options, terminal: ['resolved'] },
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  {
    key: 'supplierBill',
    table: SUPPLIER_BILL_STATUS_TRANSITIONS,
    states: supplierBillStatus.options,
    terminal: ['paid', 'void'],
  },
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  {
    key: 'timeClockEntry',
    table: TIME_CLOCK_STATUS_TRANSITIONS,
    states: timeClockStatus.options,
    terminal: ['voided'],
  },
  /* ── end pack T ── */
  /* ── CC-01: per-job timer with pause reasons ── */
  {
    key: 'jobTimer',
    table: JOB_TIMER_STATUS_TRANSITIONS,
    states: jobTimerStatus.options,
    terminal: ['stopped'],
  },
  /* ── end CC-01 ── */
  /* ── CC-03: the technician answers an assignment ── */
  {
    key: 'jobAssignment',
    table: JOB_ASSIGNMENT_STATUS_TRANSITIONS,
    states: jobAssignmentStatus.options,
    terminal: ['accepted', 'rejected'],
  },
  /* ── end CC-03 ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  {
    key: 'performanceReview',
    table: PERFORMANCE_REVIEW_STATUS_TRANSITIONS,
    states: performanceReviewStatus.options,
    terminal: ['acknowledged'],
  },
  /* ── end pack U ── */
  /* ── GL-07: part warranty claims ── */
  {
    key: 'partWarrantyClaim',
    table: PART_WARRANTY_CLAIM_TRANSITIONS,
    states: partWarrantyClaimStatus.options,
    terminal: ['rejected', 'settled', 'cancelled'],
  },
  /* ── end GL-07 ── */
  /* ── repair authorization workspace ── */
  {
    key: 'repairCase',
    table: REPAIR_CASE_STAGE_TRANSITIONS,
    states: repairCaseStage.options,
    terminal: ['closed'],
  },
  /* ── end repair authorization ── */
  /* ── V5-01: one of the six verification states on a business registration.
   * Not in WIRED below: there is no writer and no collection — the platform's
   * decision route moves it as an action, backed by 0103's trigger, exactly
   * like `organization`. A directory status with no final state, because a
   * verification is a statement about a moment: a CR expires and a licence
   * lapses, so `verified` has a way back. ── */
  {
    key: 'verificationState',
    table: VERIFICATION_STATUS_TRANSITIONS,
    states: verificationStatus.options,
    terminal: [],
  },
  /* ── end V5-01 ── */
  /* ── PR-14: the remaining money and stock lifecycles ── */
  {
    key: 'commissionLine',
    table: COMMISSION_LINE_STATUS_TRANSITIONS,
    states: commissionLineStatus.options,
    terminal: ['accrued', 'reversed'],
  },
  {
    key: 'dailyClose',
    table: DAILY_CLOSE_STATUS_TRANSITIONS,
    states: dailyCloseStatus.options,
    terminal: ['closed'],
  },
  {
    key: 'fiscalPeriod',
    table: FISCAL_PERIOD_STATUS_TRANSITIONS,
    states: fiscalPeriodStatus.options,
    terminal: [],
  },
  {
    key: 'paymentToken',
    table: PAYMENT_TOKEN_STATUS_TRANSITIONS,
    states: paymentTokenStatus.options,
    terminal: ['removed'],
  },
  {
    key: 'discountCode',
    table: DISCOUNT_CODE_STATUS_TRANSITIONS,
    states: discountCodeStatus.options,
    terminal: [],
  },
  {
    key: 'partWarranty',
    table: PART_WARRANTY_STATUS_TRANSITIONS,
    states: partWarrantyStatus.options,
    terminal: ['fitted'],
  },
  {
    key: 'workshopTool',
    table: TOOL_STATUS_TRANSITIONS,
    states: toolStatus.options,
    terminal: [],
  },
  {
    key: 'toolRequest',
    table: TOOL_REQUEST_STATUS_TRANSITIONS,
    states: toolRequestStatus.options,
    terminal: ['rejected', 'cancelled', 'fulfilled'],
  },
  {
    key: 'storedItem',
    table: STORED_ITEM_STATUS_TRANSITIONS,
    states: storedItemStatus.options,
    terminal: ['released'],
  },
  {
    key: 'loanerAgreement',
    table: LOANER_AGREEMENT_STATUS_TRANSITIONS,
    states: loanerAgreementStatus.options,
    terminal: ['returned', 'cancelled'],
  },
  {
    key: 'zatcaUnit',
    table: ZATCA_UNIT_STATUS_TRANSITIONS,
    states: zatcaUnitStatus.options,
    terminal: ['revoked'],
  },
  {
    key: 'zatcaSubmission',
    table: ZATCA_SUBMISSION_STATUS_TRANSITIONS,
    states: zatcaSubmissionStatus.options,
    terminal: ['done', 'rejected'],
  },
  {
    key: 'referral',
    table: REFERRAL_STATUS_TRANSITIONS,
    states: referralStatus.options,
    terminal: ['rewarded', 'cancelled'],
  },
  {
    key: 'fleetVersion',
    table: FLEET_VERSION_STATUS_TRANSITIONS,
    states: fleetVersionStatus.options,
    terminal: ['approved', 'rejected'],
  },
  {
    key: 'insuranceRepairAuth',
    table: INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS,
    states: insuranceRepairAuthStatus.options,
    terminal: ['revoked', 'exhausted', 'expired', 'superseded'],
  },
  {
    key: 'insuranceSupplement',
    table: INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS,
    states: insuranceSupplementStatus.options,
    terminal: ['approved', 'rejected', 'withdrawn'],
  },
  /* ── end PR-14 ── */
]

const sorted = (xs: Iterable<string>) => [...xs].sort()

describe('checkTransition · every declared lifecycle table is well-formed', () => {
  it('covers every declared lifecycle', () => {
    expect(sorted(Object.keys(LIFECYCLES))).toEqual(sorted(CASES.map((c) => c.key)))
  })

  for (const c of CASES) {
    describe(c.key, () => {
      it('is the table the framework consults', () => {
        expect(LIFECYCLES[c.key].table).toBe(c.table)
      })

      it('has every enum state as a key, and no other key', () => {
        expect(sorted(Object.keys(c.table))).toEqual(sorted(c.states))
      })

      it('targets only enum states, with no self-loops', () => {
        for (const [from, targets] of Object.entries(c.table)) {
          for (const to of targets) {
            expect(c.states, `${from} -> ${to}`).toContain(to)
            expect(to, `${from} lists itself`).not.toBe(from)
          }
        }
      })

      it(c.terminal.length ? `is final at exactly ${c.terminal.join(', ')}` : 'has no final state', () => {
        const terminal = c.states.filter((s) => isTerminalStatus(c.key, s))
        expect(sorted(terminal)).toEqual(sorted(c.terminal))
        for (const final of c.terminal) {
          expect(allowedTransitions(c.key, final)).toEqual([])
          for (const to of c.states) {
            if (to === final) continue
            const failure = checkTransition(c.key, final, to, { allowSame: false })
            expect(failure, `${final} -> ${to}`).not.toBeNull()
            expect(failure!.message).toContain(`${final} is final`)
          }
        }
      })

      it('allows every declared edge as an action, and refuses every undeclared one', () => {
        for (const from of c.states) {
          for (const to of c.states) {
            if (from === to) continue
            const declared = (c.table[from] ?? []).includes(to)
            expect(isTransitionAllowed(c.key, from, to), `${from} -> ${to}`).toBe(declared)
            const failure = checkTransition(c.key, from, to)
            if (declared) expect(failure, `${from} -> ${to}`).toBeNull()
            else
              expect(failure, `${from} -> ${to}`).toMatchObject({
                code: 'rule_violated',
                field: LIFECYCLES[c.key].field,
              })
          }
        }
      })
    })
  }
})

describe('checkTransition · semantics', () => {
  it('passes a legal move', () => {
    expect(checkTransition('invoice', 'draft', 'unpaid')).toBeNull()
    expect(checkTransition('purchaseOrder', 'approved', 'receiving')).toBeNull()
  })

  it("refuses an illegal move as rule_violated on field 'status'", () => {
    const failure = checkTransition('purchaseOrder', 'draft', 'received')
    expect(failure).toEqual({
      code: 'rule_violated',
      field: 'status',
      message: 'A purchase order at draft cannot move to received.',
    })
  })

  it('says a terminal state is final', () => {
    expect(checkTransition('invoice', 'cancelled', 'draft')?.message).toBe(
      'An invoice at cancelled cannot move to draft. cancelled is final.',
    )
  })

  it('treats a same-state move as a no-op by default, and refuses it when asked', () => {
    expect(checkTransition('estimate', 'sent', 'sent')).toBeNull()
    expect(checkTransition('purchaseOrder', 'receiving', 'receiving')).toBeNull()
    expect(checkTransition('estimate', 'approved', 'approved', { allowSame: false })).toEqual({
      code: 'rule_violated',
      field: 'status',
      message: 'An estimate is already approved.',
    })
  })

  it('fails closed on an unknown target or an unrecognised current state', () => {
    expect(checkTransition('invoice', 'draft', 'void')).toMatchObject({
      code: 'rule_violated',
      field: 'status',
      message: 'An invoice cannot move to an unknown status (void).',
    })
    expect(checkTransition('invoice', 'legacy', 'paid')).toMatchObject({
      code: 'rule_violated',
      field: 'status',
      message: 'An invoice has an unrecognised status (legacy); no move is allowed from it.',
    })
    // Not fooled by the prototype chain.
    expect(checkTransition('invoice', 'draft', 'constructor')).not.toBeNull()
    expect(checkTransition('invoice', 'toString', 'paid')).not.toBeNull()
    expect(allowedTransitions('invoice', 'legacy')).toEqual([])
    expect(isTerminalStatus('invoice', 'legacy')).toBe(false)
  })

  it('restricts an edit to the lifecycle whitelist: approval and rejection have their own actions', () => {
    const edit = { via: 'edit' as const }
    expect(checkTransition('estimate', 'draft', 'sent', edit)).toBeNull()
    expect(checkTransition('estimate', 'sent', 'draft', edit)).toBeNull()
    expect(checkTransition('estimate', 'draft', 'expired', edit)).toBeNull()
    expect(checkTransition('estimate', 'expired', 'draft', edit)).toBeNull()
    const approve = checkTransition('estimate', 'draft', 'approved', edit)
    expect(approve).toMatchObject({ code: 'rule_violated', field: 'status' })
    expect(approve!.message).toMatch(/own action/)
    expect(approve!.message).toMatch(/approval ceiling and segregation of duties/)
    expect(checkTransition('estimate', 'sent', 'rejected', edit)).not.toBeNull()
    // The same moves are legal as actions, from a draft as well as a sent
    // estimate (SAL-D2); an expired one is never approved.
    expect(checkTransition('estimate', 'sent', 'approved', { via: 'action' })).toBeNull()
    expect(checkTransition('estimate', 'draft', 'approved', { via: 'action' })).toBeNull()
    expect(checkTransition('estimate', 'expired', 'approved', { via: 'action' })).not.toBeNull()
    expect(checkTransition('estimate', 'sent', 'rejected')).toBeNull()

    expect(checkTransition('invoice', 'draft', 'cancelled', edit)).toBeNull()
    expect(checkTransition('invoice', 'draft', 'unpaid', edit)).toMatchObject({ field: 'status' })
    // In the whitelist but not in the table: an issued invoice is never cancelled by edit.
    expect(checkTransition('invoice', 'unpaid', 'cancelled', edit)?.message).toBe(
      'An invoice at unpaid cannot move to cancelled.',
    )
    // Lifecycles with no editable targets refuse every edit move.
    expect(checkTransition('payrollRun', 'draft', 'posted', edit)).not.toBeNull()
    expect(checkTransition('requisition', 'submitted', 'approved', edit)).not.toBeNull()
  })

  it("names 'to' as the field for the job stage machine", () => {
    expect(checkTransition('jobStage', 'checkin', 'delivery')).toMatchObject({ field: 'to' })
  })
})

describe('checkStageTransition · parity with JOB_STAGE_TRANSITIONS after the move onto the framework', () => {
  const stages = jobStage.options as readonly JobStage[]
  it('accepts exactly the declared edges and keeps its sentences and field', () => {
    for (const from of stages) {
      for (const to of stages) {
        const failure = checkStageTransition(from, to)
        const legal = from !== to && JOB_STAGE_TRANSITIONS[from].includes(to)
        expect(failure === null, `${from} -> ${to}`).toBe(legal)
        if (from === to) {
          expect(failure).toEqual({ code: 'rule_violated', message: `The job is already at ${to}.`, field: 'to' })
        } else if (!legal) {
          expect(failure).toEqual({
            code: 'rule_violated',
            message: `A job at ${from} cannot move to ${to}.`,
            field: 'to',
          })
        }
      }
    }
  })
})

describe('checkTransition · the generic collection writer guard', () => {
  /** The payroll writer reads the organization's time zone to judge a month;
   *  no settings row means the default zone. */
  const noSettings = { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) }
  const payrollCtx = { tx: noSettings, principal: { orgId: 'org' } } as never

  it('declares the payroll-run lifecycle on its writer', () => {
    expect(WRITERS.payrollRuns!.lifecycle).toBe('payrollRun')
  })

  it("refuses a status move with 422 on field 'status' before the writer's own posted-run 409", async () => {
    const attempt = WRITERS.payrollRuns!.toColumns({ status: 'draft' }, {} as never, { status: 'posted' })
    await expect(attempt).rejects.toBeInstanceOf(ApiError)
    await expect(attempt).rejects.toMatchObject({ code: 'rule_violated', status: 422, field: 'status' })
  })

  it('refuses a draft run posted by edit — posting is its own action', async () => {
    await expect(
      WRITERS.payrollRuns!.toColumns({ status: 'posted' }, {} as never, { status: 'draft' }),
    ).rejects.toMatchObject({ code: 'rule_violated', field: 'status' })
  })

  it('leaves an edit with no status move to the writer: a posted run is still a 409', async () => {
    await expect(
      WRITERS.payrollRuns!.toColumns({ period: '2099-01' }, {} as never, { status: 'posted' }),
    ).rejects.toMatchObject({ code: 'conflict', status: 409 })
    await expect(
      WRITERS.payrollRuns!.toColumns({ period: '2021-01' }, payrollCtx, { status: 'draft' }),
    ).resolves.toEqual({ period: '2021-01' })
  })

  it('does not treat a create as a transition', async () => {
    await expect(WRITERS.payrollRuns!.toColumns({ period: '2021-02' }, payrollCtx, null)).resolves.toEqual({
      period: '2021-02',
      status: 'draft',
    })
  })

  it('leaves writers without a lifecycle untouched', () => {
    expect(WRITERS.customers!.lifecycle).toBeUndefined()
  })
})

describe('checkTransition · the remaining lifecycles are wired to their writers (S3-T3)', () => {
  const WIRED: Record<string, LifecycleKey> = {
    vehicles: 'vehicle',
    jobs: 'jobStatus',
    appointments: 'appointment',
    warehouseZones: 'warehouseZone',
    crmTasks: 'crmTask',
    employees: 'employment',
    timesheets: 'timesheet',
    leaveRequests: 'leaveRequest',
    trainingCourses: 'trainingCourse',
    trainingEnrolments: 'trainingEnrolment',
    suppliers: 'supplier',
    equipmentWarranties: 'warranty',
    partsNetworkMembers: 'partsNetworkMember',
    partsNetworkRequests: 'partsNetworkRequest',
    partsNetworkQuotations: 'partsNetworkQuotation',
    partsNetworkOrders: 'partsNetworkOrder',
    declinedJobs: 'declinedJob',
    /* ── BLK-013 pack R: call center ── */
    callLogs: 'callLog',
    /* ── end pack R ── */
    /* ── BLK-013 pack S: accounts payable & refunds ── */
    supplierBills: 'supplierBill',
    /* ── end pack S ── */
    /* ── BLK-013 pack T: time & attendance ── */
    timeClockEntries: 'timeClockEntry',
    /* ── end pack T ── */
    /* ── BLK-013 pack U ── */
    performanceReviews: 'performanceReview',
    /* ── end pack U ── */
    /* ── PR-14: the remaining money and stock lifecycles ── */
    workshopTools: 'workshopTool',
    /* ── end PR-14 ── */
  }
  for (const [writer, lifecycle] of Object.entries(WIRED)) {
    it(`${writer} declares the ${lifecycle} lifecycle`, () => {
      expect(WRITERS[writer]!.lifecycle).toBe(lifecycle)
    })
  }

  it('every lifecycle field is status, except the fleet contract, the media stage, the finding review and the ZATCA submission', () => {
    for (const [key, lifecycle] of Object.entries(LIFECYCLES)) {
      if (key === 'fleetContract') expect(lifecycle.field).toBe('contractStatus')
      else if (key === 'jobStage') expect(lifecycle.field).toBe('to')
      else if (key === 'inspectionMediaStage') expect(lifecycle.field).toBe('stage')
      else if (key === 'inspectionFindingReview') expect(lifecycle.field).toBe('reviewStatus')
      /* The repair-authorization workspace moves through stages, not statuses
       * — every move is a named action on routes/repair-cases.ts. */
      else if (key === 'repairCase') expect(lifecycle.field).toBe('stage')
      else if (key === 'invoiceZatca') expect(lifecycle.field).toBe('zatcaStatus')
      else expect(lifecycle.field, key).toBe('status')
    }
  })

  it('every editable target is a declared state', () => {
    for (const [key, lifecycle] of Object.entries(LIFECYCLES)) {
      for (const state of lifecycle.editable) {
        expect(Object.keys(lifecycle.table), `${key}: ${state}`).toContain(state)
      }
    }
  })

  it("guards the fleet contract inline on 'contractStatus', because the wrapper reads 'status'", async () => {
    expect(WRITERS.fleets!.lifecycle).toBeUndefined()
    await expect(
      WRITERS.fleets!.toColumns({ contractStatus: 'active' }, {} as never, { contractStatus: 'suspended' }),
    ).rejects.toMatchObject({ code: 'rule_violated', status: 422, field: 'contractStatus' })
    await expect(
      WRITERS.fleets!.toColumns({ contractStatus: 'suspended' }, {} as never, { contractStatus: 'active' }),
    ).resolves.toEqual({ contractStatus: 'suspended' })
    // A create is not a transition.
    await expect(WRITERS.fleets!.toColumns({ contractStatus: 'expired' }, {} as never, null)).resolves.toEqual({
      contractStatus: 'expired',
    })
  })

  it('refuses a job card created past check-in, before any database read', async () => {
    await expect(
      WRITERS.jobs!.toColumns({ stage: 'delivery', status: 'completed' }, {} as never, null),
    ).rejects.toMatchObject({ code: 'rule_violated', status: 422, field: 'stage' })
    await expect(
      WRITERS.jobs!.toColumns({ stage: 'checkin', status: 'completed' }, {} as never, null),
    ).rejects.toMatchObject({ field: 'stage' })
  })
})

describe('JOB_STATUS_TRANSITIONS · the board status is a projection of the stage machine', () => {
  const stages = jobStage.options as readonly JobStage[]
  it('maps every stage onto a declared status', () => {
    for (const stage of stages) {
      expect(jobStatus.options, stage).toContain(STATUS_FOR_STAGE[stage])
    }
  })

  it('projects every stage edge onto a same-status move or a declared status edge', () => {
    for (const from of stages) {
      for (const to of JOB_STAGE_TRANSITIONS[from]) {
        const a = STATUS_FOR_STAGE[from]!
        const b = STATUS_FOR_STAGE[to]!
        expect(a === b || isTransitionAllowed('jobStatus', a, b), `${from} -> ${to} (${a} -> ${b})`).toBe(true)
      }
    }
  })
})

/* ── BLK-013 pack Q: platform administration ── */
describe('organization · the platform-only lifecycle', () => {
  it('is reversible both ways as an action', () => {
    expect(checkTransition('organization', 'active', 'suspended', { via: 'action' })).toBeNull()
    expect(checkTransition('organization', 'suspended', 'active', { via: 'action' })).toBeNull()
  })

  it('refuses every move as an edit: nothing is editable, the platform action is the only way', () => {
    expect(checkTransition('organization', 'active', 'suspended', { via: 'edit' })).toMatchObject({
      code: 'rule_violated',
      field: 'status',
    })
    expect(checkTransition('organization', 'suspended', 'active', { via: 'edit' })?.message).toContain(
      'The platform suspends or activates it.',
    )
  })

  it('fails closed on a status the table does not name', () => {
    expect(checkTransition('organization', 'closed', 'active')).not.toBeNull()
    expect(checkTransition('organization', 'active', 'closed')).not.toBeNull()
  })
})
/* ── end pack Q ── */
