/** Security: every query behind `GET /security/summary` and the OC-06
 *  administrator IP allowlist — live sessions, the allowlist rules, and the
 *  switch on `org_access_policy`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read also names
 *  the organization, as the route always did. Whether an address passes the
 *  list is answered by `security/admin-ip-allowlist.ts`, the same function the
 *  sign-in path uses, and is not repeated here.
 */
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { adminIpAllowlist, orgAccessPolicy, userSessions } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/* ──────────────────────────────────────────────────────────── sessions */

/** Live sessions (`revoked_at IS NULL AND expires_at > now()`), under the
 *  ordinary row-level policy. With a `userId` the count is narrowed to that
 *  user's own; without one it is whatever the policy lets the caller see. */
export async function countActiveSessions(tx: Tx, userId: string | undefined): Promise<number | undefined> {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(userSessions)
    .where(
      and(
        isNull(userSessions.revokedAt),
        gt(userSessions.expiresAt, new Date()),
        userId === undefined ? undefined : eq(userSessions.userId, userId),
      ),
    )
  return row?.count
}

/* ──────────────────────────────────────────────────────────── allowlist */

export function listRules(tx: Tx, orgId: string) {
  return tx
    .select({
      id: adminIpAllowlist.id,
      cidr: adminIpAllowlist.cidr,
      label: adminIpAllowlist.label,
      createdAt: adminIpAllowlist.createdAt,
    })
    .from(adminIpAllowlist)
    .where(and(eq(adminIpAllowlist.orgId, orgId), isNull(adminIpAllowlist.deletedAt)))
    .orderBy(desc(adminIpAllowlist.createdAt), desc(adminIpAllowlist.id))
}

/** How many rules the organization has in force. */
export async function countActiveRules(tx: Tx, orgId: string): Promise<number | undefined> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(adminIpAllowlist)
    .where(and(eq(adminIpAllowlist.orgId, orgId), isNull(adminIpAllowlist.deletedAt)))
  return row?.n
}

/** The CIDR as PostgreSQL stores it: `network(...)::cidr`, so `10.0.0.5/8`
 *  reads back as `10.0.0.0/8`. */
export async function normaliseCidr(tx: Tx, cidr: string): Promise<string | undefined> {
  const [stored] = await tx
    .select({ normalised: sql<string>`network(${cidr}::inet)::cidr::text` })
    .from(sql`(select 1) as one`)
  return stored?.normalised
}

export async function findRuleByCidr(tx: Tx, orgId: string, cidr: string) {
  const [row] = await tx
    .select({ id: adminIpAllowlist.id })
    .from(adminIpAllowlist)
    .where(
      and(
        eq(adminIpAllowlist.orgId, orgId),
        isNull(adminIpAllowlist.deletedAt),
        sql`${adminIpAllowlist.cidr} = ${cidr}::cidr`,
      ),
    )
    .limit(1)
  return row
}

export async function insertRule(tx: Tx, values: typeof adminIpAllowlist.$inferInsert): Promise<void> {
  await tx.insert(adminIpAllowlist).values(values)
}

export async function findRule(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select({ id: adminIpAllowlist.id, cidr: adminIpAllowlist.cidr })
    .from(adminIpAllowlist)
    .where(
      and(
        eq(adminIpAllowlist.id, id),
        eq(adminIpAllowlist.orgId, orgId),
        isNull(adminIpAllowlist.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** Soft delete, so the audit trail still names what the rule was. */
export async function softDeleteRule(tx: Tx, id: string, userId: string): Promise<void> {
  await tx
    .update(adminIpAllowlist)
    .set({ deletedAt: new Date(), updatedBy: userId })
    .where(eq(adminIpAllowlist.id, id))
}

/* ──────────────────────────────────────────────────────────── the switch */

export async function findAccessPolicy(tx: Tx, orgId: string) {
  const [row] = await tx
    .select({ id: orgAccessPolicy.id, enabled: orgAccessPolicy.adminIpAllowlistEnabled })
    .from(orgAccessPolicy)
    .where(and(eq(orgAccessPolicy.orgId, orgId), isNull(orgAccessPolicy.deletedAt)))
    .limit(1)
  return row
}

export async function setAllowlistEnabled(tx: Tx, id: string, enabled: boolean, userId: string): Promise<void> {
  await tx
    .update(orgAccessPolicy)
    .set({
      adminIpAllowlistEnabled: enabled,
      updatedAt: new Date(),
      updatedBy: userId,
    })
    .where(eq(orgAccessPolicy.id, id))
}

export async function insertAccessPolicy(tx: Tx, values: typeof orgAccessPolicy.$inferInsert): Promise<void> {
  await tx.insert(orgAccessPolicy).values(values)
}
