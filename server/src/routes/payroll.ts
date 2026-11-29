/** Payroll posting: freeze a draft run's totals from its lines.
 *
 *  The `payrollRuns` and `payrollLines` collections are writable through the
 *  generic router while a run is a draft (registry.ts / writers.ts). The one
 *  transition that is not a plain edit lives here:
 *
 *   - post — POST /payroll/runs/:id/post   draft → posted
 *   - generate-lines — POST /payroll/runs/:id/generate-lines
 *     one line per active employee with their base salary as gross, skipping
 *     employees already on the run (idempotent, so a second call adds nothing)
 *
 *  Generate-lines exists because the live audit found runs posted at 0.00 SAR
 *  while a salaried employee was on file: every line had to be typed by hand,
 *  so most runs had none. The base salary is a *starting figure* the HR user
 *  edits per line (allowances, deductions); it is read from `employees` inside
 *  the transaction, never sent by the client.
 *
 *  Posting sums the run's lines (gross, allowances, deductions, net — every
 *  figure integer halalas, the sums computed in SQL over the tenant), writes
 *  them onto the run, stamps `posted_at`/`posted_by`, and moves the status to
 *  `posted`. **A posted run cannot be reopened or edited** (§5b invariant):
 *  posting again is refused here, and the writers refuse edits to a posted run
 *  or its lines. The transition is audited.
 *
 *  Gated on `hr:e` — the edit grant owner and the HR manager hold; posting is
 *  the act of committing the month's payroll, an edit of the run, not an
 *  approval against a ceiling.
 *
 *  **The ledger.** Posting a run also posts it to the general ledger, in the
 *  same transaction: Dr 6100 Salaries & Wages (gross + allowances) / Cr 2200
 *  Salaries Payable (net) and Cr 2210 Payroll Deductions Payable (deductions),
 *  dated the last day of the period (accrual). The figures are the ones frozen
 *  onto the run a few lines earlier, so the run and its entry cannot disagree.
 *  If the posting fails the run stays a draft. The event → account mapping is
 *  normative in `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { payrollLineNetHalalas } from '@salis/contract/rules'
import { payrollEntryDate, postOnce } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import { employees, payrollLines, payrollRuns } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'

const PAYROLL_MODULE = 'hr'

function runDef() {
  const found = collectionByKey('payrollRuns')
  if (!found) throw new Error('collection "payrollRuns" is not registered')
  return found
}

function lineDef() {
  const found = collectionByKey('payrollLines')
  if (!found) throw new Error('collection "payrollLines" is not registered')
  return found
}

export function registerPayrollRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* One line per active employee, base salary as gross — the bulk counterpart
   * of the generic `POST /payroll/lines` and gated the same way (`hr:c`, the
   * create grant the line writer answers to; posting stays `hr:e`). Idempotent:
   * an employee already on the run is skipped, so a second call creates
   * nothing. Salaries are read inside the transaction; the request body is
   * empty and nothing client-supplied reaches a figure. */
  app.post('/payroll/runs/:id/generate-lines', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, PAYROLL_MODULE, 'c')
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const run = await loadRun(tx, id, { forUpdate: true })
      /* The §5b invariant, same answer the line writer gives: a posted run
       * cannot gain lines. */
      if (run.status === 'posted') {
        throw conflict('A posted payroll run cannot have its lines changed.')
      }

      /* The roster to line up: active employees not already on the run. The
       * NOT EXISTS makes the skip transactional — two concurrent calls cannot
       * both line up the same employee, since the run row is locked above. */
      const roster = await tx
        .select({ id: employees.id, name: employees.name, salaryHalalas: employees.salaryHalalas })
        .from(employees)
        .where(
          and(
            isNull(employees.deletedAt),
            eq(employees.status, 'active'),
            sql`not exists (
              select 1 from ${payrollLines}
              where ${payrollLines.payrollRunId} = ${run.id}
                and ${payrollLines.employeeId} = ${employees.id}
                and ${payrollLines.deletedAt} is null
            )`,
          ),
        )
        .orderBy(employees.name)

      const [{ existing }] = (await tx.execute(sql`
        select count(*)::int as existing from ${payrollLines}
        where ${payrollLines.payrollRunId} = ${run.id} and ${payrollLines.deletedAt} is null
      `)) as unknown as [{ existing: number | string }]

      const created: Record<string, unknown>[] = []
      for (const employee of roster) {
        const gross = Number(employee.salaryHalalas ?? 0)
        const [row] = await tx
          .insert(payrollLines)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            payrollRunId: run.id,
            employeeId: employee.id,
            employeeName: employee.name,
            grossHalalas: gross,
            allowancesHalalas: 0,
            deductionsHalalas: 0,
            /* The same arithmetic the line writer uses, so a generated line
             * and a typed one can never disagree about what net means. */
            netHalalas: payrollLineNetHalalas(gross, 0, 0),
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()
        if (!row) throw notFound('Payroll line')
        created.push(row as Record<string, unknown>)
      }

      if (created.length > 0) {
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'payroll_run',
          entityId: run.id,
          after: { payrollRunId: run.id, generated: created.length, skipped: Number(existing) },
          reason: `payroll ${run.period}: generated ${created.length} lines from active employees`,
          ...metaOf(request),
        })
      }

      const def = lineDef()
      return {
        created: created.length,
        /* Employees already on the run before this call — what the idempotent
         * re-run reports instead of silently doing nothing. */
        skippedExisting: Number(existing),
        lines: created.map((row) => presentRow(def, principal, row)),
      }
    })
    reply.code(result.created > 0 ? 201 : 200)
    return result
  })

  app.post('/payroll/runs/:id/post', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, PAYROLL_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRun(tx, id, { forUpdate: true })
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
      const [totals] = await tx
        .select({
          gross: sql<string>`coalesce(sum(${payrollLines.grossHalalas}), 0)`,
          allowances: sql<string>`coalesce(sum(${payrollLines.allowancesHalalas}), 0)`,
          deductions: sql<string>`coalesce(sum(${payrollLines.deductionsHalalas}), 0)`,
          net: sql<string>`coalesce(sum(${payrollLines.netHalalas}), 0)`,
        })
        .from(payrollLines)
        .where(and(eq(payrollLines.payrollRunId, before.id), isNull(payrollLines.deletedAt)))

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

      const [after] = await tx
        .update(payrollRuns)
        .set({
          status: 'posted',
          grossHalalas,
          allowancesHalalas,
          deductionsHalalas,
          netHalalas,
          postedAt: sql`now()`,
          postedBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(and(eq(payrollRuns.id, before.id), eq(payrollRuns.version, before.version)))
        .returning()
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
        ...metaOf(request),
      })
      return presentRow(runDef(), principal, after as Record<string, unknown>)
    })
  })
}

type RunRow = typeof payrollRuns.$inferSelect

async function loadRun(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<RunRow> {
  const base = tx
    .select()
    .from(payrollRuns)
    .where(
      and(
        isNull(payrollRuns.deletedAt),
        sql`(${payrollRuns.id} = ${ref} or ${payrollRuns.period} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Payroll run')
  return row
}
