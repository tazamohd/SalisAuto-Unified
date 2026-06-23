import { eq, and, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomBytes } from "node:crypto";
import {
  identityUsers,
  identityOauthAccounts,
  identityProfiles,
} from "../schema/identity";
import type {
  Uuid,
  ClientId,
  OAuthProvider,
  OAuthBeginResult,
  OAuthCallbackInput,
  LoginResult,
} from "./types";
import { OAuthError } from "./errors";
import { generateToken, hashToken } from "./crypto";
import { createSession } from "./sessions";
import { writeAuditLog } from "./audit";

interface OAuthProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
}

const PROVIDER_CONFIG: Record<OAuthProvider, OAuthProviderConfig> = {
  google: {
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: ["openid", "email", "profile"],
  },
  apple: {
    authorizeUrl: "https://appleid.apple.com/auth/authorize",
    tokenUrl: "https://appleid.apple.com/auth/token",
    scopes: ["openid", "email", "name"],
  },
  nafath: {
    authorizeUrl: "https://nafath.api.gov.sa/oauth/authorize",
    tokenUrl: "https://nafath.api.gov.sa/oauth/token",
    scopes: ["national_id", "name"],
  },
  absher: {
    authorizeUrl: "https://absher.sa/oauth/authorize",
    tokenUrl: "https://absher.sa/oauth/token",
    scopes: ["identity"],
  },
  microsoft: {
    authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scopes: ["openid", "email", "profile"],
  },
};

export async function oauthBegin(
  db: NodePgDatabase,
  provider: OAuthProvider,
  clientId: ClientId,
): Promise<OAuthBeginResult> {
  const config = PROVIDER_CONFIG[provider];
  const state = randomBytes(32).toString("hex");
  const nonce = randomBytes(32).toString("hex");
  const nonceHash = hashToken(nonce);

  await db.insert(identityOauthAccounts).values({
    userId: "00000000-0000-0000-0000-000000000000",
    provider,
    providerSubject: `nonce:${nonceHash}`,
    profile: {
      type: "oauth_nonce",
      state,
      clientId: clientId as string,
      nonceHash,
      createdAt: new Date().toISOString(),
      consumedAt: null,
    },
  });

  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env[`OAUTH_${provider.toUpperCase()}_CLIENT_ID`] ?? "",
    redirect_uri: process.env[`OAUTH_${provider.toUpperCase()}_REDIRECT_URI`] ?? "",
    scope: config.scopes.join(" "),
    state,
    nonce,
  });

  return {
    authorizeUrl: `${config.authorizeUrl}?${params.toString()}`,
    state,
  };
}

