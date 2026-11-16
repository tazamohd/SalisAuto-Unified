import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ulid } from "ulid";
import { createHash, randomInt } from "node:crypto";
import type { Principal } from "@salis/shared";
import { homeForRole, normalizePhone, resolveRole, roleMeta } from "@salis/shared";
import { prismaSystem } from "../db/prisma.js";
import { HttpError, badRequest, forbidden, handler, notFound, unauthorized } from "../http/errors.js";
import { requireAuth } from "../auth/middleware.js";
import {
  hashToken,
  newRefreshToken,
  refreshExpiry,
  signAccessToken,
} from "../auth/tokens.js";
import { generateSecret, otpauthUri, verifyTotp } from "./../auth/totp.js";
import { logger } from "../logger.js";

export const authRouter = Router();

/** Login throttling: handoff/README.md §Business rules. */
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 30;

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function principalOf(user: {
  id: string;
  role: string;
  orgId: string | null;
  branchId: string | null;
  name: string;
  email: string;
}): Principal {
  const role = resolveRole(user.role);
  return {
    sub: user.id,
    role,
    orgId: user.orgId ?? "",
    branchId: user.branchId,
    scope: roleMeta(role).scope,
    name: user.name,
    email: user.email,
  };
}

async function issueSession(
  userId: string,
  principal: Principal,
  meta: { ip?: string; userAgent?: string }
) {
  const refresh = newRefreshToken();
  await prismaSystem.userSession.create({
    data: {
      id: refresh.id,
      userId,
      refreshTokenHash: refresh.hash,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      expiresAt: refreshExpiry(),
    },
  });
  return { accessToken: signAccessToken(principal), refreshToken: refresh.token };
}

authRouter.post(
  "/login",
  handler(async (req, res) => {
    const { email, password } = credentials.parse(req.body);

    const user = await prismaSystem.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    // Same response whether the address is unknown or the password is wrong —
    // otherwise the endpoint enumerates accounts.
    const invalid = unauthorized("Email or password is incorrect");

    if (!user || user.deletedAt) {
      // Spend comparable time so timing does not leak existence either.
      await bcrypt.compare(password, "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
      throw invalid;
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw forbidden(
        `Account locked after ${MAX_FAILED_LOGINS} failed attempts. Try again after ${user.lockedUntil.toISOString()}`
      );
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const failed = user.failedLogins + 1;
      await prismaSystem.user.update({
        where: { id: user.id },
        data: {
          failedLogins: failed,
          lockedUntil:
            failed >= MAX_FAILED_LOGINS
              ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000)
              : null,
          ...(failed >= MAX_FAILED_LOGINS ? { status: "locked" as const } : {}),
        },
      });
      throw invalid;
    }

    if (user.status === "pending") {
      throw forbidden("Account is not verified yet. Complete OTP verification first.");
    }
    if (user.status === "suspended") throw forbidden("Account suspended");

    await prismaSystem.user.update({
      where: { id: user.id },
      data: {
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        ...(user.status === "locked" ? { status: "active" as const } : {}),
      },
    });

    const principal = principalOf(user);
    const tokens = await issueSession(user.id, principal, {
      ip: req.ip,
      userAgent: req.get("user-agent") ?? undefined,
    });

    // Audit every login (handoff/README.md §Business rules).
    await prismaSystem.auditLog.create({
      data: {
        id: ulid(),
        orgId: user.orgId,
        actorId: user.id,
        actorRole: user.role,
        action: "login",
        entity: "user",
        entityId: user.id,
        ip: req.ip ?? null,
        userAgent: req.get("user-agent") ?? null,
      },
    });

    res.json({
      ...tokens,
      user: principal,
      /** Where the UI should land this role (handoff/README.md §4). */
      home: homeForRole(principal.role),
    });
  })
);

authRouter.post(
  "/refresh",
  handler(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    const hash = hashToken(refreshToken);

    const session = await prismaSystem.userSession.findUnique({
      where: { refreshTokenHash: hash },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) throw unauthorized("Refresh token expired");

    if (session.revokedAt) {
      // A revoked token being presented again means it was stolen and replayed.
      // Kill the whole family rather than just refusing this one.
      await prismaSystem.userSession.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      logger.warn({ userId: session.userId }, "refresh token replay — all sessions revoked");
      throw unauthorized("Session revoked");
    }

    const principal = principalOf(session.user);
    const next = newRefreshToken();

    // Rotate: the presented token dies as the new one is created.
    await prismaSystem.$transaction([
      prismaSystem.userSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date(), replacedById: next.id },
      }),
      prismaSystem.userSession.create({
        data: {
          id: next.id,
          userId: session.userId,
          refreshTokenHash: next.hash,
          ip: req.ip ?? null,
          userAgent: req.get("user-agent") ?? null,
          expiresAt: refreshExpiry(),
        },
      }),
    ]);

    res.json({ accessToken: signAccessToken(principal), refreshToken: next.token });
  })
);

