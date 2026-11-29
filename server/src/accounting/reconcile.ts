/** The matching engine (finance F1-07): Odoo's `account.partial.reconcile`
 *  and `account.full.reconcile`.
 *
 *  Matching pairs a debit and a credit on the same reconcilable account and
 *  partner — an invoice's receivable line and a payment's, a credit note's
 *  refund line and the refund paid — and records how much of each it took
 *  (`journal_line_partial_reconciles`). A connected group of lines whose
 *  residuals all reach zero gets a matching number (`A00001`, gapless per
 *  organization), stamped on its lines' state rows and its partials.
 *
 *  The frozen ledger (`journal_entries`, `journal_lines`, `drizzle/0106`) is
 *  never written. Only the mutable twins move: a line's
 *  `journal_line_reconcile_state.amount_residual_halalas` and matching
 *  number, and the move's `journal_entry_payment_state`, which
 *  `syncPaymentStateFromLines` recomputes from its lines.
 *
 *  Unmatching soft-deletes the partial (the history stays readable) and puts
 *  its amount back on both lines.
 */
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { compareOpenLines, paymentStateFromResiduals, planMatching } from '@salis/contract/rules'
import {
  accountPayments,
  chartOfAccounts,
  journalEntries,
  journalEntryPaymentState,
  journalLinePartialReconciles,
  journalLineReconcileState,
  journalLines,
  partners,
} from '../db/schema'
import { nextMatchingNumber } from '../db/document-sequences'
import type { Principal, Tx } from '../db/tenant'
import { ApiError } from '../http/errors'
import { ulid } from 'ulid'

function refuse(en: string, ar: string): ApiError {
  return new ApiError('rule_violated', en, { messages: { en, ar } })
}

interface LineFacts {
  id: string
  entryId: string
  accountId: string
  reconcile: boolean
  posted: boolean
  branchId: string | null
  partner: string | null
  residual: number
  dateMaturity: string | null
  sort: number
}

/** Lines as matching reads them, their state rows locked. A line with no
 *  state row (not on a reconcilable account) is absent. */
async function loadLines(tx: Tx, orgId: string, lineIds: readonly string[]): Promise<LineFacts[]> {
  if (lineIds.length === 0) return []
  const rows = await tx
    .select({
      id: journalLines.id,
      entryId: journalLines.journalEntryId,
      accountId: journalLines.accountId,
      reconcile: chartOfAccounts.reconcile,
      status: journalEntries.status,
      deletedAt: journalEntries.deletedAt,
      branchId: journalLines.branchId,
      partnerId: journalLines.partnerId,
      residual: journalLineReconcileState.amountResidualHalalas,
      dateMaturity: journalLines.dateMaturity,
      sort: journalLines.sort,
    })
    .from(journalLineReconcileState)
    .innerJoin(
      journalLines,
      and(eq(journalLines.orgId, journalLineReconcileState.orgId), eq(journalLines.id, journalLineReconcileState.journalLineId)),
    )
    .innerJoin(
      journalEntries,
      and(eq(journalEntries.orgId, journalLines.orgId), eq(journalEntries.id, journalLines.journalEntryId)),
    )
    .innerJoin(
      chartOfAccounts,
      and(eq(chartOfAccounts.orgId, journalLines.orgId), eq(chartOfAccounts.id, journalLines.accountId)),
    )
    .where(and(eq(journalLineReconcileState.orgId, orgId), inArray(journalLineReconcileState.journalLineId, [...lineIds])))
    .orderBy(journalLineReconcileState.journalLineId)
    .for('update', { of: journalLineReconcileState })
  const canonical = await canonicalPartners(
    tx,
    orgId,
    rows.flatMap((r) => (r.partnerId ? [r.partnerId] : [])),
  )
  return rows.map((r) => ({
    id: r.id,
    entryId: r.entryId,
    accountId: r.accountId,
    reconcile: r.reconcile,
    posted: r.status === 'posted' && r.deletedAt === null,
    branchId: r.branchId,
    partner: r.partnerId ? (canonical.get(r.partnerId) ?? r.partnerId) : null,
    residual: Number(r.residual),
    dateMaturity: r.dateMaturity === null ? null : String(r.dateMaturity),
    sort: r.sort,
  }))
}

/** A line posted before F1-05 holds the customer's or supplier's id; one
 *  posted since holds the partner's. Both resolve to the partner's id. */
