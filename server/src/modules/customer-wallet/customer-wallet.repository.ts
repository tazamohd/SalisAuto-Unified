/** Store credit: every query behind the wallet, its movements and the daily
 *  agreement check.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`). Reads also
 *  pin `org_id`: a superadmin's `platform` scope is admitted to every
 *  organization, and a wallet must be the caller's own organization's.
 */
import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { auditLog, branches, chartOfAccounts, companyAccountingSettings, customerWallets, customers, walletMovements } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type WalletRow = typeof customerWallets.$inferSelect
export type MovementRow = typeof walletMovements.$inferSelect

export async function findCustomer(tx: Tx, orgId: string, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

/** Whether the customer record is deleted, held until the transaction ends.
 *  `share` keeps a deletion waiting; `no key update` is the deletion's own.
 *  A record of another branch is not visible here and reads as undefined. */
export async function lockCustomer(tx: Tx, orgId: string, id: string, lock: 'share' | 'no key update'): Promise<{ deleted: boolean } | undefined> {
  const [row] = await tx
    .select({ deletedAt: customers.deletedAt })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, id)))
    .limit(1)
    .for(lock)
  return row && { deleted: row.deletedAt !== null }
}

/** The workshop's only branch, or null when it has several (or none). */
export async function soleBranch(tx: Tx, orgId: string): Promise<string | null> {
  const rows = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .limit(2)
  return rows.length === 1 ? rows[0]!.id : null
}

/** The customer's wallet; `lock` takes it FOR UPDATE. */
export async function findWallet(tx: Tx, orgId: string, customerId: string, lock = false): Promise<WalletRow | undefined> {
  const query = tx
    .select()
    .from(customerWallets)
    .where(and(eq(customerWallets.orgId, orgId), eq(customerWallets.customerId, customerId)))
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

export async function insertWalletIfAbsent(tx: Tx, values: typeof customerWallets.$inferInsert): Promise<void> {
  await tx.insert(customerWallets).values(values).onConflictDoNothing()
}

export async function updateWallet(
  tx: Tx,
  wallet: WalletRow,
  values: Partial<typeof customerWallets.$inferInsert>,
): Promise<WalletRow | undefined> {
  const [row] = await tx
    .update(customerWallets)
    .set(values)
    .where(and(eq(customerWallets.orgId, wallet.orgId), eq(customerWallets.id, wallet.id)))
    .returning()
  return row
}

export async function insertMovement(tx: Tx, values: typeof walletMovements.$inferInsert): Promise<MovementRow | undefined> {
  const [row] = await tx.insert(walletMovements).values(values).returning()
  return row
}

export function listMovements(tx: Tx, wallet: WalletRow, limit: number): Promise<MovementRow[]> {
  return tx
    .select()
    .from(walletMovements)
    .where(and(eq(walletMovements.orgId, wallet.orgId), eq(walletMovements.walletId, wallet.id)))
    .orderBy(desc(walletMovements.createdAt), desc(walletMovements.id))
    .limit(limit)
}

export async function findMovement(tx: Tx, wallet: WalletRow, id: string): Promise<MovementRow | undefined> {
  const [row] = await tx
    .select()
    .from(walletMovements)
    .where(and(eq(walletMovements.orgId, wallet.orgId), eq(walletMovements.walletId, wallet.id), eq(walletMovements.id, id)))
    .limit(1)
  return row
}

/** Which of these movements have a reversal. */
export async function reversedAmong(tx: Tx, orgId: string, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const rows = await tx
    .select({ id: walletMovements.reversedMovementId })
    .from(walletMovements)
    .where(and(eq(walletMovements.orgId, orgId), inArray(walletMovements.reversedMovementId, [...ids])))
  return new Set(rows.flatMap((r) => (r.id ? [r.id] : [])))
}

/** Paid out of this wallet on the day and not reversed since. Reversing an
 *  earlier day's pay-out gives today no extra room. */
export async function paidOutOnDay(tx: Tx, wallet: WalletRow, businessDate: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string>`coalesce(-sum(${walletMovements.amountHalalas}), 0)` })
    .from(walletMovements)
    .where(
      and(
        eq(walletMovements.orgId, wallet.orgId),
        eq(walletMovements.walletId, wallet.id),
        eq(walletMovements.businessDate, businessDate),
        eq(walletMovements.kind, 'cash_out'),
        sql`not exists (
          select 1 from wallet_movements undone
           where undone.org_id = ${wallet.orgId}
             and undone.reversed_movement_id = ${walletMovements.id}
        )`,
      ),
    )
  return Number(row?.total ?? 0)
}