export async function oauthCallback(
  db: NodePgDatabase,
  input: OAuthCallbackInput,
): Promise<LoginResult> {
  const [nonceRow] = await db
    .select()
    .from(identityOauthAccounts)
    .where(
      and(
        eq(identityOauthAccounts.provider, input.provider),
        eq(identityOauthAccounts.userId, "00000000-0000-0000-0000-000000000000"),
        sql`${identityOauthAccounts.profile}->>'type' = 'oauth_nonce'`,
        sql`${identityOauthAccounts.profile}->>'state' = ${input.state}`,
      ),
    )
    .limit(1);

  if (!nonceRow) throw new OAuthError("state_mismatch");

  const profile = nonceRow.profile as Record<string, unknown>;
  if (profile.consumedAt) throw new OAuthError("nonce_replay");

  const updated = await db
    .update(identityOauthAccounts)
    .set({
      profile: { ...profile, consumedAt: new Date().toISOString() },
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(identityOauthAccounts.id, nonceRow.id),
        sql`${identityOauthAccounts.profile}->>'consumedAt' IS NULL`,
      ),
    )
    .returning({ id: identityOauthAccounts.id });

  if (updated.length === 0) throw new OAuthError("nonce_replay");

  const providerProfile = await exchangeCodeForProfile(input.provider, input.code);
  if (!providerProfile.email) throw new OAuthError("email_unverified");

  const [existingLink] = await db
    .select()
    .from(identityOauthAccounts)
    .where(
      and(
        eq(identityOauthAccounts.provider, input.provider),
        eq(identityOauthAccounts.providerSubject, providerProfile.sub),
        sql`${identityOauthAccounts.userId} != '00000000-0000-0000-0000-000000000000'`,
      ),
    )
    .limit(1);

  let userId: string;

  if (existingLink) {
    userId = existingLink.userId;

    await db
      .update(identityOauthAccounts)
      .set({
        profile: providerProfile.raw,
        updatedAt: new Date(),
      })
      .where(eq(identityOauthAccounts.id, existingLink.id));
  } else {
    const normalizedEmail = providerProfile.email.toLowerCase().normalize("NFKC");

    const [existingUser] = await db
      .select({ id: identityUsers.id })
      .from(identityUsers)
      .where(
        and(
          eq(identityUsers.email, normalizedEmail),
          isNull(identityUsers.deletedAt),
        ),
      )
      .limit(1);

    if (existingUser) {
      userId = existingUser.id;
    } else {
      const [newUser] = await db
        .insert(identityUsers)
        .values({
          kind: "consumer",
          status: "active",
          email: normalizedEmail,
          emailVerificationStatus: "verified",
        })
        .returning({ id: identityUsers.id });

      userId = newUser.id;

      await db.insert(identityProfiles).values({
        userId,
        firstName: providerProfile.firstName ?? null,
        lastName: providerProfile.lastName ?? null,
        displayName: providerProfile.name ?? null,
      });
    }

    await db.insert(identityOauthAccounts).values({
      userId,
      provider: input.provider,
      providerSubject: providerProfile.sub,
      profile: providerProfile.raw,
    });
  }

  await writeAuditLog(db, "oauth_linked", userId, userId, {
    provider: input.provider,
    subject: providerProfile.sub,
  }, input.ip, input.userAgent);

  const [user] = await db
    .select({ kind: identityUsers.kind })
    .from(identityUsers)
    .where(eq(identityUsers.id, userId))
    .limit(1);

  return createSession(db, {
    userId,
    kind: (user?.kind ?? "consumer") as LoginResult["kind"],
    clientId: input.clientId,
    ip: input.ip,
    userAgent: input.userAgent,
  });
}

interface ProviderProfile {
  sub: string;
  email: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  raw: Record<string, unknown>;
}

async function exchangeCodeForProfile(
  provider: OAuthProvider,
  code: string,
): Promise<ProviderProfile> {
  const config = PROVIDER_CONFIG[provider];
  const clientId = process.env[`OAUTH_${provider.toUpperCase()}_CLIENT_ID`] ?? "";
  const clientSecret = process.env[`OAUTH_${provider.toUpperCase()}_CLIENT_SECRET`] ?? "";
  const redirectUri = process.env[`OAUTH_${provider.toUpperCase()}_REDIRECT_URI`] ?? "";

  const tokenRes = await fetch(config.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    throw new OAuthError("provider_error");
  }

  const tokenData = (await tokenRes.json()) as Record<string, unknown>;

  if (provider === "google") {
    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = (await userInfoRes.json()) as Record<string, unknown>;
    return {
      sub: userInfo.sub as string,
      email: (userInfo.email_verified ? userInfo.email : null) as string | null,
      name: (userInfo.name ?? null) as string | null,
      firstName: (userInfo.given_name ?? null) as string | null,
      lastName: (userInfo.family_name ?? null) as string | null,
      raw: userInfo,
    };
  }

  return {
    sub: (tokenData.sub ?? tokenData.user_id ?? "unknown") as string,
    email: (tokenData.email ?? null) as string | null,
    name: (tokenData.name ?? null) as string | null,
    firstName: (tokenData.given_name ?? null) as string | null,
    lastName: (tokenData.family_name ?? null) as string | null,
    raw: tokenData,
  };
}
