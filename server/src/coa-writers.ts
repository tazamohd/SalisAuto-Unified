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
 *   - its code and its class do not change at all, posted to or not:
 *     `account_code` on the lines and the sign its balance is kept in both
 *     depend on them, and the next posting will reference whatever they say.
 *     A move within one class (`expense` → `expense_direct_cost`) is allowed,
 *     because it leaves the class — and so the trial balance — alone;
 *   - a group that still holds accounts or child groups is not deleted.
 */
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import {
  accountClassOf,
  accountCreate,
  accountGroupCreate,
  accountGroupUpdate,
  accountUpdate,
  narrowestCoveringGroup,
  type AccountType,
} from '@salis/contract'
import { accountGroups, chartOfAccounts, journalLines } from './db/schema'
import type { Tx } from './db/tenant'
import { ApiError, badRequest, conflict, ruleViolated } from './http/errors'
import type { WriteContext, Writer } from './writers'

const bilingual = (en: string, ar: string) => conflict(en, { en, ar })

/** The scopes `journal_lines`' `r_branch` narrows (`drizzle/0015`). Under
 *  one of these a principal sees only its own branch's lines, so "this
 *  account has no lines" could be true for them and false for the books. */
const NARROW_LEDGER_SCOPES: ReadonlySet<string> = new Set(['branch', 'own', 'self', 'assigned', 'external'])

/** Whether the ledger has used this account, decided in a way that cannot be
 *  wrong for the caller or raced by a posting.
 *
 *  - The chart is org-level but the lines are branch-scoped, so a caller who
 *    sees only one branch's lines is refused outright rather than answered
 *    from part of the ledger.
 *  - The account row is locked first (`FOR UPDATE`, the lock
 *    `postJournalEntry` takes on every account it posts to), so a first
 *    posting either committed before this check — and its lines are seen —
 *    or waits until this transaction has made its change. */
