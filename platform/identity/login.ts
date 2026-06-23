import { eq, and, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  identityUsers,
  identityCredentials,
} from "../schema/identity";
import type {
  Email,
  LoginInput,
  LoginResult,
  Uuid,
  ClientId,
} from "./types";
import {
  InvalidCredentialsError,
  TwoFactorRequiredError,
} from "./errors";
import { verifyPassword, isBcryptHash, hashPassword, generateToken, hashToken } from "./crypto";
import { createSession } from "./sessions";
import { writeAuditLog } from "./audit";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export async function login(
  db: NodePgDatabase,
  input: LoginInput,
): Promise<LoginResult> {
  const normalizedEmail = input.email
    ? (input.email.toLowerCase().normalize("NFKC") as Email)
    : undefined;

  const [user] = normalizedEmail
    ? await db
        .select()
        .from(identityUsers)
        .where(
          and(
            eq(identityUsers.email, normalizedEmail),
            isNull(identityUsers.deletedAt),
          ),
        )
        .limit(1)
    : input.phone
      ? await db
          .select()
          .from(identityUsers)
          .where(
            and(
              eq(identityUsers.phoneE164, input.phone),
              isNull(identityUsers.deletedAt),
            ),
          )
          .limit(1)
      : [];

  if (!user) {
    await writeAuditLog(db, "login_failure", null, null, {
      reason: "user_not_found",
      identifier: normalizedEmail ?? input.phone ?? "none",
    }, input.ip, input.userAgent);
    throw new InvalidCredentialsError();
  }

  if (user.status !== "active" && user.status !== "pending") {
    await writeAuditLog(db, "login_failure", user.id, user.id, {
      reason: "account_not_active",
      status: user.status,
    }, input.ip, input.userAgent);
    throw new InvalidCredentialsError();
  }

  const [credential] = await db
    .select()
    .from(identityCredentials)
    .where(
      and(
        eq(identityCredentials.userId, user.id),
        eq(identityCredentials.kind, "password"),
        isNull(identityCredentials.revokedAt),
      ),
    )
    .limit(1);

  if (!credential) {
    await writeAuditLog(db, "login_failure", user.id, user.id, {
      reason: "no_password_credential",
    }, input.ip, input.userAgent);
    throw new InvalidCredentialsError();
  }

  const valid = await verifyPassword(input.password, credential.secret);
  if (!valid) {
    await writeAuditLog(db, "login_failure", user.id, user.id, {
      reason: "wrong_password",
    }, input.ip, input.userAgent);
    throw new InvalidCredentialsError();
  }

  let rehashed = false;
  let activeCredentialId = credential.id;
  if (isBcryptHash(credential.secret)) {
    const newHash = await hashPassword(input.password);
    await db
      .update(identityCredentials)
      .set({ revokedAt: new Date(), revokedReason: "bcrypt_rehash" })
      .where(eq(identityCredentials.id, credential.id));

    const [newCred] = await db.insert(identityCredentials).values({
      userId: user.id,
      kind: "password",
      secret: newHash,
    }).returning({ id: identityCredentials.id });
    activeCredentialId = newCred.id;
    rehashed = true;
  }

  await db
    .update(identityCredentials)
    .set({ lastUsedAt: new Date() })
    .where(eq(identityCredentials.id, activeCredentialId));

  const [totpCredential] = await db
    .select({ id: identityCredentials.id })
    .from(identityCredentials)
    .where(
      and(
        eq(identityCredentials.userId, user.id),
        eq(identityCredentials.kind, "totp"),
        isNull(identityCredentials.revokedAt),
      ),
    )
    .limit(1);

  if (totpCredential) {
    const challengeToken = generateToken();
    const challengeHash = hashToken(challengeToken);
    const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);

    await db
      .update(identityUsers)
      .set({
        metadata: {
          ...(user.metadata as Record<string, unknown> | null),
          twofa_challenge_hash: challengeHash,
          twofa_challenge_expires: expiresAt.toISOString(),
          twofa_challenge_client_id: input.clientId,
          twofa_challenge_ip: input.ip ?? null,
          twofa_challenge_ua: input.userAgent ?? null,
          twofa_challenge_device: input.deviceId ?? null,
          twofa_challenge_rehashed: rehashed,
        },
        updatedAt: new Date(),
      })
      .where(eq(identityUsers.id, user.id));

    throw new TwoFactorRequiredError(challengeToken);
  }

  await writeAuditLog(db, "login_success", user.id, user.id, {
    rehashed,
    clientId: input.clientId,
  }, input.ip, input.userAgent);

  const result = await createSession(db, {
    userId: user.id,
    kind: user.kind as LoginResult["kind"],
    clientId: input.clientId,
    ip: input.ip,
    userAgent: input.userAgent,
    deviceId: input.deviceId,
  });

  return { ...result, rehashed };
}