async function canonicalPartners(tx: Tx, orgId: string, ids: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  const out = new Map<string, string>()
  if (unique.length === 0) return out
  const rows = await tx
    .select({ id: partners.id, customerId: partners.customerId, supplierId: partners.supplierId })
    .from(partners)
    .where(
      and(
        eq(partners.orgId, orgId),
        or(inArray(partners.id, unique), inArray(partners.customerId, unique), inArray(partners.supplierId, unique)),
      ),
    )
  for (const row of rows) {
    out.set(row.id, row.id)
    if (row.customerId) out.set(row.customerId, row.id)
    if (row.supplierId) out.set(row.supplierId, row.id)
  }
  return out
}

export interface ReconcileResult {
  partials: { id: string; debitLineId: string; creditLineId: string; amountHalalas: number }[]
  /** The matching numbers stamped by this call (groups that reached zero). */
  matchingNumbers: string[]
}

/** Matches the given lines against each other: every line posted, on the
 *  same reconcilable account and the same partner. Credits are taken oldest
 *  first (by due date, then position) against the debits, oldest first. A
 *  line with nothing left open is skipped. */
export async function reconcileLines(
  tx: Tx,
  principal: Principal,
  lineIds: readonly string[],
): Promise<ReconcileResult> {
  const unique = [...new Set(lineIds)]
  const lines = await loadLines(tx, principal.orgId, unique)
  if (lines.length !== unique.length) {
    throw refuse(
      'Only lines on a reconcilable account can be matched.',
      'لا يمكن مطابقة إلا القيود المسجلة على حساب قابل للتسوية.',
    )
  }
  if (lines.some((l) => !l.posted || !l.reconcile)) {
    throw refuse('Only posted lines on a reconcilable account can be matched.', 'لا يمكن مطابقة إلا القيود المرحّلة على حساب قابل للتسوية.')
  }
  if (new Set(lines.map((l) => l.accountId)).size > 1) {
    throw refuse('Lines on different accounts cannot be matched.', 'لا يمكن مطابقة قيود على حسابات مختلفة.')
  }
  if (new Set(lines.map((l) => l.partner ?? '')).size > 1) {
    throw refuse('Lines of different partners cannot be matched.', 'لا يمكن مطابقة قيود لشركاء مختلفين.')
  }
  return matchLoaded(tx, principal, lines)
}

async function matchLoaded(tx: Tx, principal: Principal, lines: LineFacts[], capHalalas?: number): Promise<ReconcileResult> {
  const debits = lines.filter((l) => l.residual > 0).sort(compareOpenLines)
  const credits = lines.filter((l) => l.residual < 0).sort(compareOpenLines)
  const partials: ReconcileResult['partials'] = []
  /* An optional ceiling on what this call matches in all (billing core's
   * allocation of part of a payment to one invoice). */
  let capLeft = capHalalas ?? Number.POSITIVE_INFINITY
  for (const credit of credits) {
    if (capLeft <= 0) break
    const plan = planMatching(
      debits.map((d) => ({ id: d.id, residualHalalas: d.residual, dateMaturity: d.dateMaturity, sort: d.sort })),
      Math.min(-credit.residual, capLeft),
    )
    for (const step of plan.partials) {
      capLeft -= step.amountHalalas
      const debit = debits.find((d) => d.id === step.lineId) as LineFacts
      debit.residual -= step.amountHalalas
      credit.residual += step.amountHalalas
      partials.push({ id: ulid(), debitLineId: debit.id, creditLineId: credit.id, amountHalalas: step.amountHalalas })
    }
  }
  if (partials.length === 0) return { partials, matchingNumbers: [] }

  const byId = new Map(lines.map((l) => [l.id, l]))
  await tx.insert(journalLinePartialReconciles).values(
    partials.map((p) => {
      const debit = byId.get(p.debitLineId) as LineFacts
      const credit = byId.get(p.creditLineId) as LineFacts
      return {
        id: p.id,
        orgId: principal.orgId,
        branchId: debit.branchId !== null && debit.branchId === credit.branchId ? debit.branchId : null,
        debitLineId: p.debitLineId,
        creditLineId: p.creditLineId,
        amountHalalas: p.amountHalalas,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      }
    }),
  )
  const touched = new Set(partials.flatMap((p) => [p.debitLineId, p.creditLineId]))
  for (const id of touched) {
    await tx
      .update(journalLineReconcileState)
      .set({ amountResidualHalalas: (byId.get(id) as LineFacts).residual, updatedAt: sql`now()` })
      .where(and(eq(journalLineReconcileState.orgId, principal.orgId), eq(journalLineReconcileState.journalLineId, id)))
  }
  const matchingNumbers = await restampGroups(tx, principal, [...touched])
  return { partials, matchingNumbers }
}

