/** The store-credit account (role `customerCredit`, 2310 in the template).
 *
 *  A workshop created before `drizzle/0192` has neither the account nor the
 *  role, and one that never uses store credit does not need them. So they are
 *  opened here, on first use, and nothing else in the organization's chart or
 *  default accounts is touched (the full template seed would also refill roles
 *  an accountant unmapped on purpose).
 *
 *  An organization may already use the template's code for something else. A
 *  wallet is a debt, so any account that is not a live current liability is
 *  refused with the way to fix it, never posted to. The account holds nothing
 *  but wallets: one that already has entries, or that another default account,
 *  journal or payment method uses, is not taken over, because its balance
 *  could never again equal what customers are owed.
 */
import { and, eq, isNull, or } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ACCOUNT_ROLES, accountClassOf, accountRoleSettingKey, narrowestCoveringGroup } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { accountGroups, accountJournals, chartOfAccounts, companyAccountingSettings, journalLines, paymentMethodLines } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ApiError } from '../http/errors'
import { resolveAccounts } from './accounts'
import { SA_GARAGE_ACCOUNTS, SA_GARAGE_ROLE_ACCOUNTS } from './templates/sa-garage'

const CREDIT_ACCOUNT_TYPE = 'liability_current'

function unusableAccount(code: string): ApiError {
  const en = `Account ${code} cannot hold store credit: it must be an active current liability with no entries, used for nothing else. Choose one for "Customer store credit" in Accounting → Configuration → Default accounts.`
  return new ApiError('rule_violated', en, {
    messages: {
      en,
      ar: `لا يمكن للحساب ${code} أن يحمل رصيد العملاء: يجب أن يكون التزامًا متداولًا نشطًا بلا قيود ولا يُستخدم لغير ذلك. اختر حسابًا لـ«رصيد العملاء لدى الورشة» من المحاسبة ← الإعدادات ← الحسابات الافتراضية.`,
    },
  })
}

type Account = Pick<typeof chartOfAccounts.$inferSelect, 'id' | 'code' | 'accountType' | 'deprecated' | 'deletedAt'>

async function findAccount(tx: Tx, orgId: string, by: { id: string } | { code: string }): Promise<Account | undefined> {
  const [row] = await tx
    .select({
      id: chartOfAccounts.id,
      code: chartOfAccounts.code,
      accountType: chartOfAccounts.accountType,
      deprecated: chartOfAccounts.deprecated,
      deletedAt: chartOfAccounts.deletedAt,
    })
    .from(chartOfAccounts)
    .where(
      and(
        eq(chartOfAccounts.orgId, orgId),
        'id' in by ? eq(chartOfAccounts.id, by.id) : eq(chartOfAccounts.code, by.code),
      ),
    )
    .limit(1)
  return row
}

function assertUsable(account: Account): Account {
  if (account.accountType !== CREDIT_ACCOUNT_TYPE || account.deprecated || account.deletedAt) {
    throw unusableAccount(account.code)
  }
  return account
}

/** Whether the account has entries, or another role, journal or payment method
 *  points at it. */
async function isInUse(tx: Tx, orgId: string, accountId: string): Promise<boolean> {
  const [line] = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .where(and(eq(journalLines.orgId, orgId), eq(journalLines.accountId, accountId)))
    .limit(1)
  if (line) return true
  const [settings] = await tx.select().from(companyAccountingSettings).where(eq(companyAccountingSettings.orgId, orgId)).limit(1)
  if (settings && ACCOUNT_ROLES.some(({ role }) => role !== 'customerCredit' && settings[accountRoleSettingKey(role)] === accountId)) return true
  const [journal] = await tx
    .select({ id: accountJournals.id })
    .from(accountJournals)
    .where(
      and(
        eq(accountJournals.orgId, orgId),
        isNull(accountJournals.deletedAt),
        or(
          eq(accountJournals.defaultAccountId, accountId),
          eq(accountJournals.suspenseAccountId, accountId),
          eq(accountJournals.profitAccountId, accountId),
          eq(accountJournals.lossAccountId, accountId),
        ),
      ),
    )
    .limit(1)
  if (journal) return true
  const [method] = await tx
    .select({ id: paymentMethodLines.id })
    .from(paymentMethodLines)
    .where(and(eq(paymentMethodLines.orgId, orgId), isNull(paymentMethodLines.deletedAt), eq(paymentMethodLines.paymentAccountId, accountId)))
    .limit(1)
  return method !== undefined
}

