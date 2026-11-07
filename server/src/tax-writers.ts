/** Writer for taxes (finance F1-06, Odoo `account.tax`).
 *
 *  Org-level, so `branchId` is pinned to null here (the `account_taxes_org_level`
 *  CHECK is the backstop).
 *
 *   - `accountId` / `refundAccountId` must be live, non-archived accounts of the
 *     organization (400 otherwise, in both languages);
 *   - `code` is unique among the organization's live taxes (409, both languages);
 *   - a tax a document line or a posted journal line names is not deleted (409,
 *     both languages) — archive it with `active` instead. The collection delete
 *     is a soft delete, which no foreign key sees, so this check is the only
 *     guard.
 */
import { and, eq, isNull, ne } from 'drizzle-orm'
import { accountTaxCreate, accountTaxUpdate } from '@salis/contract'
import {
  accountTaxes,
  chartOfAccounts,
  creditNoteLines,
  debitNoteLines,
  invoiceLines,
  journalLines,
} from './db/schema'
import type { Tx } from './db/tenant'
import { conflict } from './http/errors'
import { bilingualBadRequest } from './accounting/taxes'
import type { Writer } from './writers'

const bilingualConflict = (en: string, ar: string) => conflict(en, { en, ar })

async function assertLiveAccount(tx: Tx, orgId: string, id: unknown, field: string): Promise<void> {
  if (typeof id !== 'string') return
  const [account] = await tx
    .select({ deprecated: chartOfAccounts.deprecated })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, orgId), eq(chartOfAccounts.id, id), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  if (!account) {
    throw bilingualBadRequest(
      'No such account in this organization’s chart of accounts.',
      'لا يوجد حساب بهذا المعرّف في دليل حسابات هذه المنشأة.',
      field,
    )
  }
  if (account.deprecated) {
    throw bilingualBadRequest('This account is archived and cannot be used.', 'هذا الحساب مؤرشف ولا يمكن استخدامه.', field)
  }
}

export const TAX_WRITERS: Record<string, Writer> = {
  accountTaxes: {
    create: accountTaxCreate,
    update: accountTaxUpdate,
    async toColumns(input, ctx, existing) {
      const { tx, principal } = ctx
      const value: Record<string, unknown> = { ...input, branchId: null }
      await assertLiveAccount(tx, principal.orgId, value.accountId, 'accountId')
      await assertLiveAccount(tx, principal.orgId, value.refundAccountId, 'refundAccountId')
      if (typeof value.code === 'string' && value.code !== existing?.code) {
        const [taken] = await tx
          .select({ id: accountTaxes.id })
          .from(accountTaxes)
          .where(
            and(
              eq(accountTaxes.orgId, principal.orgId),
              eq(accountTaxes.code, value.code),
              isNull(accountTaxes.deletedAt),
              existing ? ne(accountTaxes.id, String(existing.id)) : undefined,
            ),
          )
          .limit(1)
        if (taken) throw bilingualConflict('A tax with this code already exists.', 'توجد ضريبة بهذا الرمز بالفعل.')
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      const orgId = String(existing.orgId)
      const id = String(existing.id)
      const named = async (table: typeof invoiceLines | typeof creditNoteLines | typeof debitNoteLines) => {
        const [row] = await ctx.tx
          .select({ id: table.id })
          .from(table)
          .where(and(eq(table.orgId, orgId), eq(table.taxId, id), isNull(table.deletedAt)))
          .limit(1)
        return !!row
      }
      const [journal] = await ctx.tx
        .select({ id: journalLines.id })
        .from(journalLines)
        .where(and(eq(journalLines.orgId, orgId), eq(journalLines.taxId, id)))
        .limit(1)
      const used =
        !!journal || (await named(invoiceLines)) || (await named(creditNoteLines)) || (await named(debitNoteLines))
      if (used) {
        throw bilingualConflict(
          'A document line or a ledger line uses this tax; it cannot be deleted. Archive it instead.',
          'يستخدم بند مستند أو سطر في دفتر الأستاذ هذه الضريبة؛ لا يمكن حذفها. أرشفها بدلاً من ذلك.',
        )
      }
    },
  },
}