/** Matches one line against the open lines of the given entries on its own
 *  account and partner, oldest first. Lines of another partner or account are
 *  left alone. Returns what was matched (nothing when the line is closed). */
export async function matchLineAgainstEntries(
  tx: Tx,
  principal: Principal,
  lineId: string,
  entryIds: readonly string[],
  options: { capHalalas?: number } = {},
): Promise<ReconcileResult> {
  const entries = [...new Set(entryIds)]
  if (entries.length === 0) return { partials: [], matchingNumbers: [] }
  const [own] = await loadLines(tx, principal.orgId, [lineId])
  if (!own || !own.posted || !own.reconcile || own.residual === 0) return { partials: [], matchingNumbers: [] }
  const candidateRows = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .innerJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(
      and(
        eq(journalLines.orgId, principal.orgId),
        inArray(journalLines.journalEntryId, entries),
        eq(journalLines.accountId, own.accountId),
        own.residual > 0
          ? sql`${journalLineReconcileState.amountResidualHalalas} < 0`
          : sql`${journalLineReconcileState.amountResidualHalalas} > 0`,
      ),
    )
  const candidates = (await loadLines(tx, principal.orgId, candidateRows.map((r) => r.id).filter((id) => id !== lineId))).filter(
    (l) => l.posted && l.reconcile && (l.partner ?? '') === (own.partner ?? ''),
  )
  if (candidates.length === 0) return { partials: [], matchingNumbers: [] }
  return matchLoaded(tx, principal, [own, ...candidates], options.capHalalas)
}

/** The ids of every line connected to `seed` through live partials. */
async function groupOf(tx: Tx, orgId: string, seed: readonly string[]): Promise<{ lines: string[]; partials: string[] }> {
  const lines = new Set(seed)
  const partialIds = new Set<string>()
  let frontier = [...seed]
  while (frontier.length) {
    const rows = await tx
      .select({
        id: journalLinePartialReconciles.id,
        debit: journalLinePartialReconciles.debitLineId,
        credit: journalLinePartialReconciles.creditLineId,
      })
      .from(journalLinePartialReconciles)
      .where(
        and(
          eq(journalLinePartialReconciles.orgId, orgId),
          isNull(journalLinePartialReconciles.deletedAt),
          or(
            inArray(journalLinePartialReconciles.debitLineId, frontier),
            inArray(journalLinePartialReconciles.creditLineId, frontier),
          ),
        ),
      )
    const next: string[] = []
    for (const row of rows) {
      partialIds.add(row.id)
      for (const id of [row.debit, row.credit]) {
        if (!lines.has(id)) {
          lines.add(id)
          next.push(id)
        }
      }
    }
    frontier = next
  }
  return { lines: [...lines], partials: [...partialIds] }
}

/** Gives every group around `seed` a matching number when all its lines are
 *  closed, and takes it away when one is open again. Returns new numbers. */
async function restampGroups(tx: Tx, principal: Principal, seed: readonly string[]): Promise<string[]> {
  const done = new Set<string>()
  const stamped: string[] = []
  for (const start of seed) {
    if (done.has(start)) continue
    const group = await groupOf(tx, principal.orgId, [start])
    group.lines.forEach((id) => done.add(id))
    const states = await tx
      .select({ residual: journalLineReconcileState.amountResidualHalalas, number: journalLineReconcileState.matchingNumber })
      .from(journalLineReconcileState)
      .where(and(eq(journalLineReconcileState.orgId, principal.orgId), inArray(journalLineReconcileState.journalLineId, group.lines)))
    const closed = group.partials.length > 0 && states.every((s) => Number(s.residual) === 0)
    const numbers = new Set(states.map((s) => s.number))
    if (closed) {
      const only = numbers.size === 1 ? [...numbers][0] : null
      if (only) continue
      const number = await nextMatchingNumber(tx)
      stamped.push(number)
      await setNumber(tx, principal.orgId, group, number)
    } else if ([...numbers].some((n) => n !== null)) {
      await setNumber(tx, principal.orgId, group, null)
    }
  }
  return stamped
}