authRouter.post(
  "/logout",
  handler(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().optional() }).parse(req.body ?? {});
    if (refreshToken) {
      await prismaSystem.userSession.updateMany({
        where: { refreshTokenHash: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.status(204).end();
  })
);

authRouter.get(
  "/me",
  requireAuth,
  handler(async (req, res) => {
    const user = await prismaSystem.user.findUnique({
      where: { id: req.principal!.sub },
      include: { org: { select: { id: true, name: true, nameAr: true, planId: true } } },
    });
    if (!user) throw notFound("User");
    const meta = roleMeta(req.principal!.role);
    res.json({
      user: principalOf(user),
      org: user.org,
      locale: user.locale,
      theme: user.theme,
      hijriDates: user.hijriDates,
      entitlements: {
        scope: meta.scope,
        approvalLimitSar: meta.limit,
        roleLabel: meta.label,
        roleLabelAr: meta.ar,
      },
    });
  })
);

/* ------------------------------------------------------------------ *
 * Password recovery
 * ------------------------------------------------------------------ */

authRouter.post(
  "/forgot-password",
  handler(async (req, res) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await prismaSystem.user.findUnique({ where: { email: email.toLowerCase() } });

    if (user) {
      const token = `${ulid()}.${randomInt(1e9)}`;
      await prismaSystem.passwordReset.create({
        data: {
          id: ulid(),
          userId: user.id,
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 60 * 60_000),
        },
      });
      // TODO(delivery): hand `token` to the email provider. Logged in dev only.
      logger.debug({ email, token }, "password reset token issued");
    }

    // Always 202, so the endpoint does not reveal which addresses exist.
    res.status(202).json({ status: "sent" });
  })
);

