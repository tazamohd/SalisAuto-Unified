/** Writers for the chart of accounts and its groups (finance F1-01).
 *
 *  Both are org-level — one set of books per organization — so `branchId` is
 *  pinned to null here, after the generic router's tenant columns, and the
 *  0034/0147 CHECKs are the backstop. Neither writer accepts `type`,
 *  `balanceHalalas` or `childrenCount`: the class is derived from
 *  `accountType` by the `chart_of_accounts_sync_class()` trigger and the
 *  balance moves only by posting, so the contract schemas do not carry them
 *  and zod strips them from a body that does.
 *
 *  Refusals, in both languages because an accountant acts on them:
 *   - an account the ledger has used (any `journal_lines` row) is not deleted
 *     — archive it (`deprecated`) instead, as Odoo does;
 *   - its code and its class do not change once it has lines: `account_code`
 *     on the lines and the sign its balance is kept in both depend on them;
 *   - its code does not change while a live budget names it: `budgets` keeps
 *     the account code and joins actuals by it, so a rename would silently
 *     zero that budget's actuals;
 *   - a group that still holds accounts or child groups is not deleted.
 *
 *  Each check runs after the account row is locked `FOR UPDATE` — the lock
 *  `postJournalEntry` takes on the accounts it posts to — so a first posting
 *  and a delete or rename of the same account serialize instead of the check
 *  reading "no lines yet" while the posting is about to commit.
 */
import { and, eq, isNull, ne } from 'drizzle-orm'
import {
  accountClassOf,
  accountCreate,
  accountGroupCreate,
  accountGroupUpdate,
  accountUpdate,
  narrowestCoveringGroup,
  type AccountType,
} from '@salis/contract'
import { accountGroups, budgets, chartOfAccounts, journalLines } from '../db/schema'
import type { Tx } from '../db/tenant'
import { badRequest, conflict } from '../http/errors'
import type { Writer } from './writers'

const bilingual = (en: string, ar: string) => conflict(en, { en, ar })

/** Takes the row lock `postJournalEntry` holds while it posts to an account,
 *  so what follows sees every committed posting and blocks a concurrent one. */
async function lockAccount(tx: Tx, accountId: string): Promise<void> {
  await tx.select({ id: chartOfAccounts.id }).from(chartOfAccounts).where(eq(chartOfAccounts.id, accountId)).for('update')
}

async function accountHasLines(tx: Tx, accountId: string): Promise<boolean> {
  const [line] = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .where(eq(journalLines.accountId, accountId))
    .limit(1)
  return Boolean(line)
}

async function accountHasLiveBudget(tx: Tx, accountId: string): Promise<boolean> {
  const [budget] = await tx
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.accountId, accountId), isNull(budgets.deletedAt)))
    .limit(1)
  return Boolean(budget)
}

async function assertLiveGroup(tx: Tx, id: string, field: string): Promise<void> {
  const [group] = await tx
    .select({ id: accountGroups.id })
    .from(accountGroups)
    .where(and(eq(accountGroups.id, id), isNull(accountGroups.deletedAt)))
    .limit(1)
  if (!group) throw badRequest('No such account group in this organization.', field)
}

/** The narrowest live group whose range covers `code` — how Odoo places an
 *  account in a group when nobody chose one. */
async function coveringGroup(tx: Tx, code: string): Promise<string | null> {
  const groups = await tx
    .select({
      id: accountGroups.id,
      codePrefixStart: accountGroups.codePrefixStart,
      codePrefixEnd: accountGroups.codePrefixEnd,
    })
    .from(accountGroups)
    .where(isNull(accountGroups.deletedAt))
  return narrowestCoveringGroup(groups, code)?.id ?? null
}

