import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { walletExternalMovements } from "../../schema/wallet";
import type {
  Uuid,
  RecordExternalMovementInput,
  RecordExternalMovementResult,
} from "../types";
import { scrubRailPayload } from "./scrub";
import { WalletError } from "../errors";

export async function recordExternalMovement(
  db: NodePgDatabase,
  input: RecordExternalMovementInput,
): Promise<RecordExternalMovementResult> {
  const scrubbedPayload = input.railPayload
    ? scrubRailPayload(input.railPayload)
    : null;

  const [existing] = await db
    .select({ id: walletExternalMovements.id })
    .from(walletExternalMovements)
    .where(
      eq(walletExternalMovements.externalRefId, input.externalRefId),
    )
    .limit(1);

  if (existing) {
    return { externalMovementId: existing.id as Uuid };
  }

  const [row] = await db
    .insert(walletExternalMovements)
    .values({
      rail: input.rail,
      railOp: input.railOp,
      externalRefId: input.externalRefId,
      walletTxId: input.walletTxId,
      amountMinor: input.amountMinor.toString(),
      currency: input.currency,
      railStatus: input.railStatus,
      railPayload: scrubbedPayload,
      occurredAt: input.occurredAt,
    })
    .returning({ id: walletExternalMovements.id });

  if (!row) {
    throw new WalletError(
      "WALLET_EXTERNAL_INSERT_FAILED",
      "Failed to insert external movement",
      500,
    );
  }

  return { externalMovementId: row.id as Uuid };
}
