/** Which journal and account a payment moves (finance F1-07).
 *
 *  Odoo picks a payment's journal and its *payment method line*
 *  (`account.payment.method.line`): the line names the method (cash, mada, a
 *  transfer), the direction, and optionally the account the money lands on.
 *  A line with an account is immediate (the cash box: the money is in the
 *  drawer when the payment is posted); a line without one posts to the
 *  company's outstanding receipts / payments account until the bank
 *  statement (F2-06) clears it.
 *
 *  Lookup order: a line of the caller's branch, then an organization-level
 *  line; among those, the journal the method has always used
 *  (`customerPaymentJournal` / `supplierPaymentJournal`, so cash stays in the
 *  branch's own cash box), then the line's sequence. An organization with no
 *  line at all (created before F1-07 and not yet backfilled) gets the
 *  template's lines seeded once, in the caller's transaction.
 *
 *  A method no line covers in that direction (a card refund, a supplier paid
 *  by mada) keeps its legacy journal and posts to the outstanding account of
 *  its direction — or, on a cash journal, to the journal's own account — with
 *  no method line. No account code appears here: accounts come from the line,
 *  the journal, or a role.
 *
 *  Store credit is not money moving: it always posts in the general journal
 *  against the `customerCredit` role, never through a configurable line, so
 *  that account and the customers' wallets cannot drift apart by a setting.
 */
import { and, asc, eq, isNull, or } from 'drizzle-orm'
import { STORE_CREDIT_METHOD, methodCodeOf, type PaymentType } from '@salis/contract'
import { paymentMethodLines } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ApiError } from '../http/errors'
import {
  customerPaymentJournal,
  journalFor,
  resolveAccounts,
  supplierPaymentJournal,
  type ResolvedAccounts,
  type ResolvedJournal,
} from './accounts'
import { seedPaymentMethodLines } from './templates/seed-finance-setup'

/** The template's general journal ("Miscellaneous Operations"). */
export const GENERAL_JOURNAL = 'MISC'

/** The liquidity side of a payment's entry. */
export type LiquidityTarget = { accountId: string } | { role: 'outstandingReceipts' | 'outstandingPayments' | 'cash' | 'customerCredit' }

export interface ResolvedPaymentMethod {
  journal: ResolvedJournal
  methodLineId: string | null
  methodCode: string
  target: LiquidityTarget
  /** The money is on the journal's own account (cash): the payment is `paid`
   *  at once. Otherwise it waits on an outstanding account (`in_process`). */
  immediate: boolean
}

/** A refusal a person acts on, in both languages. */
function refuse(en: string, ar: string): ApiError {
  return new ApiError('rule_violated', en, { messages: { en, ar } })
}

async function linesFor(tx: Tx, principal: Pick<Principal, 'orgId' | 'branchId'>, methodCode: string, paymentType: PaymentType) {
  return tx
    .select({
      id: paymentMethodLines.id,
      journalId: paymentMethodLines.journalId,
      branchId: paymentMethodLines.branchId,
      paymentAccountId: paymentMethodLines.paymentAccountId,
      sequence: paymentMethodLines.sequence,
    })
    .from(paymentMethodLines)
    .where(
      and(
        eq(paymentMethodLines.orgId, principal.orgId),
        isNull(paymentMethodLines.deletedAt),
        eq(paymentMethodLines.active, true),
        eq(paymentMethodLines.methodCode, methodCode),
        eq(paymentMethodLines.paymentType, paymentType),
        principal.branchId
          ? or(isNull(paymentMethodLines.branchId), eq(paymentMethodLines.branchId, principal.branchId))
          : isNull(paymentMethodLines.branchId),
      ),
    )
    .orderBy(asc(paymentMethodLines.sequence), asc(paymentMethodLines.id))
}

async function journalHasLines(tx: Tx, orgId: string, journalId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: paymentMethodLines.id })
    .from(paymentMethodLines)
    .where(
      and(
        eq(paymentMethodLines.orgId, orgId),
        eq(paymentMethodLines.journalId, journalId),
        isNull(paymentMethodLines.deletedAt),
      ),
    )
    .limit(1)
  return !!row
}

function outstandingRole(paymentType: PaymentType): 'outstandingReceipts' | 'outstandingPayments' {
  return paymentType === 'inbound' ? 'outstandingReceipts' : 'outstandingPayments'
}

