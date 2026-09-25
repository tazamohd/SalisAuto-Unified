/** Lifecycle transitions: one guard for every declared status machine
 *  (`MASTER_BUSINESS_RULES.md` §Workshop, §Money, §Procurement, §HR).
 *
 *  Each lifecycle's legal moves are a typed table beside its status enum in
 *  `entities/*.ts` (`JOB_STAGE_TRANSITIONS`, `ESTIMATE_STATUS_TRANSITIONS`, …)
 *  — the same place the docs registry reads them from, so the rule the server
 *  enforces and the state machine the documentation prints are one object.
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
import { JOB_STAGE_TRANSITIONS } from '../entities/jobCard'
import { ESTIMATE_STATUS_TRANSITIONS } from '../entities/estimate'
import { INVOICE_STATUS_TRANSITIONS } from '../entities/invoice'
import {
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  REQUISITION_STATUS_TRANSITIONS,
} from '../entities/procurement'
import { PAYROLL_RUN_STATUS_TRANSITIONS } from '../entities/hr'
import {
  INSURANCE_CLAIM_STATUS_TRANSITIONS,
  INSURANCE_POLICY_STATUS_TRANSITIONS,
} from '../entities/insurance'
import {
  LOAN_CONTRACT_STATUS_TRANSITIONS,
  LOAN_REPAYMENT_STATUS_TRANSITIONS,
} from '../entities/loan'
import type { RuleFailure } from './money'

export type LifecycleKey =
  | 'jobStage'
  | 'estimate'
  | 'invoice'
  | 'requisition'
  | 'purchaseOrder'
  | 'payrollRun'
  | 'insurancePolicy'
  | 'insuranceClaim'
  | 'loanContract'
  | 'loanRepayment'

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

