import { eq, and, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  identityUsers,
  identityKyc,
  identityCredentials,
} from "../schema/identity";
import type { User, Uuid } from "./types";
import { UserNotFoundError } from "./errors";
import { revokeAllSessions } from "./sessions";
import { writeAuditLog } from "./audit";

export async function getUser(
  db: NodePgDatabase,
  userId: string,
): Promise<User | null> {
  const [user] = await db
    .select()
    .from(identityUsers)
    .where(
      and(
        eq(identityUsers.id, userId),
        isNull(identityUsers.deletedAt),
      ),
    )
    .limit(1);

  return user ?? null;
}

export async function deleteUser(
  db: NodePgDatabase,
  userId: string,
  actorUserId: string,
): Promise<void> {
  const [user] = await db
    .select({ id: identityUsers.id, email: identityUsers.email, phoneE164: identityUsers.phoneE164 })
    .from(identityUsers)
    .where(
      and(
        eq(identityUsers.id, userId),
        isNull(identityUsers.deletedAt),
      ),
    )
    .limit(1);

  if (!user) throw new UserNotFoundError(userId);

  await writeAuditLog(db, "user_deleted", userId, actorUserId, {
    email_hash: user.email ? Buffer.from(user.email).toString("base64") : null,
    phone_hash: user.phoneE164 ? Buffer.from(user.phoneE164).toString("base64") : null,
  });

  await revokeAllSessions(db, userId, "user_deleted");

  await db
    .update(identityKyc)
    .set({
      nationalIdCipher: null,
      ibanCipher: null,
      updatedAt: new Date(),
    })
    .where(eq(identityKyc.userId, userId));

  await db
    .update(identityCredentials)
    .set({ revokedAt: new Date(), revokedReason: "user_deleted" })
    .where(
      and(
        eq(identityCredentials.userId, userId),
        isNull(identityCredentials.revokedAt),
      ),
    );

  await db
    .update(identityUsers)
    .set({
      status: "deleted",
      email: null,
      phoneE164: null,
      username: null,
      deletedAt: new Date(),
      updatedAt: new Date(),
      metadata: null,
    })
    .where(eq(identityUsers.id, userId));
}