async function setNumber(tx: Tx, orgId: string, group: { lines: string[]; partials: string[] }, number: string | null) {
  await tx
    .update(journalLineReconcileState)
    .set({ matchingNumber: number, updatedAt: sql`now()` })
    .where(and(eq(journalLineReconcileState.orgId, orgId), inArray(journalLineReconcileState.journalLineId, group.lines)))
  if (group.partials.length) {
    await tx
      .update(journalLinePartialReconciles)
      .set({ fullReconcileNumber: number, updatedAt: sql`now()` })
      .where(and(eq(journalLinePartialReconciles.orgId, orgId), inArray(journalLinePartialReconciles.id, group.partials)))
  }
}

/** Undoes one partial: soft-deletes it and puts its amount back on both
 *  lines; their groups lose their matching number. Returns the two lines'
 *  entries, so the caller can resync their payment state. */
export async function unreconcilePartial(tx: Tx, principal: Principal, partialId: string): Promise<string[]> {
  const [partial] = await tx
    .select()
    .from(journalLinePartialReconciles)
    .where(
      and(
        eq(journalLinePartialReconciles.orgId, principal.orgId),
        eq(journalLinePartialReconciles.id, partialId),
        isNull(journalLinePartialReconciles.deletedAt),
      ),
    )
    .for('update')
    .limit(1)
  if (!partial) return []
  const lines = await loadLines(tx, principal.orgId, [partial.debitLineId, partial.creditLineId])
  await tx
    .update(journalLinePartialReconciles)
    .set({ deletedAt: sql`now()`, fullReconcileNumber: null, updatedBy: principal.userId })
    .where(eq(journalLinePartialReconciles.id, partial.id))
  for (const line of lines) {
    const back = line.id === partial.debitLineId ? partial.amountHalalas : -partial.amountHalalas
    await tx
      .update(journalLineReconcileState)
      .set({ amountResidualHalalas: line.residual + back, updatedAt: sql`now()` })
      .where(and(eq(journalLineReconcileState.orgId, principal.orgId), eq(journalLineReconcileState.journalLineId, line.id)))
  }
  /* The partial is gone, so each line's group is recomputed on its own: both
   * lines are open again, so neither group keeps a number. */
  await restampGroups(tx, principal, [partial.debitLineId, partial.creditLineId])
  return [...new Set(lines.map((l) => l.entryId))]
}

/** The live partials touching any line of the given entries. */
export async function partialsOfEntries(tx: Tx, orgId: string, entryIds: readonly string[]) {
  if (entryIds.length === 0) return []
  return tx
    .select({
      id: journalLinePartialReconciles.id,
      debitLineId: journalLinePartialReconciles.debitLineId,
      creditLineId: journalLinePartialReconciles.creditLineId,
      amountHalalas: journalLinePartialReconciles.amountHalalas,
      fullReconcileNumber: journalLinePartialReconciles.fullReconcileNumber,
    })
    .from(journalLinePartialReconciles)
    .where(
      and(
        eq(journalLinePartialReconciles.orgId, orgId),
        isNull(journalLinePartialReconciles.deletedAt),
        or(
          inArray(
            journalLinePartialReconciles.debitLineId,
            tx.select({ id: journalLines.id }).from(journalLines).where(inArray(journalLines.journalEntryId, [...entryIds])),
          ),
          inArray(
            journalLinePartialReconciles.creditLineId,
            tx.select({ id: journalLines.id }).from(journalLines).where(inArray(journalLines.journalEntryId, [...entryIds])),
          ),
        ),
      ),
    )
}

/** Recomputes a move's payment state from its reconcilable lines: the total
 *  is what they moved, the residual what is still open on them, and a move
 *  whose lines are closed by payments still waiting on an outstanding account
 *  is `in_payment` rather than `paid` (Odoo).
 *
 *  `totalHalalas` overrides the total when the move is owed more than its own
 *  lines carry (a vendor bill whose net its goods receipts accrued): the
 *  difference counts as open. `capResidualHalalas` bounds the residual by
 *  what the document's own columns say is still owed — so a payment recorded
 *  before matching existed (never matched) still counts. A move with no
 *  payment-state twin (a plain entry) is left alone. */
