import { eq, and, lte } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { walletHolds, walletAccounts } from "../schema/wallet";
import type { Uuid, IdempotencyKey, CurrencyCode } from "./types";
import { releaseHold } from "./holds";

interface SweeperResult {
  expired: number;
  holdIds: readonly string[];
  errors: readonly { holdId: string; error: string }[];
}

export async function sweepExpiredHolds(
  db: NodePgDatabase,
  now: Date = new Date(),
): Promise<SweeperResult> {
  const expiredHolds = await db
    .select({
      id: walletHolds.id,
      userId: walletHolds.userId,
      accountId: walletHolds.accountId,
      amountMinor: walletHolds.amountMinor,
      currency: walletHolds.currency,
      authorizeTxId: walletHolds.authorizeTxId,
    })
    .from(walletHolds)
    .where(
      and(
        eq(walletHolds.status, "active"),
        lte(walletHolds.expiresAt, now),
      ),
    );

  const holdIds: string[] = [];
  const errors: { holdId: string; error: string }[] = [];

  for (const hold of expiredHolds) {
    try {
      await releaseHold(db, {
        holdId: hold.id as Uuid,
        reason: "auto_expired",
        idempotencyKey: `sweep:${hold.id}` as IdempotencyKey,
      });
      holdIds.push(hold.id);
    } catch (err: unknown) {
      errors.push({
        holdId: hold.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { expired: holdIds.length, holdIds, errors };
}
