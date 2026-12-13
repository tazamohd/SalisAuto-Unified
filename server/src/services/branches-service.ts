/**
 * Branches — the data access behind `POST /branches` (routes/branches.ts).
 *
 * The route parses the body, checks the permission and the scope, and writes
 * the audit row; this file holds the queries, so the route file does not build
 * Drizzle queries inline (`npm run check-layers`). It runs inside the caller's
 * `withTenant()` transaction, so row-level security applies unchanged.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { BranchCreate } from '@salis/contract'
import { branches, organizations } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'

/** An empty string is "not given", not "a blank value": the edit form sends
 *  null for a cleared field, and a create must not read differently. */
const orNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/** Insert a branch for the principal's organization and return the new row,
 *  or `undefined` if the insert returned nothing. The first branch belongs to
 *  the organization; the main branch is the one created while there is none. */
export async function insertBranch(tx: Tx, principal: Principal, input: BranchCreate) {
  /* Lock the organization row for the read below. Two administrators
   * creating a branch at the same moment must not both conclude they are
   * creating the organization's first — and therefore main — branch. */
  await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, principal.orgId))
    .for('update')

  const existing = await tx
    .select({ id: branches.id, isMain: branches.isMain })
    .from(branches)
    .where(and(eq(branches.orgId, principal.orgId), isNull(branches.deletedAt)))

  const id = ulid()
  /* The organization's first branch belongs to the organization (null);
   * every other branch belongs to itself. */
  const branchId = existing.length === 0 ? null : id
  /* The main branch is the one the organization has while it has none, so
   * an organization never ends up with two of them. */
  const isMain = !existing.some((row) => row.isMain)

  const [row] = await tx
    .insert(branches)
    .values({
      id,
      orgId: principal.orgId,
      branchId,
      name: input.name,
      nameAr: orNull(input.nameAr),
      city: orNull(input.city),
      address: orNull(input.address),
      phone: orNull(input.phone),
      latMicro: input.latMicro ?? null,
      lngMicro: input.lngMicro ?? null,
      isMain,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  return row
}
