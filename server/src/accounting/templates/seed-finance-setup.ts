/** Opens an organization's books from the Saudi garage template (finance F1-02).
 *
 *  Runs inside the caller's transaction and never opens one: at sign-up that is
 *  the authentication plane (`register()`), in the backfill it is a transaction
 *  whose `app.org_id` is already set. Either way RLS is what keeps every row
 *  inside `orgId`; this function only has to name it.
 *
 *  Idempotent. A group is skipped when the organization already has a live one
 *  with the same prefix range, an account when it already has that code (a
 *  soft-deleted or archived one included — someone retired it on purpose, and
 *  the `(org_id, code)` unique index would refuse a second row anyway). An
 *  organization's own 1100 is therefore never renamed or duplicated.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { accountClassOf, narrowestCoveringGroup, type FinanceSeedResult } from '@salis/contract'
import { accountGroups, chartOfAccounts } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { SA_GARAGE_ACCOUNTS, SA_GARAGE_GROUPS } from './sa-garage'

export async function seedFinanceSetup(
  tx: Tx,
  input: { orgId: string; userId: string | null },
): Promise<FinanceSeedResult> {
  const { orgId, userId } = input

  const existingGroups = await tx
    .select({
      id: accountGroups.id,
      codePrefixStart: accountGroups.codePrefixStart,
      codePrefixEnd: accountGroups.codePrefixEnd,
    })
    .from(accountGroups)
    .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))
  const groupIdByRange = new Map(existingGroups.map((g) => [`${g.codePrefixStart}|${g.codePrefixEnd}`, g.id]))
  const groupIdByKey = new Map<string, string>()
  for (const g of SA_GARAGE_GROUPS) {
    const known = groupIdByRange.get(`${g.codePrefixStart}|${g.codePrefixEnd}`)
    if (known) groupIdByKey.set(g.key, known)
  }

  const newGroups: (typeof accountGroups.$inferInsert)[] = []
  for (const g of SA_GARAGE_GROUPS) {
    if (groupIdByKey.has(g.key)) continue
    const id = ulid()
    groupIdByKey.set(g.key, id)
    newGroups.push({
      id,
      orgId,
      branchId: null,
      codePrefixStart: g.codePrefixStart,
      codePrefixEnd: g.codePrefixEnd,
      name: g.name,
      nameAr: g.nameAr,
      parentId: g.parentKey ? (groupIdByKey.get(g.parentKey) ?? null) : null,
      createdBy: userId,
      updatedBy: userId,
    })
  }
  if (newGroups.length > 0) await tx.insert(accountGroups).values(newGroups)

  /* Placement uses every live group the organization has — its own as well as
   * the template's — by the same rule the account writer applies. */
  const liveGroups = await tx
    .select({
      id: accountGroups.id,
      codePrefixStart: accountGroups.codePrefixStart,
      codePrefixEnd: accountGroups.codePrefixEnd,
    })
    .from(accountGroups)
    .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))

  const existingCodes = new Set(
    (await tx.select({ code: chartOfAccounts.code }).from(chartOfAccounts).where(eq(chartOfAccounts.orgId, orgId))).map(
      (a) => a.code,
    ),
  )
  const missing = SA_GARAGE_ACCOUNTS.filter((a) => !existingCodes.has(a.code))
  if (missing.length > 0) {
    await tx.insert(chartOfAccounts).values(
      missing.map((a) => ({
        id: ulid(),
        orgId,
        branchId: null,
        code: a.code,
        name: a.name,
        nameAr: a.nameAr,
        /* The 0146 trigger derives `type` from `accountType` again; naming it
         * here keeps the insert valid on its own. */
        type: accountClassOf(a.accountType),
        accountType: a.accountType,
        reconcile: a.reconcile,
        groupId: narrowestCoveringGroup(liveGroups, a.code)?.id ?? null,
        balanceHalalas: 0,
        childrenCount: 0,
        parentId: null,
        createdBy: userId,
        updatedBy: userId,
      })),
    )
  }
  return { groupsCreated: newGroups.length, accountsCreated: missing.length }
}
