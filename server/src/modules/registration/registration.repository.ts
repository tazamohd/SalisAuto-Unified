/** Business registration: the queries behind the tenant's registration and
 *  the platform's approval queue (V5-01, P0-02..P0-07).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Loading a whole
 *  registration with its children stays in `src/registration/service.ts`,
 *  which the activity gate shares; this file holds the reads and writes only
 *  the registration routes need.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm'
import type { CrContenderRow, VerificationState } from '@salis/contract'
import {
  branches,
  garageApplications,
  organizationActivities,
  organizationLicences,
  organizationRepresentatives,
  organizationVerificationStates,
  organizations,
  registrationFormDefinitions,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type BranchRecord = typeof branches.$inferSelect

/* ─────────────────────────────────────────────────────────── organization */

/** The live organization's id and kind. */
export async function findOrganizationKind(
  tx: Tx,
  orgId: string,
): Promise<{ id: string; kind: string } | undefined> {
  const [row] = await tx
    .select({ id: organizations.id, kind: organizations.kind })
    .from(organizations)
    .where(and(eq(organizations.id, orgId), isNull(organizations.deletedAt)))
    .limit(1)
  return row
}

/** The organization's name and status, for the operator's review screen. */
export async function findOrganizationSummary(
  tx: Tx,
  orgId: string,
): Promise<{ name: string; nameAr: string | null; status: string } | undefined> {
  const [row] = await tx
    .select({ name: organizations.name, nameAr: organizations.nameAr, status: organizations.status })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return row
}

/** The organization's live branches, by name. */
export async function listOrganizationBranches(tx: Tx, orgId: string): Promise<BranchRecord[]> {
  return tx
    .select()
    .from(branches)
    .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .orderBy(branches.name)
}

/** How many of these ids are live branches the caller can see. */
export async function countVisibleBranches(tx: Tx, ids: string[]): Promise<number> {
  const rows = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(inArray(branches.id, ids), isNull(branches.deletedAt)))
  return rows.length
}

/** Writes a location's national address onto its branch row. */
export async function setBranchAddress(
  tx: Tx,
  branchId: string,
  address: {
    buildingNumber: string
    street: string
    secondaryNumber?: string | null
    district: string
    postalCode: string
    shortAddress?: string | null
    city: string
  },
  userId: string,
): Promise<void> {
  await tx
    .update(branches)
    .set({
      addrBuildingNumber: address.buildingNumber,
      addrStreet: address.street,
      addrSecondaryNumber: address.secondaryNumber ?? null,
      addrDistrict: address.district,
      addrPostalCode: address.postalCode,
      addrShortAddress: address.shortAddress ?? null,
      city: address.city,
      updatedBy: userId,
    })
    .where(eq(branches.id, branchId))
}

/* ──────────────────────────────────────────────────────────────── the form */

/** The active form definition row for a kind, unparsed. */
export async function findActiveFormRow(
  tx: Tx,
  kind: string,
): Promise<{ kind: string; version: number; title: unknown; sections: unknown } | undefined> {
  const [row] = await tx
    .select({
      kind: registrationFormDefinitions.kind,
      version: registrationFormDefinitions.version,
      title: registrationFormDefinitions.title,
      sections: registrationFormDefinitions.sections,
    })
    .from(registrationFormDefinitions)
    .where(
      and(eq(registrationFormDefinitions.kind, kind), eq(registrationFormDefinitions.isActive, true)),
    )
    .limit(1)
  return row
}

/* ─────────────────────────────────────────────────────── the registration */

/** Soft-deletes a registration and its activities, licences and
 *  representative, and marks it superseded. Its verification states are left
 *  as they are: they are the record of what was checked. */
export async function retireRegistration(
  tx: Tx,
  applicationId: string,
  userId: string,
  now: Date,
): Promise<void> {
  for (const table of [
    organizationActivities,
    organizationLicences,
    organizationRepresentatives,
  ] as const) {
    await tx
      .update(table)
      .set({ deletedAt: now, updatedBy: userId })
      .where(eq(table.applicationId, applicationId))
  }
  await tx
    .update(garageApplications)
    .set({ deletedAt: now, updatedAt: now, status: 'superseded' })
    .where(eq(garageApplications.id, applicationId))
}

