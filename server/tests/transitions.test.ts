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
 *  422) is `money-transitions.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_STATUS_TRANSITIONS,
  INSURANCE_CLAIM_STATUS_TRANSITIONS,
  INSURANCE_POLICY_STATUS_TRANSITIONS,
  INVOICE_STATUS_TRANSITIONS,
  JOB_STAGE_TRANSITIONS,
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
import { WRITERS } from '../src/writers'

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
    terminal: ['paid', 'cancelled'],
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
]

const sorted = (xs: Iterable<string>) => [...xs].sort()

describe('checkTransition · every declared lifecycle table is well-formed', () => {
  it('covers exactly the ten declared lifecycles', () => {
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

      it(`is final at exactly ${c.terminal.join(', ')}`, () => {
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
    // The same moves are legal as actions.
    expect(checkTransition('estimate', 'draft', 'approved', { via: 'action' })).toBeNull()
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
      WRITERS.payrollRuns!.toColumns({ period: '2099-01' }, {} as never, { status: 'draft' }),
    ).resolves.toEqual({ period: '2099-01' })
  })

  it('does not treat a create as a transition', async () => {
    await expect(WRITERS.payrollRuns!.toColumns({ period: '2099-02' }, {} as never, null)).resolves.toEqual({
      period: '2099-02',
      status: 'draft',
    })
  })

  it('leaves writers without a lifecycle untouched', () => {
    expect(WRITERS.suppliers!.lifecycle).toBeUndefined()
  })
})