async function accountHasLines(ctx: WriteContext, accountId: string): Promise<boolean> {
  if (NARROW_LEDGER_SCOPES.has(ctx.principal.scope)) {
    /* Deletion only. The code and class refusals above no longer ask this
     * question — they are unconditional, so they need no ledger read and
     * cannot be narrowed by the caller's scope. */
    const en = 'Only a role that sees the whole organization’s ledger can delete an account.'
    const ar = 'لا يمكن حذف حساب إلا لدور يطّلع على دفتر الأستاذ للمنشأة كلها.'
    throw new ApiError('forbidden', en, { messages: { en, ar } })
  }
  await ctx.tx
    .select({ id: chartOfAccounts.id })
    .from(chartOfAccounts)
    .where(eq(chartOfAccounts.id, accountId))
    .for('update')
  const [line] = await ctx.tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .where(eq(journalLines.accountId, accountId))
    .limit(1)
  return Boolean(line)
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

const MAX_ACCOUNT_DEPTH = 32

/** Refuses a re-parent that would put `accountId` underneath itself.
 *
 *  Walks up from the proposed parent. If `accountId` is found on the way to the
 *  root, the move would close a loop, and a loop in the chart makes the account
 *  tree unprintable and every roll-up by parent non-terminating. */
async function assertNotADescendant(
  ctx: WriteContext,
  accountId: string,
  parentId: string,
): Promise<void> {
  let cursor: string | null = parentId
  for (let step = 0; step < MAX_ACCOUNT_DEPTH && cursor; step += 1) {
    if (cursor === accountId) {
      throw ruleViolated(
        'That would put the account underneath itself. Pick a parent outside its own branch of the chart.',
        'parentId',
      )
    }
    const [row] = await ctx.tx
      .select({ parentId: chartOfAccounts.parentId })
      .from(chartOfAccounts)
      .where(and(eq(chartOfAccounts.id, cursor), isNull(chartOfAccounts.deletedAt)))
      .limit(1)
    cursor = row?.parentId ?? null
  }
  if (cursor) {
    throw ruleViolated(
      `This chart of accounts is nested more than ${MAX_ACCOUNT_DEPTH} levels deep, which it should not be. Flatten it before re-parenting.`,
      'parentId',
    )
  }
}

/** Moves a parent account's `children_count` by `delta`, floored at zero.
 *
 *  Floored because the column is a cache of a fact the rows themselves hold,
 *  and a chart written before this writer existed may carry a count that was
 *  never maintained. A decrement that would go negative is a sign of that, not
 *  of a bug here, and taking the count to -1 would make the "retire its
 *  children first" refusal unreachable for every account below it. */
async function bumpChildren(ctx: WriteContext, parentId: string, delta: number): Promise<void> {
  await ctx.tx
    .update(chartOfAccounts)
    .set({
      childrenCount: sql`greatest(0, ${chartOfAccounts.childrenCount} + ${delta})`,
      updatedBy: ctx.principal.userId,
    })
    .where(and(eq(chartOfAccounts.id, parentId), isNull(chartOfAccounts.deletedAt)))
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
        /* No special case for "its own parent". That is the one-step case of
         * the cycle rule below, which already catches it — `assertNotADescendant`
         * starts its walk at the proposed parent, so a parent equal to the
         * account matches on the first step. Keeping a separate check here
         * meant the same rule answered 400 for a one-step loop and 422 for a
         * two-step one, so a screen had to handle the identical refusal twice.
         * One rule, one status, one message. */
        const [parent] = await ctx.tx
          .select({ id: chartOfAccounts.id })
          .from(chartOfAccounts)
          .where(and(eq(chartOfAccounts.id, value.parentId), isNull(chartOfAccounts.deletedAt)))
          .limit(1)
        if (!parent) throw badRequest('No such parent account in this organization.', 'parentId')
        /* Phase 1's cycle check, kept: walking up from the proposed parent and
         * meeting this account would close a loop, which makes the tree
         * unprintable and every roll-up by parent non-terminating. The
         * self-parent test above catches only the one-step case. */
        const selfId = existing ? String(existing.id) : (ctx.newId ?? null)
        if (selfId) await assertNotADescendant(ctx, selfId, value.parentId)
      }

      if (!existing) {
        if (!('groupId' in value) || value.groupId == null) {
          value.groupId = await coveringGroup(ctx.tx, String(value.code))
        }
        /* Facts about history a new account does not have, not defaults a
         * caller may override — which is why they are set after the deletes
         * above rather than left to the input. */
        value.balanceHalalas = 0
        value.childrenCount = 0
        if (value.parentId === undefined) value.parentId = null
        if (typeof value.parentId === 'string') await bumpChildren(ctx, value.parentId, 1)
        return value
      }

      /* A re-parent moves the count from the old parent to the new one, both
       * sides, and only when the parent actually changed. `children_count` is
       * presented by the registry, so leaving it unmaintained would show a
       * visibly wrong chart. */
      if ('parentId' in value) {
        const nextParent = (value.parentId as string | null) ?? null
        const wasParent = (existing.parentId as string | null) ?? null
        if (nextParent !== wasParent) {
          if (wasParent) await bumpChildren(ctx, wasParent, -1)
          if (nextParent) await bumpChildren(ctx, nextParent, 1)
        }
      }

      /* The code and the class are frozen for the life of the account —
       * always, not only once it carries lines, and with no ledger read taken
       * to decide it.
       *
       * This is the rule `chart_of_accounts_freeze_identity` enforces in the
       * database (`drizzle/0149`), and that trigger is unconditional for a
       * reason it states itself: `journal_lines` is FORCE RLS, so a count
       * taken to ask "has anything been posted here" is filtered by the
       * caller's own context and can read zero while lines exist. A refusal
       * that depends on such a count is a refusal that can be wrong. The code
       * is frozen whether or not anything has been posted yet, because the
       * next posting will reference it.
       *
       * So the writer cannot be the more permissive of the two. Gating these
       * on `accountHasLines` left two holes, both measured against a database:
       *
       *  - a code change on an account with no lines passed this check, and
       *    then the trigger raised `check_violation` with nothing to translate
       *    it — the caller got a 500 where the rule wanted a 409;
       *  - a class move made through `accountType` passed this check AND the
       *    trigger, and the class really moved. Both triggers are BEFORE
       *    UPDATE row triggers, and Postgres fires those in alphabetical order
       *    by name: `chart_of_accounts_freeze_identity` sorts before
       *    `chart_of_accounts_sync_class`, so the freeze compared `NEW.type`
       *    while it still held the old class, and the sync then overwrote it.
       *    The balance moved across the trial balance without a posting, which
       *    is the exact harm 0149's message names.
       *
       * Refusing here, before either trigger runs, closes both. A move WITHIN
       * a class (`expense` → `expense_direct_cost`) stays allowed: it changes
       * Odoo's technical type, leaves `type` alone, and so leaves the trial
       * balance where it is. */
      if (typeof value.code === 'string' && value.code !== existing.code) {
        throw bilingual(
          `An account code cannot be changed (${String(existing.code)}): journal lines reference an account by its code. Retire the account and open a new one.`,
          `لا يمكن تغيير رمز الحساب (${String(existing.code)}): قيود دفتر اليومية تشير إلى الحساب برمزه. يمكنك إيقاف الحساب وفتح حساب جديد.`,
        )
      }
      if (
        typeof value.accountType === 'string' &&
        accountClassOf(value.accountType as AccountType) !== existing.type
      ) {
        throw bilingual(
          `An account class cannot be changed from ${String(existing.type)} to ${accountClassOf(value.accountType as AccountType)}: the balance would move across the trial balance without a posting. Retire the account and open a new one.`,
          `لا يمكن تغيير فئة الحساب من ${String(existing.type)} إلى ${accountClassOf(value.accountType as AccountType)}: سينتقل الرصيد داخل ميزان المراجعة دون قيد. يمكنك إيقاف الحساب وفتح حساب جديد.`,
        )
      }
      return value
    },
    async beforeDelete(ctx, existing) {
      if (await accountHasLines(ctx, String(existing.id))) {
        throw bilingual(
          'This account has journal lines and cannot be deleted. Archive it instead.',
          'لهذا الحساب قيود في دفتر اليومية ولا يمكن حذفه. يمكنك أرشفته بدلاً من ذلك.',
        )
      }
      /* Phase 1's other two refusals, kept. Each would otherwise leave the
       * chart describing something other than the ledger. */
      if (Number(existing.balanceHalalas ?? 0) !== 0) {
        throw conflict(
          `Account ${String(existing.code)} still carries a balance, so retiring it would remove it from the trial balance while its postings stay in the ledger. Clear the balance first.`,
        )
      }
      if (Number(existing.childrenCount ?? 0) !== 0) {
        throw conflict(
          `Account ${String(existing.code)} has accounts under it. Retire or re-parent those first.`,
        )
      }
      const parent = (existing.parentId as string | null) ?? null
      if (parent) await bumpChildren(ctx, parent, -1)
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
