import { eq, and, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as OTPAuth from "otpauth";
import {
  identityUsers,
  identityCredentials,
} from "../schema/identity";
import type {
  Uuid,
  ClientId,
  VerifyTwoFactorInput,
  EnrollTwoFactorResult,
  LoginResult,
} from "./types";
import {
  InvalidTwoFactorError,
  SessionError,
  UserNotFoundError,
} from "./errors";
import { hashPassword, hashToken, generateRecoveryCodes } from "./crypto";
import { createSession } from "./sessions";
import { writeAuditLog } from "./audit";

const TOTP_ISSUER = "SALIS";
const TOTP_PERIOD = 30;
const TOTP_DIGITS = 6;

export async function enrollTwoFactor(
  db: NodePgDatabase,
  userId: string,
): Promise<EnrollTwoFactorResult> {
  const [user] = await db
    .select({ id: identityUsers.id, email: identityUsers.email })
    .from(identityUsers)
    .where(
      and(eq(identityUsers.id, userId), isNull(identityUsers.deletedAt)),
    )
    .limit(1);

  if (!user) throw new UserNotFoundError(userId);

  const [existing] = await db
    .select({ id: identityCredentials.id })
    .from(identityCredentials)
    .where(
      and(
        eq(identityCredentials.userId, userId),
        eq(identityCredentials.kind, "totp"),
        isNull(identityCredentials.revokedAt),
      ),
    )
    .limit(1);

  if (existing) {
    await db
      .update(identityCredentials)
      .set({ revokedAt: new Date(), revokedReason: "totp_re_enrollment" })
      .where(eq(identityCredentials.id, existing.id));
  }

  const totp = new OTPAuth.TOTP({
    issuer: TOTP_ISSUER,
    label: user.email ?? userId,
    algorithm: "SHA1",
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
  });

  await db.insert(identityCredentials).values({
    userId,
    kind: "totp",
    secret: totp.secret.base32,
    expiresAt: null,
  });

  const recoveryCodes = generateRecoveryCodes();
  for (const code of recoveryCodes) {
    const codeHash = await hashPassword(code);
    await db.insert(identityCredentials).values({
      userId,
      kind: "recovery_code",
      secret: codeHash,
    });
  }

  return {
    otpauthUri: totp.toString(),
    recoveryCodes,
  };
}

export async function confirmTwoFactor(
  db: NodePgDatabase,
  userId: string,
  code: string,
): Promise<void> {
  const [credential] = await db
    .select()
    .from(identityCredentials)
    .where(
      and(
        eq(identityCredentials.userId, userId),
        eq(identityCredentials.kind, "totp"),
        isNull(identityCredentials.revokedAt),
      ),
    )
    .limit(1);

  if (!credential) throw new InvalidTwoFactorError();

  const totp = new OTPAuth.TOTP({
    issuer: TOTP_ISSUER,
    label: userId,
    algorithm: "SHA1",
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    secret: OTPAuth.Secret.fromBase32(credential.secret),
  });

  const delta = totp.validate({ token: code, window: 1 });
  if (delta === null) throw new InvalidTwoFactorError();

  await db
    .update(identityCredentials)
    .set({ lastUsedAt: new Date(), updatedAt: new Date() })
    .where(eq(identityCredentials.id, credential.id));

  await writeAuditLog(db, "totp_enabled", userId, userId, null);
}

export async function verifyTwoFactor(
  db: NodePgDatabase,
  input: VerifyTwoFactorInput,
): Promise<LoginResult> {
  const challengeHash = hashToken(input.challengeToken);

  const [user] = await db
    .select()
    .from(identityUsers)
    .where(
      and(
        sql`${identityUsers.metadata}->>'twofa_challenge_hash' = ${challengeHash}`,
        isNull(identityUsers.deletedAt),
      ),
    )
    .limit(1);

  if (!user) throw new InvalidTwoFactorError();

  const meta = user.metadata as Record<string, unknown>;
  const expiresAt = new Date(meta.twofa_challenge_expires as string);
  if (expiresAt < new Date()) {
    throw new SessionError("expired");
  }

  const [totpCred] = await db
    .select()
    .from(identityCredentials)
    .where(
      and(
        eq(identityCredentials.userId, user.id),
        eq(identityCredentials.kind, "totp"),
        isNull(identityCredentials.revokedAt),
      ),
    )
    .limit(1);

  let verified = false;

  if (totpCred && input.code.length === TOTP_DIGITS) {
    const totp = new OTPAuth.TOTP({
      issuer: TOTP_ISSUER,
      label: user.id,
      algorithm: "SHA1",
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD,
      secret: OTPAuth.Secret.fromBase32(totpCred.secret),
    });
    const delta = totp.validate({ token: input.code, window: 1 });
    if (delta !== null) verified = true;
  }

  if (!verified) {
    const recoveryCreds = await db
      .select()
      .from(identityCredentials)
      .where(
        and(
          eq(identityCredentials.userId, user.id),
          eq(identityCredentials.kind, "recovery_code"),
          isNull(identityCredentials.revokedAt),
        ),
      );

    for (const rc of recoveryCreds) {
      const { verify } = await import("argon2");
      const match = await verify(rc.secret, input.code);
      if (match) {
        await db
          .update(identityCredentials)
          .set({ revokedAt: new Date(), revokedReason: "used" })
          .where(eq(identityCredentials.id, rc.id));
        verified = true;
        break;
      }
    }
  }

  if (!verified) throw new InvalidTwoFactorError();

  const metaRaw = user.metadata as Record<string, unknown>;
  const cleanedMeta: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metaRaw)) {
    if (!key.startsWith("twofa_challenge_")) {
      cleanedMeta[key] = value;
    }
  }

  const rehashed = !!(meta.twofa_challenge_rehashed);

  await db
    .update(identityUsers)
    .set({
      metadata: cleanedMeta,
      updatedAt: new Date(),
    })
    .where(eq(identityUsers.id, user.id));

  await writeAuditLog(db, "login_success", user.id, user.id, {
    twofa: true,
    clientId: input.clientId,
  }, input.ip, input.userAgent);

  const result = await createSession(db, {
    userId: user.id,
    kind: user.kind as LoginResult["kind"],
    clientId: input.clientId,
    ip: input.ip,
    userAgent: input.userAgent,
    deviceId: input.deviceId,
    twoFaSatisfied: true,
  });

  return { ...result, rehashed };
}
