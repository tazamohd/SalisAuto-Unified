import { eq, and, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  identitySessions,
  identityUsers,
  identityUserRoles,
  identityRoles,
  identityKyc,
  identitySalisLink,
} from "../schema/identity";
import type {
  Uuid,
  ClientId,
  UserKind,
  LoginResult,
  RefreshInput,
  RefreshResult,
  Principal,
} from "./types";
import { SessionError } from "./errors";
import { generateToken, hashToken } from "./crypto";
import { writeAuditLog } from "./audit";

const WEB_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MOBILE_REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

function sessionKindFromClient(clientId: string): "web_cookie" | "mobile_refresh" {
  if (clientId.startsWith("mobile")) return "mobile_refresh";
  return "web_cookie";
}

function sessionTtl(kind: "web_cookie" | "mobile_refresh"): number {
  return kind === "mobile_refresh" ? MOBILE_REFRESH_TTL_MS : WEB_SESSION_TTL_MS;
}

export interface CreateSessionOpts {
  userId: string;
  kind: UserKind;
  clientId: ClientId;
  ip?: string;
  userAgent?: string;
  deviceId?: string;
  twoFaSatisfied?: boolean;
}

export async function createSession(
  db: NodePgDatabase,
  opts: CreateSessionOpts,
): Promise<LoginResult> {
  const sessionKind = sessionKindFromClient(opts.clientId as string);
  const ttl = sessionTtl(sessionKind);
  const expiresAt = new Date(Date.now() + ttl);

  const token = generateToken();
  const tokenHashed = hashToken(token);

  const [session] = await db
    .insert(identitySessions)
    .values({
      userId: opts.userId,
      kind: sessionKind,
      tokenHash: tokenHashed,
      clientId: opts.clientId as string,
      deviceId: opts.deviceId ?? null,
      userAgent: opts.userAgent ?? null,
      ipAddress: opts.ip ?? null,
      twoFaSatisfiedAt: opts.twoFaSatisfied ? new Date() : null,
      expiresAt,
    })
    .returning({ id: identitySessions.id });

  await db
    .update(identityUsers)
    .set({ lastSeenAt: new Date() })
    .where(eq(identityUsers.id, opts.userId));

  return {
    userId: opts.userId as Uuid,
    kind: opts.kind,
    sessionId: session.id as Uuid,
    sessionToken: token,
    accessToken: sessionKind === "mobile_refresh" ? token : null,
    expiresAt,
    rehashed: false,
  };
}

export async function resolvePrincipal(
  db: NodePgDatabase,
  sessionToken: string,
  requireTwoFaWithin?: number,
): Promise<Principal> {
  const tokenHashed = hashToken(sessionToken);

  const [session] = await db
    .select()
    .from(identitySessions)
    .where(eq(identitySessions.tokenHash, tokenHashed))
    .limit(1);

  if (!session) throw new SessionError("missing");
  if (session.revokedAt) throw new SessionError("revoked");
  if (session.expiresAt < new Date()) throw new SessionError("expired");

  const idleDeadline = new Date(session.lastActiveAt.getTime() + IDLE_TIMEOUT_MS);
  if (idleDeadline < new Date()) throw new SessionError("expired");

  if (requireTwoFaWithin != null) {
    const window = requireTwoFaWithin * 1000;
    if (
      !session.twoFaSatisfiedAt ||
      Date.now() - session.twoFaSatisfiedAt.getTime() > window
    ) {
      throw new SessionError("twofa_stale");
    }
  }

  await db
    .update(identitySessions)
    .set({ lastActiveAt: new Date() })
    .where(eq(identitySessions.id, session.id));

  const [user] = await db
    .select({ kind: identityUsers.kind })
    .from(identityUsers)
    .where(eq(identityUsers.id, session.userId))
    .limit(1);

  const roleRows = await db
    .select({ slug: identityRoles.slug })
    .from(identityUserRoles)
    .innerJoin(identityRoles, eq(identityUserRoles.roleId, identityRoles.id))
    .where(
      and(
        eq(identityUserRoles.userId, session.userId),
        sql`(${identityUserRoles.expiresAt} IS NULL OR ${identityUserRoles.expiresAt} > NOW())`,
      ),
    );

  const [kyc] = await db
    .select({ tier: identityKyc.tier })
    .from(identityKyc)
    .where(eq(identityKyc.userId, session.userId))
    .limit(1);

  const [salisLink] = await db
    .select({ salisGarageId: identitySalisLink.salisGarageId })
    .from(identitySalisLink)
    .where(eq(identitySalisLink.identityUserId, session.userId))
    .limit(1);

  const twoFaFresh =
    requireTwoFaWithin != null
      ? !!session.twoFaSatisfiedAt &&
        Date.now() - session.twoFaSatisfiedAt.getTime() <= requireTwoFaWithin * 1000
      : !!session.twoFaSatisfiedAt;

  return {
    userId: session.userId as Uuid,
    kind: (user?.kind ?? "consumer") as UserKind,
    sessionId: session.id as Uuid,
    roles: roleRows.map((r) => r.slug),
    kycTier: (kyc?.tier as Principal["kycTier"]) ?? "none",
    twoFaFresh,
    salisGarageId: salisLink?.salisGarageId ?? undefined,
  };
}

export async function refresh(
  db: NodePgDatabase,
  input: RefreshInput,
): Promise<RefreshResult> {
  const oldHash = hashToken(input.refreshToken);

  const [session] = await db
    .select()
    .from(identitySessions)
    .where(eq(identitySessions.tokenHash, oldHash))
    .limit(1);

  if (!session) throw new SessionError("missing");
  if (session.revokedAt) throw new SessionError("revoked");
  if (session.expiresAt < new Date()) throw new SessionError("absolute_expired");
  if (session.kind !== "mobile_refresh") throw new SessionError("missing");

  await db
    .update(identitySessions)
    .set({ revokedAt: new Date(), revokedReason: "token_rotation" })
    .where(eq(identitySessions.id, session.id));

  const newToken = generateToken();
  const newHash = hashToken(newToken);
  const expiresAt = new Date(Date.now() + MOBILE_REFRESH_TTL_MS);

  await db.insert(identitySessions).values({
    userId: session.userId,
    kind: "mobile_refresh",
    tokenHash: newHash,
    clientId: session.clientId,
    deviceId: session.deviceId,
    userAgent: input.userAgent ?? session.userAgent,
    ipAddress: input.ip ?? session.ipAddress,
    twoFaSatisfiedAt: session.twoFaSatisfiedAt,
    expiresAt,
  });

  return {
    accessToken: newToken,
    refreshToken: newToken,
    expiresAt,
  };
}

export async function logout(
  db: NodePgDatabase,
  sessionToken: string,
): Promise<void> {
  const tokenHashed = hashToken(sessionToken);

  await db
    .update(identitySessions)
    .set({ revokedAt: new Date(), revokedReason: "logout" })
    .where(
      and(
        eq(identitySessions.tokenHash, tokenHashed),
        isNull(identitySessions.revokedAt),
      ),
    );
}

export async function revokeAllSessions(
  db: NodePgDatabase,
  userId: string,
  reason: string,
): Promise<number> {
  const result = await db
    .update(identitySessions)
    .set({ revokedAt: new Date(), revokedReason: reason })
    .where(
      and(
        eq(identitySessions.userId, userId),
        isNull(identitySessions.revokedAt),
      ),
    )
    .returning({ id: identitySessions.id });

  await writeAuditLog(db, "session_revoked", userId, userId, {
    reason,
    count: result.length,
  });

  return result.length;
}
