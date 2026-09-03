import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  walletAccounts,
  walletJournalLines,
  walletReconciliations,
} from "../schema/wallet";
import type { Uuid, ReconcileResult } from "./types";
import { freezeAccount } from "./accounts";

interface ReconcileOptions {
  accountIds?: readonly Uuid[];
  dryRun?: boolean;
}

export async function reconcileAccounts(
  db: NodePgDatabase,
  options: ReconcileOptions = {},
): Promise<readonly ReconcileResult[]> {
  const runId = crypto.randomUUID();
  const results: ReconcileResult[] = [];

  const accountFilter = options.accountIds?.length
    ? sql`${walletAccounts.id} IN ${options.accountIds}`
    : sql`true`;

  const accounts = await db
    .select({
      id: walletAccounts.id,
      balanceCached: walletAccounts.balanceCached,
      currency: walletAccounts.currency,
      frozenAt: walletAccounts.frozenAt,
    })
    .from(walletAccounts)
    .where(accountFilter);

  for (const account of accounts) {
    const [derived] = await db
      .select({
        balance: sql<string>`
          COALESCE(
            SUM(
              CASE WHEN ${walletJournalLines.direction} = 'debit'
                   THEN ${walletJournalLines.amountMinor}
                   ELSE -${walletJournalLines.amountMinor}
              END
            ),
            0
          )
        `,
      })
      .from(walletJournalLines)
      .where(eq(walletJournalLines.accountId, account.id));

    const derivedBalance = BigInt(derived?.balance ?? "0");
    const cachedBalance = BigInt(account.balanceCached?.toString() ?? "0");
    const delta = derivedBalance - cachedBalance;

    let status: "ok" | "drift" | "frozen";
    if (account.frozenAt) {
      status = "frozen";
    } else if (delta !== 0n) {
      status = "drift";
    } else {
      status = "ok";
    }

    if (!options.dryRun) {
      await db.insert(walletReconciliations).values({
        accountId: account.id,
        runId,
        derivedBalance: derivedBalance.toString(),
        cachedBalance: cachedBalance.toString(),
        delta: delta.toString(),
        status,
      });

      if (status === "drift") {
        await db
          .update(walletAccounts)
          .set({
            balanceCached: derivedBalance.toString(),
            updatedAt: new Date(),
          })
          .where(eq(walletAccounts.id, account.id));

        await freezeAccount(db, account.id, "reconciliation_drift");
      }
    }

    results.push({
      accountId: account.id as Uuid,
      cachedBalance,
      derivedBalance,
      delta,
      status,
    });
  }

  return results;
}