export async function insertApplication(
  tx: Tx,
  values: typeof garageApplications.$inferInsert,
): Promise<void> {
  await tx.insert(garageApplications).values(values)
}

export async function insertActivities(
  tx: Tx,
  values: (typeof organizationActivities.$inferInsert)[],
): Promise<void> {
  await tx.insert(organizationActivities).values(values)
}

export async function insertLicences(
  tx: Tx,
  values: (typeof organizationLicences.$inferInsert)[],
): Promise<void> {
  await tx.insert(organizationLicences).values(values)
}

export async function insertRepresentative(
  tx: Tx,
  values: typeof organizationRepresentatives.$inferInsert,
): Promise<void> {
  await tx.insert(organizationRepresentatives).values(values)
}

export async function insertVerificationStates(
  tx: Tx,
  values: (typeof organizationVerificationStates.$inferInsert)[],
): Promise<void> {
  await tx.insert(organizationVerificationStates).values(values)
}

/** Records a decision on one verification state. */
export async function updateVerificationState(
  tx: Tx,
  id: string,
  fields: {
    status: string
    reason: string | null
    decidedBy: string | null
    decidedByName: string | null
    decidedAt: Date | null
    source: string | null
    updatedBy: string
    updatedAt: Date
  },
): Promise<void> {
  await tx
    .update(organizationVerificationStates)
    .set(fields)
    .where(eq(organizationVerificationStates.id, id))
}

/** Sets the registration's own headline status after a platform decision. */
export async function setApplicationReview(
  tx: Tx,
  applicationId: string,
  fields: {
    status: string
    rejectionReason: string | null
    reviewedBy: string
    reviewedAt: Date
    updatedAt: Date
  },
): Promise<void> {
  await tx
    .update(garageApplications)
    .set(fields)
    .where(eq(garageApplications.id, applicationId))
}

/* ───────────────────────────────────────────── who holds a CR number */

/** The unique index that lets a commercial registration number be *held* by
 *  only one live registration (`drizzle/0180`, after `0179` checked the data). */
const CR_NUMBER_INDEX = 'garage_applications_cr_number_hold_key'

/** Did this failure come from that index?
 *
 *  A tenant-scoped read cannot see another tenant's registration — RLS hides
 *  it — so a "does anyone hold this number" query in the route would always
 *  answer no. The index compares against every row, so the insert itself is
 *  the check, and it is also the only check that holds when two submissions
 *  race. The driver error is found by walking the cause chain, as `app.ts`'s
 *  `driverErrorOf` does, because drizzle wraps what the driver throws. */
export function isCrNumberTaken(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') return candidate.constraint_name === CR_NUMBER_INDEX
    current = (current as { cause?: unknown }).cause
  }
  return false
}

/** Makes this registration the holder of its number. Throws the index's 23505
 *  when another live registration already holds it; the caller decides what
 *  that means. */
export async function holdCrNumber(tx: Tx, applicationId: string): Promise<void> {
  await tx
    .update(garageApplications)
    .set({ crNumberHold: true, updatedAt: new Date() })
    .where(
      and(
        eq(garageApplications.id, applicationId),
        isNotNull(garageApplications.crNumber),
        eq(garageApplications.crNumberHold, false),
      ),
    )
}

/** Ends a registration's hold without recording a release (a rejection). */
export async function dropCrNumberHold(tx: Tx, applicationId: string, now: Date): Promise<void> {
  await tx
    .update(garageApplications)
    .set({ crNumberHold: false, updatedAt: now })
    .where(eq(garageApplications.id, applicationId))
}

/** Ends a registration's hold and records who released it, when and why. */
export async function releaseCrNumberHold(
  tx: Tx,
  applicationId: string,
  fields: { releasedBy: string; reason: string; now: Date },
): Promise<void> {
  await tx
    .update(garageApplications)
    .set({
      crNumberHold: false,
      crReleasedAt: fields.now,
      crReleasedBy: fields.releasedBy,
      crReleaseReason: fields.reason,
      updatedAt: fields.now,
    })
    .where(eq(garageApplications.id, applicationId))
}