/** The journal, method line and liquidity account of a payment. */
export async function paymentMethodLineFor(
  tx: Tx,
  principal: Principal,
  args: {
    method: string
    paymentType: PaymentType
    partnerType?: 'customer' | 'supplier'
    /** The journal the person chose (the wizard); otherwise the method's own. */
    journalId?: string | null
    /** The line the person chose (the wizard); it must be live and match the journal. */
    paymentMethodLineId?: string | null
    resolved?: ResolvedAccounts
  },
): Promise<ResolvedPaymentMethod> {
  const resolved = args.resolved ?? (await resolveAccounts(tx, principal))
  if (args.method === STORE_CREDIT_METHOD) {
    return {
      journal: journalFor(resolved, GENERAL_JOURNAL, null),
      methodLineId: null,
      methodCode: STORE_CREDIT_METHOD,
      target: { role: 'customerCredit' },
      immediate: true,
    }
  }
  const activeJournals = Object.values(resolved.journals).filter((j) => j.active)
  const methodCode = methodCodeOf(args.method)
  const legacy = (args.partnerType ?? 'customer') === 'supplier' ? supplierPaymentJournal(args.method) : customerPaymentJournal(args.method)

  if (args.paymentMethodLineId) {
    const [line] = await tx
      .select()
      .from(paymentMethodLines)
      .where(
        and(
          eq(paymentMethodLines.orgId, principal.orgId),
          eq(paymentMethodLines.id, args.paymentMethodLineId),
          isNull(paymentMethodLines.deletedAt),
        ),
      )
      .limit(1)
    const journal = line ? activeJournals.find((j) => j.id === line.journalId) : undefined
    if (!line || !line.active || !journal || line.paymentType !== args.paymentType || (args.journalId && args.journalId !== line.journalId)) {
      throw refuse(
        'That payment method is not available for this journal and direction. Choose another one.',
        'طريقة الدفع هذه غير متاحة لهذا الدفتر وهذا الاتجاه. اختر طريقة أخرى.',
      )
    }
    return {
      journal,
      methodLineId: line.id,
      methodCode: line.methodCode,
      target: line.paymentAccountId ? { accountId: line.paymentAccountId } : { role: outstandingRole(args.paymentType) },
      immediate: !!line.paymentAccountId,
    }
  }

  let chosen: ResolvedJournal | undefined
  if (args.journalId) {
    chosen = activeJournals.find((j) => j.id === args.journalId)
    if (!chosen) {
      throw refuse('That journal is not an active journal of this organization.', 'هذا الدفتر ليس دفترًا نشطًا لهذه المنشأة.')
    }
  }
  const preferred = chosen ?? journalFor(resolved, legacy.journal, principal.branchId)

  let lines = await linesFor(tx, principal, methodCode, args.paymentType)
  if (lines.length === 0 && !(await journalHasLines(tx, principal.orgId, preferred.id))) {
    await seedPaymentMethodLines(tx, { orgId: principal.orgId, userId: principal.userId })
    lines = await linesFor(tx, principal, methodCode, args.paymentType)
  }
  const live = lines.filter((l) => activeJournals.some((j) => j.id === l.journalId))
  const candidates = chosen ? live.filter((l) => l.journalId === chosen.id) : live
  const rank = (l: (typeof live)[number]) =>
    (l.branchId && l.branchId === principal.branchId ? 0 : 2) + (l.journalId === preferred.id ? 0 : 1)
  const line = [...candidates].sort((a, b) => rank(a) - rank(b) || a.sequence - b.sequence || a.id.localeCompare(b.id))[0]
  if (line) {
    return {
      journal: activeJournals.find((j) => j.id === line.journalId) as ResolvedJournal,
      methodLineId: line.id,
      methodCode,
      target: line.paymentAccountId ? { accountId: line.paymentAccountId } : { role: outstandingRole(args.paymentType) },
      immediate: !!line.paymentAccountId,
    }
  }

  /* No line covers this method in this direction: the legacy journal, on the
   * outstanding account of the direction — or a cash journal's own account. */
  if (preferred.type === 'cash') {
    return {
      journal: preferred,
      methodLineId: null,
      methodCode,
      target: preferred.defaultAccountId ? { accountId: preferred.defaultAccountId } : { role: 'cash' },
      immediate: true,
    }
  }
  return { journal: preferred, methodLineId: null, methodCode, target: { role: outstandingRole(args.paymentType) }, immediate: false }
}
