/** Gate pass: every query behind issuing a pass and spending it at the gate.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The single-use guard —
 *  the conditional `UPDATE ... WHERE status = 'issued'` — is written here
 *  exactly as the route took it; deciding what a missing row means is the
 *  service's job.
 */
import { and, eq, gt, isNull } from 'drizzle-orm'
import { gatePasses } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type GatePassRow = typeof gatePasses.$inferSelect

/** The job card's unspent pass — issued, not yet expired at `now`. */
export async function findUnspentPass(tx: Tx, jobCardId: string, now: Date): Promise<GatePassRow | undefined> {
  const existing = await tx
    .select()
    .from(gatePasses)
    .where(
      and(
        eq(gatePasses.jobCardId, jobCardId),
        eq(gatePasses.status, 'issued'),
        gt(gatePasses.expiresAt, now),
        isNull(gatePasses.deletedAt),
      ),
    )
    .limit(1)
  return existing[0]
}

export async function insertPass(tx: Tx, values: typeof gatePasses.$inferInsert): Promise<GatePassRow | undefined> {
  const [row] = await tx.insert(gatePasses).values(values).returning()
  return row
}

/** The live pass with this code, under the caller's own RLS. */
export async function findPassByCode(tx: Tx, code: string): Promise<GatePassRow | undefined> {
  const [row] = await tx
    .select()
    .from(gatePasses)
    .where(and(eq(gatePasses.code, code), isNull(gatePasses.deletedAt)))
    .limit(1)
  return row
}

/** Spends the pass: one conditional `UPDATE ... WHERE status = 'issued'`.
 *  No row back means somebody else spent it first. */
export async function spendPass(
  tx: Tx,
  id: string,
  usedBy: string,
  usedAt: Date,
): Promise<GatePassRow | undefined> {
  const [spent] = await tx
    .update(gatePasses)
    .set({ status: 'used', usedAt, usedBy })
    .where(and(eq(gatePasses.id, id), eq(gatePasses.status, 'issued'), isNull(gatePasses.deletedAt)))
    .returning()
  return spent
}
