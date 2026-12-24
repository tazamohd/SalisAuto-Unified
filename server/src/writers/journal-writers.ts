/** The writer for journals (finance F1-03, Odoo `account.journal`).
 *
 *  Org-level except a cash journal, which may belong to one branch (its cash
 *  box): `cashBranchId` in the body becomes `branch_id` for a cash journal,
 *  and `branch_id` is pinned to null for every other type, after the generic
 *  router's tenant columns (which reserve `branchId` itself), and
 *  `account_journals_branch_only_cash` is the backstop. Every account a journal
 *  names must be a live account of the organization (400 otherwise) — the
 *  composite foreign keys already refuse another organization's, this says so
 *  in words. A journal's code is the prefix of its entries' numbers, so it does
 *  not change once the journal has numbered one (409, both languages).
 *  Journals are not deleted (`deletable: false`); `active` retires one.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { accountJournalCreate, accountJournalUpdate } from '@salis/contract'
import { assertNotCreditAccount } from '../accounting/customer-credit'
import { branches, chartOfAccounts, journalSequences } from '../db/schema'
import type { Tx } from '../db/tenant'
import { badRequest, conflict } from '../http/errors'
import type { Writer } from './writers'

const ACCOUNT_FIELDS = ['defaultAccountId', 'suspenseAccountId', 'profitAccountId', 'lossAccountId'] as const

/** Refuses any id in `fields` of `value` that is not a live account of the
 *  caller's organization. RLS already narrows the read to it. */
export async function assertLiveAccounts(
  tx: Tx,
  orgId: string,
  value: Record<string, unknown>,
  fields: readonly string[],
): Promise<void> {
  const wanted = fields.flatMap((field) => (typeof value[field] === 'string' ? [[field, value[field] as string] as const] : []))
  if (wanted.length === 0) return
  const rows = await tx
    .select({ id: chartOfAccounts.id, deprecated: chartOfAccounts.deprecated })
    .from(chartOfAccounts)
    .where(
      and(
        eq(chartOfAccounts.orgId, orgId),
        inArray(
          chartOfAccounts.id,
          wanted.map(([, id]) => id),
        ),
        isNull(chartOfAccounts.deletedAt),
      ),
    )
  const live = new Map(rows.map((r) => [r.id, r]))
  for (const [field, id] of wanted) {
    const account = live.get(id)
    if (!account) throw badRequest('No such account in this organization’s chart of accounts.', field)
    if (account.deprecated) throw badRequest('This account is archived and cannot be used as a default.', field)
  }
}

async function hasNumberedEntries(tx: Tx, journalId: string): Promise<boolean> {
  const [row] = await tx
    .select({ year: journalSequences.year })
    .from(journalSequences)
    .where(eq(journalSequences.journalId, journalId))
    .limit(1)
  return Boolean(row)
}

export const JOURNAL_WRITERS: Record<string, Writer> = {
  accountJournals: {
    create: accountJournalCreate,
    update: accountJournalUpdate,
    async toColumns(input, ctx, existing) {
      const value: Record<string, unknown> = { ...input }
      delete value.cashBranchId
      const type = String(value.type ?? existing?.type)
      if (type !== 'cash' && typeof input.cashBranchId === 'string') {
        throw badRequest(
          'Only a cash journal belongs to a branch; sale, purchase, bank and general journals are the organization’s.',
          'cashBranchId',
        )
      }
      /* Pinned after the generic router's tenant columns: the body's
       * `cashBranchId` for a cash journal (kept on update when not sent),
       * null for every other type. */
      const branchId =
        type === 'cash'
          ? 'cashBranchId' in input
            ? ((input.cashBranchId as string | null | undefined) ?? null)
            : ((existing?.branchId as string | null | undefined) ?? null)
          : null
      value.branchId = branchId
      if (branchId && (!existing || branchId !== existing.branchId)) {
        const [branch] = await ctx.tx
          .select({ id: branches.id })
          .from(branches)
          .where(and(eq(branches.id, branchId), isNull(branches.deletedAt)))
          .limit(1)
        if (!branch) throw badRequest('No such branch in this organization.', 'cashBranchId')
      }
      await assertLiveAccounts(ctx.tx, ctx.principal.orgId, value, ACCOUNT_FIELDS)
      await assertNotCreditAccount(ctx.tx, ctx.principal.orgId, value, ACCOUNT_FIELDS)

      if (existing && typeof value.code === 'string' && value.code !== existing.code) {
        if (await hasNumberedEntries(ctx.tx, String(existing.id))) {
          const en = 'This journal has numbered entries; its code is part of their numbers and cannot change.'
          const ar = 'لهذا الدفتر قيود مرقّمة؛ رمزه جزء من أرقامها ولا يمكن تغييره.'
          throw conflict(en, { en, ar })
        }
      }
      return value
    },
  },
}
