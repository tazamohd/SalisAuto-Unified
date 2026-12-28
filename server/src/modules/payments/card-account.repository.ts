/** Queries for a workshop's card accounts: the accounts, the branch links, the
 *  VAT number, and what is still in play on an account's keys. Every query
 *  names the organization: RLS narrows a tenant, but not the platform scope. */
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'
import {
  branchCardAccounts,
  branches,
  cardAccounts,
  estimates,
  gatewayPayments,
  invoices,
  jobCards,
  organizations,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type CardAccountRow = typeof cardAccounts.$inferSelect
export type CardAccountInsert = typeof cardAccounts.$inferInsert
export type BranchLinkRow = typeof branchCardAccounts.$inferSelect

/* ------------------------------------------------------------- accounts */

/** Every account of the workshop, the closed ones included, oldest first. */
export function listCardAccounts(tx: Tx, orgId: string): Promise<CardAccountRow[]> {
  return tx
    .select()
    .from(cardAccounts)
    .where(and(eq(cardAccounts.orgId, orgId), isNull(cardAccounts.deletedAt)))
    .orderBy(asc(cardAccounts.createdAt), asc(cardAccounts.id))
}

/** `update` is for changing the account; `share` is held by a checkout or a
 *  refund being written, so the two exclude each other. */
export async function findCardAccount(
  tx: Tx,
  orgId: string,
  id: string,
  lock?: 'update' | 'share',
): Promise<CardAccountRow | undefined> {
  const query = tx
    .select()
    .from(cardAccounts)
    .where(and(eq(cardAccounts.orgId, orgId), eq(cardAccounts.id, id), isNull(cardAccounts.deletedAt)))
    .limit(1)
  const [row] = await (lock ? query.for(lock) : query)
  return row
}

export async function insertCardAccount(tx: Tx, values: CardAccountInsert): Promise<CardAccountRow | undefined> {
  const [row] = await tx.insert(cardAccounts).values(values).returning()
  return row
}

export async function updateCardAccount(
  tx: Tx,
  orgId: string,
  id: string,
  patch: Partial<CardAccountInsert>,
): Promise<CardAccountRow | undefined> {
  const [row] = await tx
    .update(cardAccounts)
    .set(patch)
    .where(and(eq(cardAccounts.orgId, orgId), eq(cardAccounts.id, id), isNull(cardAccounts.deletedAt)))
    .returning()
  return row
}

/** The accounts that have a payment on record, whatever became of it. */
export async function accountsWithPayments(tx: Tx, orgId: string): Promise<Set<string>> {
  const rows = await tx
    .selectDistinct({ accountRef: gatewayPayments.accountRef })
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.orgId, orgId), isNotNull(gatewayPayments.accountRef)))
  return new Set(rows.map((row) => row.accountRef as string))
}

/* --------------------------------------------------------- branch links */

export function listBranches(tx: Tx, orgId: string) {
  return tx
    .select({ id: branches.id, name: branches.name, nameAr: branches.nameAr, accountId: branchCardAccounts.cardAccountId })
    .from(branches)
    .leftJoin(
      branchCardAccounts,
      and(eq(branchCardAccounts.orgId, branches.orgId), eq(branchCardAccounts.branchId, branches.id)),
    )
    .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .orderBy(asc(branches.name), asc(branches.id))
}

export async function findBranch(tx: Tx, orgId: string, branchId: string) {
  const [row] = await tx
    .select({ id: branches.id, name: branches.name })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), eq(branches.id, branchId), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

export async function findBranchLink(
  tx: Tx,
  orgId: string,
  branchId: string,
  lock?: 'update' | 'share',
): Promise<BranchLinkRow | undefined> {
  const query = tx
    .select()
    .from(branchCardAccounts)
    .where(and(eq(branchCardAccounts.orgId, orgId), eq(branchCardAccounts.branchId, branchId)))
    .limit(1)
  const [row] = await (lock ? query.for(lock) : query)
  return row
}

export async function isLinked(tx: Tx, orgId: string, accountId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: branchCardAccounts.id })
    .from(branchCardAccounts)
    .where(and(eq(branchCardAccounts.orgId, orgId), eq(branchCardAccounts.cardAccountId, accountId)))
    .limit(1)
  return row !== undefined
}

