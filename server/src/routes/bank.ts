/** The one bank-reconciliation write: matching a statement line to a book entry.
 *
 *  The `bankStatements` collection is read-only through the generic router
 *  (registry.ts). Reconciling a line is the only mutation, and it lives here
 *  because it is more than a column write: it must be idempotent, so that a
 *  reconciliation replayed after a dropped response does not toggle a line back
 *  off or double-audit it. Gated on `accounting:e` — the edit grant on the
 *  module BankReconciliation declares — which the accountant holds.
 *
 *  **Matching posts nothing to the general ledger, on purpose.** A match is a
 *  reconciliation fact — "this bank line is that book entry" — not a new
 *  economic event. The chart has one cash account, 1000 "Cash & Bank", and the
 *  receipt's payment already debited it when it was taken (`routes/invoices.ts`
 *  posts Dr 1000 / Cr 1100 whatever the method). Posting on the match would
 *  count the same money into cash twice. The treatment a reconciliation *can*
 *  post — reclassifying cash-on-hand into bank — needs those to be two
 *  accounts, and here they are one. A line matched with no `receiptId` (a bank
 *  fee, a direct debit) has no book entry to move at all. The rule, and what
 *  changes if the chart ever splits 1000, is in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`; the no-op is
 *  pinned by `tests/gl-coverage.test.ts`.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { bankStatementMatch } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { bankStatements, receipts } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

function statementDef() {
  const def = collectionByKey('bankStatements')
  if (!def) throw new Error('collection "bankStatements" is not registered')
  return def
}

export function registerBankRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/bank-statements/:id/match', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'e')

    const parsed = bankStatementMatch.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid match.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Lock the line for the transaction so two concurrent matches cannot both
       * pass the "not yet matched" check. */
      const line = await loadStatement(tx, id, { forUpdate: true })

      /* Idempotent: a line already reconciled returns as-is rather than being
       * re-stamped or 409-ing. A replay is a no-op, so a retried request after a
       * dropped response settles to the same state. */
      if (line.matched) {
        return {
          status: 200,
          body: presentRow(statementDef(), principal, line as Record<string, unknown>),
        }
      }

      /* The book entry must be one this tenant has. There is no foreign key
       * on `matched_receipt_id`, so without this a line could be reconciled to
       * a receipt that does not exist — or that RLS hides because it belongs
       * to another organization — and read as settled against nothing. */
      if (parsed.data.receiptId) {
        const [receipt] = await tx
          .select({ id: receipts.id })
          .from(receipts)
          .where(and(eq(receipts.id, parsed.data.receiptId), isNull(receipts.deletedAt)))
          .limit(1)
        if (!receipt) throw notFound('Receipt')
      }

      /* A reconciliation flag only — no journal entry (see the header and
       * docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md). */
      const [updated] = await tx
        .update(bankStatements)
        .set({
          matched: true,
          matchedReceiptId: parsed.data.receiptId ?? null,
          matchedAt: sql`now()`,
          updatedBy: principal.userId,
        })
        .where(and(eq(bankStatements.id, line.id), eq(bankStatements.version, line.version)))
        .returning()
      if (!updated) throw notFound('Bank statement line')

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'bank_statement',
        entityId: line.id,
        before: { matched: line.matched, matchedReceiptId: line.matchedReceiptId },
        after: { matched: true, matchedReceiptId: updated.matchedReceiptId },
        reason: 'reconciled to book entry',
        ...metaOf(request),
      })

      return {
        status: 200,
        body: presentRow(statementDef(), principal, updated as Record<string, unknown>),
      }
    })

    reply.code(result.status)
    return result.body
  })
}

type StatementRow = typeof bankStatements.$inferSelect

async function loadStatement(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<StatementRow> {
  const base = tx
    .select()
    .from(bankStatements)
    .where(and(eq(bankStatements.id, id), isNull(bankStatements.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Bank statement line')
  return row
}
