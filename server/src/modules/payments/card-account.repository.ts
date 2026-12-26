/** Queries for a workshop's card-gateway account: its `card_gateway` row in
 *  `integrations`, its VAT number, and what is still in play on its keys.
 *  Every query names the organization: RLS narrows a tenant, but not the
 *  platform scope. */
import { and, desc, eq, gt, inArray, isNotNull, isNull, or } from 'drizzle-orm'
import { gatewayPayments, gatewayRefunds, integrations, organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export const CARD_GATEWAY_KEY = 'card_gateway'

export type CardAccountRow = typeof integrations.$inferSelect
export type CardAccountPatch = Partial<typeof integrations.$inferInsert>

const theRow = (orgId: string) =>
  and(eq(integrations.orgId, orgId), eq(integrations.providerKey, CARD_GATEWAY_KEY), isNull(integrations.deletedAt))

/** `update` is for changing the keys or the switch; `share` is held by a
 *  checkout being opened, so the two exclude each other. */
export async function findCardAccount(
  tx: Tx,
  orgId: string,
  lock?: 'update' | 'share',
): Promise<CardAccountRow | undefined> {
  const query = tx.select().from(integrations).where(theRow(orgId)).limit(1)
  const [row] = await (lock ? query.for(lock) : query)
  return row
}

export async function updateCardAccount(tx: Tx, orgId: string, patch: CardAccountPatch): Promise<void> {
  await tx.update(integrations).set(patch).where(theRow(orgId))
}

export async function vatNumberOf(tx: Tx, orgId: string): Promise<string | null> {
  const [row] = await tx
    .select({ vatNumber: organizations.vatNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return row?.vatNumber ?? null
}

/** The newest readable payment of each account this workshop has taken money
 *  on: what new keys are tried against. */
export async function paymentsToProbe(
  tx: Tx,
  orgId: string,
): Promise<{ accountRef: string; mode: string; providerRef: string }[]> {
  const rows = await tx
    .selectDistinctOn([gatewayPayments.accountRef], {
      accountRef: gatewayPayments.accountRef,
      mode: gatewayPayments.mode,
      providerRef: gatewayPayments.providerRef,
      createdAt: gatewayPayments.createdAt,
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
  return rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5)
    .map((r) => ({ accountRef: r.accountRef as string, mode: r.mode, providerRef: r.providerRef as string }))
}

/** Whether anything still needs this account's keys (a payment of any other
 *  account cannot be read with them, so it does not hold them): an open or unapplied
 *  payment, a cancelled page that can still be paid, a card
 *  charge that was never confirmed, or an unsettled refund. */
export async function hasMoneyInPlay(
  tx: Tx,
  orgId: string,
  accountRef: string,
  since: { pagePayable: Date; chargeUnconfirmed: Date },
): Promise<boolean> {
  const [open] = await tx
    .select({ id: gatewayPayments.id })
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.provider, 'moyasar'),
        eq(gatewayPayments.accountRef, accountRef),
        or(
          inArray(gatewayPayments.status, ['initiated', 'unapplied']),
          and(
            eq(gatewayPayments.status, 'cancelled'),
            isNotNull(gatewayPayments.providerRef),
            gt(gatewayPayments.createdAt, since.pagePayable),
          ),
          and(
            inArray(gatewayPayments.status, ['cancelled', 'expired']),
            eq(gatewayPayments.mode, 'token'),
            isNull(gatewayPayments.providerRef),
            gt(gatewayPayments.createdAt, since.chargeUnconfirmed),
          ),
        ),
      ),
    )
    .limit(1)
  if (open) return true
  const [refund] = await tx
    .select({ id: gatewayRefunds.id })
    .from(gatewayRefunds)
    .innerJoin(
      gatewayPayments,
      and(eq(gatewayPayments.id, gatewayRefunds.gatewayPaymentId), eq(gatewayPayments.orgId, gatewayRefunds.orgId)),
    )
    .where(
      and(
        eq(gatewayRefunds.orgId, orgId),
        eq(gatewayRefunds.status, 'processing'),
        eq(gatewayPayments.provider, 'moyasar'),
        eq(gatewayPayments.accountRef, accountRef),
      ),
    )
    .limit(1)
  return Boolean(refund)
}
