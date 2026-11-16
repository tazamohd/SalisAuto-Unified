import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import { ulid } from "ulid";
import type { Principal, RoleId, DataScope } from "@salis/shared";
import { env } from "../env.js";
import { unauthorized } from "../http/errors.js";

export interface AccessClaims {
  sub: string;
  role: RoleId;
  org_id: string | null;
  branch_id: string | null;
  scope: DataScope;
  name: string;
  email: string;
}

export function signAccessToken(p: Principal): string {
  const claims: AccessClaims = {
    sub: p.sub,
    role: p.role,
    org_id: p.orgId || null,
    branch_id: p.branchId,
    scope: p.scope,
    name: p.name,
    email: p.email,
  };
  const options: jwt.SignOptions = {
    // ACCESS_TTL is configuration, so it is a plain string here; the typings
    // want a literal duration union.
    expiresIn: env.ACCESS_TTL as jwt.SignOptions["expiresIn"],
    issuer: "salis-auto",
    audience: "salis-app",
  };
  return jwt.sign(claims, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): Principal {
  let claims: AccessClaims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET, {
      issuer: "salis-auto",
      audience: "salis-app",
    }) as AccessClaims;
  } catch {
    throw unauthorized("Invalid or expired token");
  }
  return {
    sub: claims.sub,
    role: claims.role,
    orgId: claims.org_id ?? "",
    branchId: claims.branch_id,
    scope: claims.scope,
    name: claims.name,
    email: claims.email,
  };
}

/**
 * Refresh tokens are opaque random strings, not JWTs: they must be revocable,
 * and a self-contained token cannot be. Only the hash is stored.
 */
export function newRefreshToken(): { token: string; hash: string; id: string } {
  const token = `${ulid()}.${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token), id: ulid() };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function refreshExpiry(): Date {
  return new Date(Date.now() + env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
}