export const COA_WRITERS: Record<string, Writer> = {
  chartOfAccounts: {
    create: accountCreate,
    update: accountUpdate,
    async toColumns(input, ctx, existing) {
      const value: Record<string, unknown> = { ...input, branchId: null }
      delete value.type
      delete value.balanceHalalas
      delete value.childrenCount

      if (typeof value.groupId === 'string') await assertLiveGroup(ctx.tx, value.groupId, 'groupId')
      if (typeof value.parentId === 'string') {
        if (existing && value.parentId === existing.id) {
          throw badRequest('An account cannot be its own parent.', 'parentId')
        }
        const [parent] = await ctx.tx
          .select({ id: chartOfAccounts.id })
          .from(chartOfAccounts)
          .where(and(eq(chartOfAccounts.id, value.parentId), isNull(chartOfAccounts.deletedAt)))
          .limit(1)
        if (!parent) throw badRequest('No such parent account in this organization.', 'parentId')
      }

      if (!existing) {
        if (!('groupId' in value) || value.groupId == null) {
          value.groupId = await coveringGroup(ctx.tx, String(value.code))
        }
        return value
      }

      const codeChanges = typeof value.code === 'string' && value.code !== existing.code
      const classChanges =
        typeof value.accountType === 'string' &&
        accountClassOf(value.accountType as AccountType) !== existing.type
      if (codeChanges || classChanges) await lockAccount(ctx.tx, String(existing.id))
      if ((codeChanges || classChanges) && (await accountHasLines(ctx.tx, String(existing.id)))) {
        throw codeChanges
          ? bilingual(
              'This account has journal lines; its code cannot change.',
              'لهذا الحساب قيود في دفتر اليومية؛ لا يمكن تغيير رمزه.',
            )
          : bilingual(
              'This account has journal lines; its type cannot move to another class (asset, liability, equity, income, expense).',
              'لهذا الحساب قيود في دفتر اليومية؛ لا يمكن نقل نوعه إلى فئة أخرى (أصول، خصوم، حقوق ملكية، إيرادات، مصروفات).',
            )
      }
      if (codeChanges && (await accountHasLiveBudget(ctx.tx, String(existing.id)))) {
        throw bilingual(
          'A budget names this account by its code; the code cannot change while that budget exists.',
          'توجد موازنة تشير إلى هذا الحساب برمزه؛ لا يمكن تغيير الرمز ما دامت تلك الموازنة قائمة.',
        )
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      await lockAccount(ctx.tx, String(existing.id))
      if (await accountHasLines(ctx.tx, String(existing.id))) {
        throw bilingual(
          'This account has journal lines and cannot be deleted. Archive it instead.',
          'لهذا الحساب قيود في دفتر اليومية ولا يمكن حذفه. يمكنك أرشفته بدلاً من ذلك.',
        )
      }
    },
  },

  accountGroups: {
    create: accountGroupCreate,
    update: accountGroupUpdate,
    async toColumns(input, ctx, existing) {
      const value: Record<string, unknown> = { ...input, branchId: null }
      const merged = { ...(existing ?? {}), ...value }
      if (String(merged.codePrefixStart) > String(merged.codePrefixEnd)) {
        throw badRequest('The range must start at or before where it ends.', 'codePrefixEnd')
      }
      if (typeof value.parentId === 'string') {
        if (existing && value.parentId === existing.id) {
          throw badRequest('A group cannot be its own parent.', 'parentId')
        }
        await assertLiveGroup(ctx.tx, value.parentId, 'parentId')
        /* No cycles: walk up from the new parent; meeting this group means
         * the move would hang it beneath itself. */
        if (existing) {
          let cursor: string | null = value.parentId
          for (let depth = 0; cursor && depth < 64; depth += 1) {
            if (cursor === existing.id) throw badRequest('A group cannot sit inside its own subgroup.', 'parentId')
            const [row]: { parentId: string | null }[] = await ctx.tx
              .select({ parentId: accountGroups.parentId })
              .from(accountGroups)
              .where(eq(accountGroups.id, cursor))
              .limit(1)
            cursor = row?.parentId ?? null
          }
        }
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      const id = String(existing.id)
      const [account] = await ctx.tx
        .select({ id: chartOfAccounts.id })
        .from(chartOfAccounts)
        .where(and(eq(chartOfAccounts.groupId, id), isNull(chartOfAccounts.deletedAt)))
        .limit(1)
      const [child] = await ctx.tx
        .select({ id: accountGroups.id })
        .from(accountGroups)
        .where(and(eq(accountGroups.parentId, id), ne(accountGroups.id, id), isNull(accountGroups.deletedAt)))
        .limit(1)
      if (account || child) {
        throw bilingual(
          'This group still holds accounts or subgroups. Move or delete them first.',
          'لا تزال هذه المجموعة تضم حسابات أو مجموعات فرعية. انقلها أو احذفها أولاً.',
        )
      }
    },
  },
}
