import { PrismaClient } from "@prisma/client";
import type { Principal } from "@salis/shared";
import { env } from "../env.js";

const logLevels: ("warn" | "error")[] =
  env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

/**
 * Tenant-scoped client.
 *
 * Connects as `salis_app`, which has NOBYPASSRLS — so every query is subject to
 * the policies in prisma/rls.sql. Use it through `withTenant`, never directly:
 * without the transaction GUCs set, the policies evaluate to false and queries
 * simply return nothing.
 */
export const prisma = new PrismaClient({ log: logLevels });

/**
 * System client — RLS bypassed.
 *
 * Connects as `salis_system` (BYPASSRLS, DML only). Reserved for the handful of
 * operations that have no tenant yet or must legitimately cross tenants:
 *
 *   - login / refresh: find a user by email before their org is known
 *   - public signup: garage + supplier applications, customer OTP registration
 *   - the superadmin platform console (README §6a)
 *   - seeding
 *
 * Every use is a deliberate decision to step outside tenant isolation. Grep for
 * `prismaSystem` to review that surface.
 */
export const prismaSystem = new PrismaClient({
  log: logLevels,
  datasources: {
    db: { url: env.SYSTEM_DATABASE_URL ?? env.DATABASE_URL },
  },
});

export type PrismaTx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

/**
 * Runs `fn` in a transaction with the tenant GUCs set, so the RLS policies in
 * prisma/rls.sql apply.
 *
 * `SET LOCAL` (via set_config's third argument) scopes the settings to the
 * transaction. That matters because Prisma pools connections — without it, one
 * request's tenant would leak into the next request reusing the connection.
 */
export async function withTenant<T>(
  principal: Pick<Principal, "orgId" | "branchId" | "scope" | "sub">,
  fn: (tx: PrismaTx) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SELECT set_config('salis.org_id', $1, true)`, principal.orgId ?? "");
    await tx.$executeRawUnsafe(
      `SELECT set_config('salis.branch_id', $1, true)`,
      principal.branchId ?? ""
    );
    await tx.$executeRawUnsafe(`SELECT set_config('salis.scope', $1, true)`, principal.scope);
    await tx.$executeRawUnsafe(`SELECT set_config('salis.user_id', $1, true)`, principal.sub);
    return fn(tx as PrismaTx);
  });
}

export async function disconnectAll(): Promise<void> {
  await Promise.all([prisma.$disconnect(), prismaSystem.$disconnect()]);
}
