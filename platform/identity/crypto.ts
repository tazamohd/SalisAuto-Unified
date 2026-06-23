import { randomBytes, createHash } from "node:crypto";
import * as argon2 from "argon2";
import * as bcrypt from "bcryptjs";

const TOKEN_BYTES = 32;
const RECOVERY_CODE_BYTES = 10;
const RECOVERY_CODE_COUNT = 8;

export async function hashPassword(plaintext: string): Promise<string> {
  return argon2.hash(plaintext, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(
  plaintext: string,
  hash: string,
): Promise<boolean> {
  if (hash.startsWith("$argon2")) {
    return argon2.verify(hash, plaintext);
  }
  if (hash.startsWith("$2")) {
    return bcrypt.compare(plaintext, hash);
  }
  return false;
}

export function isBcryptHash(hash: string): boolean {
  return hash.startsWith("$2");
}

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateRecoveryCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
    codes.push(randomBytes(RECOVERY_CODE_BYTES).toString("hex"));
  }
  return codes;
}