authRouter.post(
  "/reset-password",
  handler(async (req, res) => {
    const { token, password } = z
      .object({ token: z.string().min(1), password: z.string().min(10) })
      .parse(req.body);

    const reset = await prismaSystem.passwordReset.findUnique({
      where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      throw badRequest("Reset link is invalid or has expired");
    }

    await prismaSystem.$transaction([
      prismaSystem.user.update({
        where: { id: reset.userId },
        data: {
          passwordHash: await bcrypt.hash(password, 12),
          failedLogins: 0,
          lockedUntil: null,
          status: "active",
        },
      }),
      prismaSystem.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      // Changing a password invalidates every existing session.
      prismaSystem.userSession.updateMany({
        where: { userId: reset.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    res.json({ status: "reset" });
  })
);

/* ------------------------------------------------------------------ *
 * OTP
 * ------------------------------------------------------------------ */

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60_000;

export async function issueOtp(destination: string, purpose: string, channel = "sms") {
  const recent = await prismaSystem.otpChallenge.findFirst({
    where: { destination, purpose, createdAt: { gt: new Date(Date.now() - OTP_RESEND_COOLDOWN_MS) } },
    orderBy: { createdAt: "desc" },
  });
  if (recent) throw badRequest("Please wait 60 seconds before requesting another code");

  const dayCount = await prismaSystem.otpChallenge.count({
    where: { destination, createdAt: { gt: new Date(Date.now() - 24 * 60 * 60_000) } },
  });
  if (dayCount >= 5) throw badRequest("Too many codes requested today. Try again tomorrow.");

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prismaSystem.otpChallenge.create({
    data: {
      id: ulid(),
      channel,
      destination,
      purpose,
      codeHash: createHash("sha256").update(code).digest("hex"),
      expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000),
    },
  });
  // TODO(delivery): send via the SMS provider. Logged in dev only.
  logger.debug({ destination, code, purpose }, "otp issued");
  return code;
}

export async function verifyOtp(destination: string, purpose: string, code: string) {
  const challenge = await prismaSystem.otpChallenge.findFirst({
    where: { destination, purpose, verifiedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) throw badRequest("No pending verification for this number");
  if (challenge.expiresAt < new Date()) throw badRequest("Code has expired");
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) throw badRequest("Too many incorrect attempts");

  const matches = challenge.codeHash === createHash("sha256").update(code).digest("hex");
  if (!matches) {
    await prismaSystem.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw badRequest("Incorrect code");
  }

  await prismaSystem.otpChallenge.update({
    where: { id: challenge.id },
    data: { verifiedAt: new Date() },
  });
  return true;
}

authRouter.post(
  "/verify-otp",
  handler(async (req, res) => {
    const { phone, otp } = z
      .object({ phone: z.string().min(6), otp: z.string().length(6) })
      .parse(req.body);
    await verifyOtp(normalizePhone(phone), "login", otp);
    res.json({ status: "verified" });
  })
);

/* ------------------------------------------------------------------ *
 * Two-factor (TOTP)
 * ------------------------------------------------------------------ *
 * handoff/README.md §Business rules: MFA for privileged roles. Enrolment
 * returns the secret once, for the authenticator QR; it is never returned
 * again.
 */

authRouter.post(
  "/2fa/enrol",
  requireAuth,
  handler(async (req, res) => {
    const user = await prismaSystem.user.findUnique({ where: { id: req.principal!.sub } });
    if (!user) throw notFound("User");
    if (user.totpEnabled) throw badRequest("Two-factor is already enabled for this account");

    const secret = generateSecret();
    await prismaSystem.user.update({
      where: { id: user.id },
      // Stored but not yet enabled: a secret only counts once a code proves the
      // authenticator was actually set up, otherwise a failed enrolment locks
      // the user out.
      data: { totpSecret: secret, totpEnabled: false },
    });

    res.status(201).json({ secret, otpauthUri: otpauthUri(secret, user.email) });
  })
);

authRouter.post(
  "/2fa/verify",
  requireAuth,
  handler(async (req, res) => {
    const { token } = z.object({ token: z.string().min(6).max(8) }).parse(req.body);

    const user = await prismaSystem.user.findUnique({ where: { id: req.principal!.sub } });
    if (!user?.totpSecret) throw badRequest("Start enrolment before verifying");

    if (!verifyTotp(user.totpSecret, token)) throw unauthorized("Incorrect authentication code");

    if (!user.totpEnabled) {
      await prismaSystem.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
    }
    res.json({ status: "verified", enabled: true });
  })
);

authRouter.post(
  "/2fa/disable",
  requireAuth,
  handler(async (req, res) => {
    const { token } = z.object({ token: z.string().min(6).max(8) }).parse(req.body);
    const user = await prismaSystem.user.findUnique({ where: { id: req.principal!.sub } });
    if (!user?.totpSecret || !user.totpEnabled) throw badRequest("Two-factor is not enabled");
    // Require a valid code to switch it off, or a stolen session could.
    if (!verifyTotp(user.totpSecret, token)) throw unauthorized("Incorrect authentication code");

    await prismaSystem.user.update({
      where: { id: user.id },
      data: { totpSecret: null, totpEnabled: false },
    });
    res.json({ status: "disabled" });
  })
);

/* ------------------------------------------------------------------ *
 * Federated and biometric sign-in
 * ------------------------------------------------------------------ *
 * These need an identity provider and a WebAuthn relying party that this
 * deployment has no credentials for. They answer explicitly rather than 404ing,
 * so the contract is visibly acknowledged and the client gets a usable message.
 */

const notConfigured = (what: string, needs: string) =>
  handler(async () => {
    throw new HttpError(
      501,
      "not_configured",
      `${what} is not configured. ${needs}`
    );
  });

authRouter.post(
  "/sso/start",
  notConfigured("Enterprise SSO", "Register an OIDC/SAML identity provider first.")
);
authRouter.post(
  "/sso/callback",
  notConfigured("Enterprise SSO", "Register an OIDC/SAML identity provider first.")
);
authRouter.post(
  "/social/:provider",
  notConfigured("Social sign-in", "Add Google/Apple OAuth client credentials first.")
);
authRouter.post(
  "/biometric/enrol",
  notConfigured("Biometric sign-in", "Configure a WebAuthn relying party ID and origin first.")
);
authRouter.post(
  "/biometric/challenge",
  notConfigured("Biometric sign-in", "Configure a WebAuthn relying party ID and origin first.")
);