/** Writes a branch's link; `on conflict` so two owners' first clicks both land. */
export async function saveBranchLink(
  tx: Tx,
  link: { id: string; orgId: string; branchId: string; cardAccountId: string | null; userId: string },
): Promise<void> {
  await tx
    .insert(branchCardAccounts)
    .values({
      id: link.id,
      orgId: link.orgId,
      branchId: link.branchId,
      cardAccountId: link.cardAccountId,
      createdBy: link.userId,
      updatedBy: link.userId,
    })
    .onConflictDoUpdate({
      target: [branchCardAccounts.orgId, branchCardAccounts.branchId],
      set: { cardAccountId: link.cardAccountId, updatedBy: link.userId, updatedAt: new Date() },
    })
}

/** Takes every branch off an account; returns the branches it took off. */
export async function unlinkAccount(tx: Tx, orgId: string, accountId: string, userId: string): Promise<string[]> {
  const rows = await tx
    .update(branchCardAccounts)
    .set({ cardAccountId: null, updatedBy: userId, updatedAt: new Date() })
    .where(and(eq(branchCardAccounts.orgId, orgId), eq(branchCardAccounts.cardAccountId, accountId)))
    .returning({ branchId: branchCardAccounts.branchId })
  return rows.map((row) => row.branchId)
}

/* ------------------------------------------------------------- invoices */

const invoiceBranchColumns = {
  id: invoices.id,
  branchId: invoices.branchId,
  jobCardId: invoices.jobCardId,
  estimateId: invoices.estimateId,
  jobBranchId: jobCards.branchId,
  estimateBranchId: estimates.branchId,
}

const withSources = (tx: Tx) =>
  tx
    .select(invoiceBranchColumns)
    .from(invoices)
    .leftJoin(jobCards, and(eq(jobCards.orgId, invoices.orgId), eq(jobCards.id, invoices.jobCardId)))
    .leftJoin(estimates, and(eq(estimates.orgId, invoices.orgId), eq(estimates.id, invoices.estimateId)))

export type InvoiceBranchRow = Awaited<ReturnType<typeof findInvoiceBranch>>

/** An invoice's branch beside the branch of the work it bills. */
export async function findInvoiceBranch(tx: Tx, orgId: string, ref: string) {
  const [row] = await withSources(tx)
    .where(and(eq(invoices.orgId, orgId), isNull(invoices.deletedAt), or(eq(invoices.id, ref), eq(invoices.code, ref))))
    .limit(1)
  return row
}

/** The same for every invoice a customer still owes on. */
export function listOwedInvoiceBranches(tx: Tx, orgId: string, customerId: string) {
  return withSources(tx).where(
    and(
      eq(invoices.orgId, orgId),
      eq(invoices.customerId, customerId),
      isNull(invoices.deletedAt),
      isNotNull(invoices.issuedAt),
      ne(invoices.status, 'credited'),
      sql`${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas} > 0`,
    ),
  )
}

export async function vatNumberOf(tx: Tx, orgId: string): Promise<string | null> {
  const [row] = await tx
    .select({ vatNumber: organizations.vatNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return row?.vatNumber ?? null
}

/* ----------------------------------------------------- what is in play */

/** The newest readable payment of each account this workshop has taken money
 *  on: what new keys are tried against to learn which account they open. */
export async function paymentsToProbe(
  tx: Tx,
  orgId: string,
): Promise<{ accountRef: string; mode: string; providerRef: string }[]> {
  const rows = await tx
    .selectDistinctOn([gatewayPayments.accountRef], {
      accountRef: gatewayPayments.accountRef,
      mode: gatewayPayments.mode,
      providerRef: gatewayPayments.providerRef,
    })
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.provider, 'moyasar'),
        isNotNull(gatewayPayments.providerRef),
        isNotNull(gatewayPayments.accountRef),
      ),
    )
    .orderBy(gatewayPayments.accountRef, desc(gatewayPayments.createdAt))
  return rows.map((r) => ({ accountRef: r.accountRef as string, mode: r.mode, providerRef: r.providerRef as string }))
}

/** Whether the account's keys must stay those of the same Moyasar account: it
 *  has a payment Moyasar can be asked about (every refund hangs on one), one
 *  still open, or a card charge of the last week whose answer never came. */
export async function mustKeepAccount(
  tx: Tx,
  orgId: string,
  accountRef: string,
  chargeUnconfirmedSince: Date,
): Promise<boolean> {
  const [payment] = await tx
    .select({ id: gatewayPayments.id })
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.accountRef, accountRef),
        or(
          isNotNull(gatewayPayments.providerRef),
          eq(gatewayPayments.status, 'initiated'),
          and(
            inArray(gatewayPayments.status, ['cancelled', 'expired']),
            eq(gatewayPayments.mode, 'token'),
            gt(gatewayPayments.createdAt, chargeUnconfirmedSince),
          ),
        ),
      ),
    )
    .limit(1)
  return Boolean(payment)
}
