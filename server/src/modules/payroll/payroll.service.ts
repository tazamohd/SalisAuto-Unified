/** Payroll: drafting a run — one line per active employee, each starting from
 *  that employee's salary — and posting a draft run: freezing its totals from
 *  its lines, moving it to `posted`, and posting it to the general ledger in
 *  the same transaction.
 *
 *  A posted run cannot be reopened or edited (§5b invariant). Queries live in
 *  `payroll.repository.ts`; the grant (`hr:e` to draft, `hr:a` to post) is
 *  checked by the route, and the posted run is presented there.
 */
import { ulid } from 'ulid'
import { fieldHidden, STAFF_ACCOUNT_ROLES } from '@salis/contract'
import { payrollLineNetHalalas } from '@salis/contract/rules'
import { payrollEntryDate, postOnce } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { assertPeriodNotFuture } from '../../payroll-period'
import { granted } from '../../security/actions'
import { requireApproval, requireDifferentApprover } from '../../security/permissions'
import { assertTransition } from '../../writers/writers'
import * as repo from './payroll.repository'
import type { PayrollRunRecord } from './payroll.repository'

export type { PayrollRunRecord } from './payroll.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** A run is one per organization and month, so it pays every branch. An
 *  account limited to one branch reads only that branch's roster and lines:
 *  its draft would leave the other branches out, and its posting would freeze
 *  totals that miss them. The shipped roles with `hr:e` are organization-wide;
 *  this holds when an owner grants the edit to a branch role. */
function assertWholeOrganization(principal: Principal): void {
  /* Drafting and posting write pay: not for a role that cannot read it, even
   * when an organization grants it the edit. */
  if (fieldHidden('Employee salary', principal.role)) {
    throw forbidden({ en: 'Your role cannot see salaries, so it cannot draft or post a payroll run.', ar: 'دورك لا يطّلع على الرواتب، لذا لا يمكنه إعداد مسير الرواتب أو ترحيله.' })
  }
  if (principal.scope === 'all' || principal.scope === 'platform') return
  throw forbidden({
    en: 'A payroll run covers every branch. Only an account with access to all branches can draft or post it.',
    ar: 'يشمل مسير الرواتب كل الفروع، لذا لا يُعدّه أو يرحّله إلا حساب له صلاحية على جميع الفروع.',
  })
}

/** The module whose approve grant and ceiling posting a run is held under. */
const PAYROLL_MODULE = 'hr'

const ALREADY_POSTED = {
  en: 'This payroll run is already posted and cannot be reopened.',
  ar: 'مسير الرواتب هذا مُرحَّل بالفعل ولا يمكن إعادة فتحه.',
}
const NEGATIVE_NET = {
  en: 'A payroll run whose deductions exceed its pay cannot be posted.',
  ar: 'لا يمكن ترحيل مسير رواتب تتجاوز استقطاعاته أجوره.',
}
const PREPARED_BY_POSTER = {
  en: 'The person who prepared or edited this payroll run cannot also post it. Someone else must post it.',
  ar: 'لا يمكن لمن أعدّ مسير الرواتب هذا أو عدّله أن يرحّله أيضًا. يجب أن يرحّله شخص آخر.',
}

/** Whether `principal` ever prepared this run: as its creator or last editor,
 *  or anywhere in the audit trail, which also sees an edit that a later one
 *  overwrote. */
async function preparedBy(tx: Tx, principal: Principal, run: PayrollRunRecord): Promise<boolean> {
  return (
    run.createdBy === principal.userId ||
    run.updatedBy === principal.userId ||
    (await repo.hasPreparedRun(tx, run.id, principal.userId))
  )
}

/** The roles whose account is a second person for payroll here: an owner, HR,
 *  and any staff role this organization has given the approve grant and that
 *  may read salaries. HR counts whatever its grant or scope is now: the
 *  decision is for a workshop with no HR account. */
function secondPersonRoles(principal: Principal): string[] {
  return STAFF_ACCOUNT_ROLES.filter(
    (role) =>
      role === 'owner' ||
      role === 'hr' ||
      (granted(PAYROLL_MODULE, 'a', role, principal.permissionMatrix) && !fieldHidden('Employee salary', role)),
  )
}

