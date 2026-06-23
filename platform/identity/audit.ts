import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { identityAuditLog } from "../schema/identity";

type AuditEvent = typeof identityAuditLog.$inferInsert["event"];

export async function writeAuditLog(
  db: NodePgDatabase,
  event: AuditEvent,
  userId: string | null,
  actorUserId: string | null,
  detail: Record<string, unknown> | null,
  ip?: string,
  userAgent?: string,
): Promise<void> {
  await db.insert(identityAuditLog).values({
    userId,
    actorUserId,
    event,
    detail,
    ipAddress: ip ?? null,
    userAgent: userAgent ?? null,
  });
}
