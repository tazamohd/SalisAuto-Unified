/** Payroll: posting a draft run — freezing its totals from its lines, moving
 *  it to `posted`, and posting it to the general ledger in the same
 *  transaction.
 *
 *  A posted run cannot be reopened or edited (§5b invariant). Queries live in
 *  `payroll.repository.ts`; the grant (`hr:e`) is checked by the route, and
 *  the posted run is presented there.
 */
import { payrollEntryDate, postOnce } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import * as repo from './payroll.repository'
import type { PayrollRunRecord } from './payroll.repository'

export type { PayrollRunRecord } from './payroll.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

async function loadRun(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<PayrollRunRecord> {
  const row = await repo.findRun(tx, ref, options)
  if (!row) throw notFound('Payroll run')
  return row
}

/** Posts the run `ref` (ULID or period) and returns the posted row. */
export async function postPayrollRun(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta = {},
): Promise<PayrollRunRecord> {
  const before = await loadRun(tx, ref, { forUpdate: true })
  /* The invariant: a run posts exactly once. A second post — or any attempt
   * to reopen — is refused rather than silently recomputing frozen totals. */
  if (before.status === 'posted') {
    throw conflict('This payroll run is already posted and cannot be reopened.')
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
    throw ruleViolated('A payroll run whose deductions exceed its pay cannot be posted.')
  }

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
    after: { status: after.status, netHalalas: after.netHalalas },
    reason: `payroll ${after.period} posted`,
    ...meta,
  })
  return after
}