/** Refuses an account the store-credit role cannot take. */
export async function assertCanHoldCredit(tx: Tx, orgId: string, accountId: string): Promise<void> {
  const account = await findAccount(tx, orgId, { id: accountId })
  if (!account) throw unusableAccount(accountId)
  assertUsable(account)
  if (await isInUse(tx, orgId, account.id)) throw unusableAccount(account.code)
}

/** Refuses the store-credit account for any other purpose: its balance must
 *  stay what customers are owed. */
export async function assertNotCreditAccount(tx: Tx, orgId: string, value: Record<string, unknown>, fields: readonly string[]): Promise<void> {
  const [settings] = await tx
    .select({ id: companyAccountingSettings.customerCreditAccountId })
    .from(companyAccountingSettings)
    .where(eq(companyAccountingSettings.orgId, orgId))
    .limit(1)
  if (!settings?.id) return
  const field = fields.find((name) => value[name] === settings.id)
  if (!field) return
  const en = 'This account holds customers’ store credit and cannot be used for anything else.'
  throw new ApiError('rule_violated', en, {
    field,
    messages: { en, ar: 'هذا الحساب يحمل رصيد العملاء لدى الورشة ولا يمكن استخدامه لغير ذلك.' },
  })
}

/** The mapped account, held against remapping until the transaction ends. */
async function mappedAccount(tx: Tx, orgId: string, lock: 'share' | 'update'): Promise<string | null> {
  const [row] = await tx
    .select({ id: companyAccountingSettings.customerCreditAccountId })
    .from(companyAccountingSettings)
    .where(eq(companyAccountingSettings.orgId, orgId))
    .limit(1)
    .for(lock)
  return row?.id ?? null
}

/** The organization's store-credit account id, opened and mapped if missing.
 *  The first use takes the settings row exclusively from the start, so two
 *  first uses at once wait instead of deadlocking. */
export async function ensureCustomerCreditAccount(tx: Tx, principal: Principal): Promise<string> {
  const { orgId, userId } = principal
  const known = (await resolveAccounts(tx, principal)).byRole.customerCredit
  const mapped = await mappedAccount(tx, orgId, known ? 'share' : 'update')
  if (mapped) {
    const account = await findAccount(tx, orgId, { id: mapped })
    if (!account) throw unusableAccount(mapped)
    return assertUsable(account).id
  }

  const code = SA_GARAGE_ROLE_ACCOUNTS.customerCredit
  const template = SA_GARAGE_ACCOUNTS.find((a) => a.code === code)
  if (!template) throw new Error(`the finance template has no account ${code}`)
  if (!(await findAccount(tx, orgId, { code }))) {
    const groups = await tx
      .select({
        id: accountGroups.id,
        codePrefixStart: accountGroups.codePrefixStart,
        codePrefixEnd: accountGroups.codePrefixEnd,
      })
      .from(accountGroups)
      .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))
    /* Two first uses at once: the unique (org_id, code) keeps one. */
    await tx
      .insert(chartOfAccounts)
      .values({
        id: ulid(),
        orgId,
        branchId: null,
        code,
        name: template.name,
        nameAr: template.nameAr,
        type: accountClassOf(template.accountType),
        accountType: template.accountType,
        reconcile: template.reconcile,
        groupId: narrowestCoveringGroup(groups, code)?.id ?? null,
        balanceHalalas: 0,
        childrenCount: 0,
        parentId: null,
        createdBy: userId,
        updatedBy: userId,
      })
      .onConflictDoNothing()
  }
  const account = await findAccount(tx, orgId, { code })
  if (!account) throw unusableAccount(code)
  await assertCanHoldCredit(tx, orgId, account.id)
  await tx
    .update(companyAccountingSettings)
    .set({ customerCreditAccountId: account.id, updatedBy: userId })
    .where(and(eq(companyAccountingSettings.orgId, orgId), isNull(companyAccountingSettings.customerCreditAccountId)))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'company_accounting_settings',
    entityId: null,
    before: { customerCreditAccountId: null },
    after: { customerCreditAccountId: account.id, accountCode: code },
    reason: 'first use of store credit',
  })
  return account.id
}