/** Whether a movement stands on this journal entry. */
export async function hasMovementOnEntry(tx: Tx, orgId: string, journalEntryId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: walletMovements.id })
    .from(walletMovements)
    .where(and(eq(walletMovements.orgId, orgId), eq(walletMovements.journalEntryId, journalEntryId)))
    .limit(1)
  return row !== undefined
}

/** The code of the account the `customerCredit` role points at, if any. */
export async function creditAccountCode(tx: Tx, orgId: string): Promise<string | null> {
  const [row] = await tx
    .select({ code: chartOfAccounts.code })
    .from(companyAccountingSettings)
    .innerJoin(
      chartOfAccounts,
      and(
        eq(chartOfAccounts.orgId, companyAccountingSettings.orgId),
        eq(chartOfAccounts.id, companyAccountingSettings.customerCreditAccountId),
      ),
    )
    .where(eq(companyAccountingSettings.orgId, orgId))
    .limit(1)
  return row?.code ?? null
}

/** What the workshop owes in store credit, all wallets together. */
export async function totalBalance(tx: Tx, orgId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string>`coalesce(sum(${customerWallets.balanceHalalas}), 0)` })
    .from(customerWallets)
    .where(eq(customerWallets.orgId, orgId))
  return Number(row?.total ?? 0)
}

export interface AgreementRow {
  walletsHalalas: number
  movementsHalalas: number
  /** The store-credit account's own lines, credit less debit. */
  ledgerHalalas: number
  /** Wallets whose balance is not the sum of their movements. */
  walletsOff: number
}

/** The three figures that must agree, read in one statement so they share one
 *  snapshot: a payment committed between two reads is not a disagreement. */
export async function readAgreement(tx: Tx, orgId: string): Promise<AgreementRow> {
  const [row] = (await tx.execute(sql`
    with moved as (
      select wallet_id, sum(amount_halalas) as total from wallet_movements where org_id = ${orgId} group by wallet_id
    )
    select
      (select coalesce(sum(balance_halalas), 0) from customer_wallets where org_id = ${orgId}) as wallets,
      (select coalesce(sum(total), 0) from moved) as movements,
      (select coalesce(sum(l.credit_halalas - l.debit_halalas), 0)
         from journal_lines l
         join company_accounting_settings s on s.org_id = l.org_id and s.customer_credit_account_id = l.account_id
         join journal_entries e on e.org_id = l.org_id and e.id = l.journal_entry_id
        where l.org_id = ${orgId} and e.deleted_at is null and l.deleted_at is null and e.status = 'posted') as ledger,
      (select count(*)::int
         from customer_wallets w left join moved m on m.wallet_id = w.id
        where w.org_id = ${orgId} and w.balance_halalas <> coalesce(m.total, 0)) as off
  `)) as unknown as { wallets: string; movements: string; ledger: string; off: number }[]
  return {
    walletsHalalas: Number(row?.wallets ?? 0),
    movementsHalalas: Number(row?.movements ?? 0),
    ledgerHalalas: Number(row?.ledger ?? 0),
    walletsOff: Number(row?.off ?? 0),
  }
}

/** Whether the check already told this organization since `since`. */
export async function hasRecentAlert(tx: Tx, orgId: string, action: string, since: Date): Promise<boolean> {
  const [row] = await tx
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.orgId, orgId),
        eq(auditLog.entity, 'customer_wallet'),
        eq(auditLog.action, action),
        gte(auditLog.ts, since),
      ),
    )
    .limit(1)
  return row !== undefined
}

/** Every organization with a wallet, for the platform-scoped discovery. */
export async function orgsWithWallets(tx: Tx): Promise<string[]> {
  const rows = await tx.selectDistinct({ orgId: customerWallets.orgId }).from(customerWallets)
  return rows.map((r) => r.orgId)
}
