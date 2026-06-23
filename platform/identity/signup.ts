import { eq, and, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  identityUsers,
  identityProfiles,
  identityCredentials,
} from "../schema/identity";
import type {
  Uuid,
  Email,
  PhoneE164,
  SignupInput,
  SignupResult,
} from "./types";
import {
  IdentifierTakenError,
  ValidationError,
} from "./errors";
import { hashPassword, generateToken, hashToken } from "./crypto";
import { writeAuditLog } from "./audit";

const MIN_PASSWORD_LENGTH = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+[1-9][0-9]{6,18}$/;

function validateSignupInput(input: SignupInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.email && !input.phone) {
    errors.identifier = "At least one of email or phone is required";
  }
  if (input.email && !EMAIL_RE.test(input.email)) {
    errors.email = "Invalid email format";
  }
  if (input.phone && !PHONE_RE.test(input.phone)) {
    errors.phone = "Invalid E.164 phone format";
  }
  if (!input.password || input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return errors;
}

export async function signup(
  db: NodePgDatabase,
  input: SignupInput,
): Promise<SignupResult> {
  const validationErrors = validateSignupInput(input);
  if (Object.keys(validationErrors).length > 0) {
    throw new ValidationError(validationErrors);
  }

  const normalizedEmail = input.email
    ? (input.email.toLowerCase().normalize("NFKC") as Email)
    : undefined;

  if (normalizedEmail) {
    const [existing] = await db
      .select({ id: identityUsers.id })
      .from(identityUsers)
      .where(
        and(
          eq(identityUsers.email, normalizedEmail),
          isNull(identityUsers.deletedAt),
        ),
      )
      .limit(1);
    if (existing) throw new IdentifierTakenError("email");
  }

  if (input.phone) {
    const [existing] = await db
      .select({ id: identityUsers.id })
      .from(identityUsers)
      .where(
        and(
          eq(identityUsers.phoneE164, input.phone),
          isNull(identityUsers.deletedAt),
        ),
      )
      .limit(1);
    if (existing) throw new IdentifierTakenError("phone");
  }

  const passwordHash = await hashPassword(input.password);

  const [user] = await db
    .insert(identityUsers)
    .values({
      kind: input.kind,
      status: "pending",
      email: normalizedEmail ?? null,
      phoneE164: input.phone ?? null,
      locale: input.locale ?? "ar-SA",
      consents: input.consents ?? {},
    })
    .returning({ id: identityUsers.id });

  await db.insert(identityProfiles).values({
    userId: user.id,
    firstName: input.firstName ?? null,
    lastName: input.lastName ?? null,
    displayName: input.displayName ?? null,
  });

  await db.insert(identityCredentials).values({
    userId: user.id,
    kind: "password",
    secret: passwordHash,
  });

  const pendingVerifications: Array<"email" | "phone"> = [];
  if (normalizedEmail) pendingVerifications.push("email");
  if (input.phone) pendingVerifications.push("phone");

  await writeAuditLog(db, "login_success", user.id, user.id, {
    action: "signup",
    email: normalizedEmail ?? null,
    phone: input.phone ?? null,
    kind: input.kind,
  });

  return {
    userId: user.id as Uuid,
    pendingVerifications,
  };
}

export async function verifyEmail(
  db: NodePgDatabase,
  token: string,
): Promise<void> {
  const tokenHashed = hashToken(token);

  const [user] = await db
    .select({ id: identityUsers.id })
    .from(identityUsers)
    .where(
      and(
        sql`${identityUsers.metadata}->>'email_verify_hash' = ${tokenHashed}`,
        eq(identityUsers.emailVerificationStatus, "pending"),
        isNull(identityUsers.deletedAt),
      ),
    )
    .limit(1);

  if (!user) {
    throw new ValidationError({ token: "Invalid or expired verification token" });
  }

  await db
    .update(identityUsers)
    .set({
      emailVerificationStatus: "verified",
      updatedAt: new Date(),
      metadata: sql`${identityUsers.metadata} - 'email_verify_hash'`,
    })
    .where(eq(identityUsers.id, user.id));

  const [userStatus] = await db
    .select({ status: identityUsers.status, phoneVerificationStatus: identityUsers.phoneVerificationStatus, phoneE164: identityUsers.phoneE164 })
    .from(identityUsers)
    .where(eq(identityUsers.id, user.id))
    .limit(1);

  if (
    userStatus.status === "pending" &&
    (!userStatus.phoneE164 || userStatus.phoneVerificationStatus === "verified")
  ) {
    await db
      .update(identityUsers)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(identityUsers.id, user.id));
  }
}

export async function verifyPhone(
  db: NodePgDatabase,
  userId: string,
  otp: string,
): Promise<void> {
  const [user] = await db
    .select({
      id: identityUsers.id,
      status: identityUsers.status,
      metadata: identityUsers.metadata,
      emailVerificationStatus: identityUsers.emailVerificationStatus,
      email: identityUsers.email,
    })
    .from(identityUsers)
    .where(
      and(
        eq(identityUsers.id, userId),
        eq(identityUsers.phoneVerificationStatus, "pending"),
        isNull(identityUsers.deletedAt),
      ),
    )
    .limit(1);

  if (!user) {
    throw new ValidationError({ otp: "Invalid user or verification not pending" });
  }

  const storedHash = (user.metadata as Record<string, unknown> | null)?.phone_otp_hash;
  if (!storedHash || hashToken(otp) !== storedHash) {
    throw new ValidationError({ otp: "Invalid or expired OTP" });
  }

  await db
    .update(identityUsers)
    .set({
      phoneVerificationStatus: "verified",
      updatedAt: new Date(),
      metadata: sql`${identityUsers.metadata} - 'phone_otp_hash'`,
    })
    .where(eq(identityUsers.id, userId));

  if (
    user.status === "pending" &&
    (!user.email || user.emailVerificationStatus === "verified")
  ) {
    await db
      .update(identityUsers)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(identityUsers.id, userId));
  }
}