export async function syncPaymentStateFromLines(
  tx: Tx,
  orgId: string,
  entryId: string,
  opts: { totalHalalas?: number; capResidualHalalas?: number } = {},
): Promise<void> {
  const [twin] = await tx
    .select({ id: journalEntryPaymentState.journalEntryId })
    .from(journalEntryPaymentState)
    .where(and(eq(journalEntryPaymentState.orgId, orgId), eq(journalEntryPaymentState.journalEntryId, entryId)))
    .limit(1)
  if (!twin) return
  const lines = await tx
    .select({
      id: journalLines.id,
      debit: journalLines.debitHalalas,
      credit: journalLines.creditHalalas,
      residual: journalLineReconcileState.amountResidualHalalas,
    })
    .from(journalLines)
    .innerJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(and(eq(journalLines.orgId, orgId), eq(journalLines.journalEntryId, entryId)))
  const lineTotal = lines.reduce((sum, l) => sum + Math.abs(Number(l.debit) - Number(l.credit)), 0)
  const lineResidual = lines.reduce((sum, l) => sum + Math.abs(Number(l.residual)), 0)
  const total = opts.totalHalalas ?? lineTotal
  let residual = lineResidual + Math.max(0, total - lineTotal)
  if (opts.capResidualHalalas !== undefined) residual = Math.min(residual, Math.max(0, opts.capResidualHalalas))

  /* What of the move was closed by payments whose money is still on an
   * outstanding account (`in_process`). */
  let matchedOutstanding = 0
  const ids = lines.map((l) => l.id)
  if (ids.length) {
    const partials = await tx
      .select({
        debit: journalLinePartialReconciles.debitLineId,
        credit: journalLinePartialReconciles.creditLineId,
        amount: journalLinePartialReconciles.amountHalalas,
      })
      .from(journalLinePartialReconciles)
      .where(
        and(
          eq(journalLinePartialReconciles.orgId, orgId),
          isNull(journalLinePartialReconciles.deletedAt),
          or(inArray(journalLinePartialReconciles.debitLineId, ids), inArray(journalLinePartialReconciles.creditLineId, ids)),
        ),
      )
    const counterparts = [...new Set(partials.map((p) => (ids.includes(p.debit) ? p.credit : p.debit)))]
    if (counterparts.length) {
      const waiting = await tx
        .select({ lineId: journalLines.id })
        .from(journalLines)
        .innerJoin(
          accountPayments,
          and(eq(accountPayments.orgId, journalLines.orgId), eq(accountPayments.moveId, journalLines.journalEntryId)),
        )
        .where(
          and(
            eq(journalLines.orgId, orgId),
            inArray(journalLines.id, counterparts),
            eq(accountPayments.state, 'in_process'),
            isNull(accountPayments.deletedAt),
          ),
        )
      const waitingIds = new Set(waiting.map((w) => w.lineId))
      matchedOutstanding = partials
        .filter((p) => waitingIds.has(ids.includes(p.debit) ? p.credit : p.debit))
        .reduce((sum, p) => sum + Number(p.amount), 0)
    }
  }
  await tx
    .update(journalEntryPaymentState)
    .set({
      paymentState: paymentStateFromResiduals({
        totalHalalas: total,
        receivableResidualHalalas: residual,
        matchedAgainstOutstandingHalalas: matchedOutstanding,
      }),
      amountResidualHalalas: residual,
      updatedAt: sql`now()`,
    })
    .where(and(eq(journalEntryPaymentState.orgId, orgId), eq(journalEntryPaymentState.journalEntryId, entryId)))
}

/** The id of a move's first open line on a reconcilable account on the given
 *  side (`debit` for a receivable a payment pays, `credit` for a payable). */
export async function reconcilableLineOf(
  tx: Tx,
  orgId: string,
  entryId: string,
  accountId?: string,
): Promise<string | null> {
  const [row] = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .innerJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(
      and(
        eq(journalLines.orgId, orgId),
        eq(journalLines.journalEntryId, entryId),
        accountId ? eq(journalLines.accountId, accountId) : undefined,
      ),
    )
    .orderBy(journalLines.sort)
    .limit(1)
  return row?.id ?? null
}

/** Matches every open reconcilable line of `entryId` against the open lines
 *  of `otherEntryIds` (same account and partner), line by line in entry
 *  order. A credit note's receivable line against its invoice, say. */
export async function matchEntryAgainstEntries(
  tx: Tx,
  principal: Principal,
  entryId: string,
  otherEntryIds: readonly string[],
): Promise<void> {
  const others = otherEntryIds.filter((id) => id !== entryId)
  if (others.length === 0) return
  const rows = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .innerJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(
      and(
        eq(journalLines.orgId, principal.orgId),
        eq(journalLines.journalEntryId, entryId),
        sql`${journalLineReconcileState.amountResidualHalalas} <> 0`,
      ),
    )
    .orderBy(journalLines.sort)
  for (const row of rows) await matchLineAgainstEntries(tx, principal, row.id, others)
}
