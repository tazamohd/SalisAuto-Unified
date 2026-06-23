import { eq, and, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { walletHolds } from "../schema/wallet";
import type { Uuid } from "./types";

interface SweeperResult {
  expired: number;
  holdIds: readonly string[];
}

export async function sweepExpiredHolds(
  db: NodePgDatabase,
  now: Date = new Date(),
): Promise<SweeperResult> {
  const expired = await db
    .select({ id: walletHolds.id })
    .from(walletHolds)
    .where(
      and(
        eq(walletHolds.status, "active"),
        lte(walletHolds.expiresAt, now),
      ),
    );

  const holdIds: string[] = [];

  for (const hold of expired) {
    await db
      .update(walletHolds)
      .set({
        status: "expired",
        updatedAt: now,
      })
      .where(
        and(
          eq(walletHolds.id, hold.id),
          eq(walletHolds.status, "active"),
        ),
      );
    holdIds.push(hold.id);
  }

  return { expired: holdIds.length, holdIds };
}