/** Records an operator's ruling on a registration's dispute. */
export async function setCrDisputeState(
  tx: Tx,
  applicationId: string,
  state: string,
  now: Date,
): Promise<void> {
  await tx
    .update(garageApplications)
    .set({ crDisputeState: state, updatedAt: now })
    .where(eq(garageApplications.id, applicationId))
}

/** The other live registrations naming the same number, for an operator. */
export async function listCrContenders(
  tx: Tx,
  app: typeof garageApplications.$inferSelect,
): Promise<CrContenderRow[]> {
  if (!app.crNumber) return []
  const rows = await tx
    .select({
      id: garageApplications.id,
      orgId: garageApplications.orgId,
      legalName: garageApplications.legalName,
      status: garageApplications.status,
      holdsNumber: garageApplications.crNumberHold,
      disputeState: garageApplications.crDisputeState,
      legal: organizationVerificationStates.status,
    })
    .from(garageApplications)
    .leftJoin(
      organizationVerificationStates,
      and(
        eq(organizationVerificationStates.applicationId, garageApplications.id),
        eq(organizationVerificationStates.state, 'legal_registration'),
      ),
    )
    .where(
      and(
        eq(garageApplications.crNumber, app.crNumber),
        isNull(garageApplications.deletedAt),
        ne(garageApplications.id, app.id),
      ),
    )
  return rows.map((row) => ({
    id: row.id,
    orgId: row.orgId ?? '',
    legalName: row.legalName,
    status: row.status,
    holdsNumber: row.holdsNumber,
    legalRegistrationVerified: row.legal === 'verified',
    disputeState: row.disputeState,
  }))
}

/* ────────────────────────────────────────────────────────── the platform queue */

export interface QueueFilter {
  state?: VerificationState
  status?: string
}

/** A registration matches when one of its states does: an EXISTS over the
 *  state rows rather than a join, which would return it once per match. */
function queueWhere(filter: QueueFilter) {
  const matching =
    filter.state || filter.status
      ? sql`exists (
          select 1 from organization_verification_states v
           where v.application_id = garage_applications.id
             and v.deleted_at is null
             ${filter.state ? sql`and v.state = ${filter.state}` : sql``}
             ${filter.status ? sql`and v.status = ${filter.status}` : sql``})`
      : sql`true`
  return and(
    isNull(garageApplications.deletedAt),
    sql`${garageApplications.orgId} is not null`,
    matching,
  )
}

export async function countQueue(tx: Tx, filter: QueueFilter): Promise<number> {
  const [{ total }] = (await tx
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(garageApplications)
    .where(queueWhere(filter))) as { total: number }[]
  return total
}

export interface QueueRow {
  id: string
  orgId: string | null
  orgName: string
  kind: string
  legalName: string
  crNumber: string | null
  submittedAt: Date | null
  createdAt: Date
}

/** One page of the queue, newest submission first. */
export async function listQueue(
  tx: Tx,
  filter: QueueFilter,
  page: number,
  pageSize: number,
): Promise<QueueRow[]> {
  return tx
    .select({
      id: garageApplications.id,
      orgId: garageApplications.orgId,
      orgName: organizations.name,
      kind: garageApplications.kind,
      legalName: garageApplications.legalName,
      crNumber: garageApplications.crNumber,
      submittedAt: garageApplications.submittedAt,
      createdAt: garageApplications.createdAt,
    })
    .from(garageApplications)
    .innerJoin(organizations, eq(organizations.id, garageApplications.orgId))
    .where(queueWhere(filter))
    .orderBy(desc(garageApplications.submittedAt), asc(garageApplications.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)
}

/** The live state statuses of these registrations. */
export async function listStateStatuses(
  tx: Tx,
  applicationIds: string[],
): Promise<{ applicationId: string; status: string }[]> {
  if (applicationIds.length === 0) return []
  return tx
    .select({
      applicationId: organizationVerificationStates.applicationId,
      status: organizationVerificationStates.status,
    })
    .from(organizationVerificationStates)
    .where(
      and(
        inArray(organizationVerificationStates.applicationId, applicationIds),
        isNull(organizationVerificationStates.deletedAt),
      ),
    )
}