/** Holds the post to a second person, and says whether this is the one
 *  exception (owner's decision, 28 December 2026, ADR-012): an owner may post
 *  a run they prepared when nobody else in the organization could. The
 *  exception ends as soon as another such account is active. */
async function requireSecondPerson(tx: Tx, principal: Principal, run: PayrollRunRecord): Promise<{ soleOwner: boolean }> {
  if (!(await preparedBy(tx, principal, run))) return { soleOwner: false }
  if (
    principal.role === 'owner' &&
    !(await repo.hasOtherActiveAccount(tx, run.orgId, principal.userId, secondPersonRoles(principal)))
  ) {
    return { soleOwner: true }
  }
  requireDifferentApprover(principal, run.createdBy)
  throw forbidden(PREPARED_BY_POSTER)
}

async function loadRun(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<PayrollRunRecord> {
  const row = await repo.findRun(tx, ref, options)
  if (!row) throw notFound('Payroll run')
  return row
}

/** Drafts the run `ref` (ULID or period): one line per **active** employee,
 *  and that line's gross pay that employee's salary.
 *
 *  Nothing else is invented. There is no allowance, no bonus and no overtime:
 *  a drafted line is the employee's salary and nothing else, so its
 *  allowances and deductions are zero and its net is its gross (the shared
 *  line rule, with both adjustments at zero). Whatever allowance or
 *  deduction the month really carries is set afterwards on the same lines,
 *  while the run is still a draft.
 *
 *  The roster is the organization's active employees, read in the caller's
 *  transaction — so row-level security keeps it inside the tenant. An
 *  employee who is on leave or terminated is not on it: a draft pays the
 *  people who are at work.
 *
 *  A run that already carries lines is refused. A run's lines are one per
 *  employee, and a second draft would give an employee a second line; a
 *  posted run is refused for the reason it is frozen for everywhere else
 *  (§5b).
 *
 *  The run's own totals stay at zero: they are frozen from the lines when
 *  the run is posted, not written by the draft.
 */
export async function draftPayrollRun(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta = {},
): Promise<PayrollRunRecord> {
  assertWholeOrganization(principal)
  const run = await loadRun(tx, ref, { forUpdate: true })
  /* A posted run's lines are frozen with its totals, so its lines cannot be
   * touched — the same refusal the payroll writer makes for a line write. */
  if (run.status === 'posted') {
    throw conflict('A posted payroll run cannot have its lines changed.')
  }
  /* One line per employee: a second draft would give an employee a second
   * line in the same run. The run's row is locked above, so two drafts at
   * once cannot both pass this check. */
  const existing = await repo.countLiveLines(tx, run.id)
  if (existing > 0) {
    throw conflict('This payroll run already has lines; a draft adds one line per active employee.')
  }

  const roster = await repo.listActiveEmployees(tx, run.orgId)
  const lines = roster.map((employee): repo.DraftLine => {
    const grossHalalas = employee.salaryHalalas
    return {
      id: ulid(),
      employeeId: employee.id,
      employeeName: employee.name,
      branchId: employee.branchId,
      grossHalalas,
      allowancesHalalas: 0,
      deductionsHalalas: 0,
      netHalalas: payrollLineNetHalalas(grossHalalas, 0, 0),
    }
  })
  await repo.insertDraftLines(tx, run, lines, { userId: principal.userId })

  await writeAudit(tx, {
    actor: principal,
    action: 'draft',
    entity: 'payroll_run',
    entityId: run.id,
    before: { lines: 0 },
    after: { lines: lines.length },
    reason: `payroll ${run.period} drafted`,
    ...meta,
  })
  return run
}

/** Posts the run `ref` (ULID or period) and returns the posted row.
 *
 *  Refused above the caller's approval ceiling, to anyone who prepared the run
 *  (except an owner with nobody else to post it), and for a month that has not
 *  started. */
export async function postPayrollRun(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta = {},
): Promise<PayrollRunRecord> {
  assertWholeOrganization(principal)
  const before = await loadRun(tx, ref, { forUpdate: true })
  /* The invariant: a run posts exactly once. A second post — or any attempt
   * to reopen — is refused rather than silently recomputing frozen totals. */
  if (before.status === 'posted') {
    throw conflict(ALREADY_POSTED.en, ALREADY_POSTED)
  }
  /* Any other state is a 422 from the lifecycle table
   * (`PAYROLL_RUN_STATUS_TRANSITIONS`) — a backstop, since draft and
   * posted are the only states the enum has. */
  assertTransition('payrollRun', before.status, 'posted', { allowSame: false })

  /* Totals are the column sums of the run's live lines, in SQL over the
   * tenant — integer halalas throughout, no client-supplied figure. */
  const totals = await repo.sumLiveLines(tx, before.id)

  const grossHalalas = Number(totals?.gross ?? 0)
  const allowancesHalalas = Number(totals?.allowances ?? 0)
  const deductionsHalalas = Number(totals?.deductions ?? 0)
  const netHalalas = Number(totals?.net ?? 0)

  /* Every line figure is min(0), but a line's net is gross + allowances −
   * deductions and can still come out negative. A run that owes its staff
   * less than nothing is not postable: the ledger entry would carry a
   * negative credit to Salaries Payable, and the run's own
   * `netPayHalalas` is min(0) on the presented row. Refused before the
   * status moves, so the run stays an editable draft. */
  if (netHalalas < 0) {
    throw ruleViolated(NEGATIVE_NET.en, undefined, NEGATIVE_NET)
  }

  /* Ceiling first, then segregation of duties, as supplier bills do; all before
   * any write. The ceiling is held against what the month costs (the debit to
   * 6100), so a large deduction cannot bring a run under it. */
  requireApproval(principal, grossHalalas + allowancesHalalas, PAYROLL_MODULE)
  const { soleOwner } = await requireSecondPerson(tx, principal, before)
  await assertPeriodNotFuture(tx, before.orgId, before.period)

  const after = await repo.markRunPosted(tx, before.id, before.version, {
    grossHalalas,
    allowancesHalalas,
    deductionsHalalas,
    netHalalas,
    userId: principal.userId,
  })
  if (!after) throw conflict('This payroll run changed since you loaded it.')

  /* The general-ledger entry, inside this transaction and after the
   * version-checked update: if it throws, the status change rolls back and
   * the run is still a draft — a posted run with no entry cannot exist.
   *
   *   Dr 6100 Salaries & Wages          gross + allowances  (the cost)
   *   Cr 2200 Salaries Payable          net                 (owed to staff)
   *   Cr 2210 Payroll Deductions Payable deductions         (owed onward)
   *
   * Balances by the line invariant: gross + allowances = net + deductions.
   * The numbers are the ones just frozen onto the run, never re-read.
   *
   * Deductions get their own liability rather than reducing the expense:
   * a withholding such as GOSI is still part of what the employee costs,
   * and it is owed to someone other than the employee, so it must not sit
   * in the balance that a payout to staff will clear.
   *
   * No payout entry exists yet (Dr 2200 / Cr 1000): the run's status
   * machine stops at `posted` and there is no "paid" transition to hang it
   * on. Until there is, 2200 carries every posted run's net pay.
   *
   * The seeded `2026-07` run was posted before this rule and has no entry.
   * It is deliberately not backfilled — a migration inventing historical
   * ledger entries would move balances nobody booked.
   *
   * `postOnce` also refuses a second entry for the same run (belt to the
   * 409 above) and posts nothing for a run with no lines. */
  await postOnce(tx, principal, {
    journal: 'MISC',
    entryDate: payrollEntryDate(after.period),
    ref: `PAYROLL-${after.period}`,
    narration: `Payroll ${after.period} posted`,
    source: 'payroll_run',
    sourceId: after.id,
    /* One entry per run, not per employee: no single partner (F1-04). */
    lines: [
      { role: 'salariesExpense', debitHalalas: grossHalalas + allowancesHalalas, name: `Payroll ${after.period}` },
      { role: 'salariesPayable', creditHalalas: netHalalas, name: `Payroll ${after.period}` },
      { role: 'payrollDeductions', creditHalalas: deductionsHalalas, name: `Payroll ${after.period}` },
    ],
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'post',
    entity: 'payroll_run',
    entityId: after.id,
    before: { status: before.status, netHalalas: before.netHalalas },
    after: { status: after.status, netHalalas: after.netHalalas, ...(soleOwner ? { soleOwner } : {}) },
    reason: soleOwner
      ? `payroll ${after.period} posted by the owner who prepared it: no other account can post payroll`
      : `payroll ${after.period} posted`,
    ...meta,
  })
  return after
}
