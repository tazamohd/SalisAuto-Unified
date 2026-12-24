/** Writer for payment method lines (finance F1-07, Odoo
 *  `account.payment.method.line`).
 *
 *   - the journal must be a live journal of the organization, and the payment
 *     account (when set) a live, non-archived account of it (400, both
 *     languages);
 *   - a branch line names a live branch of the organization (400);
 *   - one live line per journal + method + direction at organization level,
 *     and per branch for a branch line (409, both languages);
 *   - a line a payment names is not deleted (409, both languages) — archive
 *     it with `active` instead. The collection delete is a soft delete, which
 *     no foreign key sees, so this check is the only guard.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { paymentMethodLineCreate, paymentMethodLineUpdate } from '@salis/contract'
import { accountJournals, accountPayments, branches, chartOfAccounts, paymentMethodLines } from '../db/schema'
import { assertNotCreditAccount } from '../accounting/customer-credit'
import { conflict } from '../http/errors'
import { bilingualBadRequest } from '../accounting/taxes'
import type { Writer } from './writers'

const bilingualConflict = (en: string, ar: string) => conflict(en, { en, ar })

export const PAYMENT_WRITERS: Record<string, Writer> = {
  paymentMethodLines: {
    create: paymentMethodLineCreate,
    update: paymentMethodLineUpdate,
    async toColumns(input, ctx, existing) {
      const { tx, principal } = ctx
      const { lineBranchId, ...rest } = input as Record<string, unknown>
      const value: Record<string, unknown> = { ...rest }
      /* The line's branch is what the request names, not the caller's: an
       * organization-level line unless a branch is named. Never changed on
       * update — a line for another branch is a new line. */
      if (!existing) value.branchId = typeof lineBranchId === 'string' ? lineBranchId : null
      const journalId = (value.journalId ?? existing?.journalId) as string
      const [journal] = await tx
        .select({ id: accountJournals.id })
        .from(accountJournals)
        .where(and(eq(accountJournals.orgId, principal.orgId), eq(accountJournals.id, journalId), isNull(accountJournals.deletedAt)))
        .limit(1)
      if (!journal) {
        throw bilingualBadRequest('No such journal in this organization.', 'لا يوجد دفتر بهذا المعرّف في هذه المنشأة.', 'journalId')
      }
      if (typeof value.paymentAccountId === 'string') {
        const [account] = await tx
          .select({ deprecated: chartOfAccounts.deprecated })
          .from(chartOfAccounts)
          .where(
            and(
              eq(chartOfAccounts.orgId, principal.orgId),
              eq(chartOfAccounts.id, value.paymentAccountId),
              isNull(chartOfAccounts.deletedAt),
            ),
          )
          .limit(1)
        if (!account || account.deprecated) {
          throw bilingualBadRequest(
            'The payment account must be a live account of this organization’s chart of accounts.',
            'يجب أن يكون حساب الدفع حسابًا نشطًا في دليل حسابات هذه المنشأة.',
            'paymentAccountId',
          )
        }
        await assertNotCreditAccount(tx, principal.orgId, value, ['paymentAccountId'])
      }
      if (!existing && typeof value.branchId === 'string') {
        const [branch] = await tx
          .select({ id: branches.id })
          .from(branches)
          .where(and(eq(branches.orgId, principal.orgId), eq(branches.id, value.branchId), isNull(branches.deletedAt)))
          .limit(1)
        if (!branch) {
          throw bilingualBadRequest('No such branch in this organization.', 'لا يوجد فرع بهذا المعرّف في هذه المنشأة.', 'lineBranchId')
        }
      }
      if (!existing) {
        const [taken] = await tx
          .select({ id: paymentMethodLines.id })
          .from(paymentMethodLines)
          .where(
            and(
              eq(paymentMethodLines.orgId, principal.orgId),
              eq(paymentMethodLines.journalId, journalId),
              eq(paymentMethodLines.methodCode, String(value.methodCode)),
              eq(paymentMethodLines.paymentType, String(value.paymentType)),
              typeof value.branchId === 'string'
                ? eq(paymentMethodLines.branchId, value.branchId)
                : isNull(paymentMethodLines.branchId),
              isNull(paymentMethodLines.deletedAt),
            ),
          )
          .limit(1)
        if (taken) {
          throw bilingualConflict(
            'This journal already has a line for this method and direction.',
            'لهذا الدفتر سطر لطريقة الدفع وهذا الاتجاه بالفعل.',
          )
        }
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      const [used] = await ctx.tx
        .select({ id: accountPayments.id })
        .from(accountPayments)
        .where(and(eq(accountPayments.orgId, ctx.principal.orgId), eq(accountPayments.paymentMethodLineId, String(existing.id))))
        .limit(1)
      if (used) {
        throw bilingualConflict(
          'Payments use this method line, so it cannot be deleted. Archive it instead.',
          'تستخدم دفعات سطر طريقة الدفع هذا، لذا لا يمكن حذفه. أرشفه بدلًا من ذلك.',
        )
      }
    },
  },
}
