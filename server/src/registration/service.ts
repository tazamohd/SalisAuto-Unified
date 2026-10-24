/** Reading and deciding a business registration (V5-01).
 *
 *  The route file holds the HTTP; this holds the three things that have to be
 *  identical wherever they are asked:
 *
 *  1. **How a registration is read.** One query shape for the tenant's own
 *     view and the platform's, so an operator deciding a state and a tenant
 *     reading why it is blocked are looking at the same row.
 *  2. **What a verified state does.** Verifying `legal_registration` copies
 *     the submitted CR number onto the organization; verifying `tax` copies
 *     the VAT number. Nothing else crosses, and nothing crosses back.
 *  3. **What an activity may do.** `recomputeActivityFlags` writes the OC-04
 *     feature flag for every restricted activity the registration declares,
 *     and `activityRefusal` is the single answer to "may this organization do
 *     this?" — used by the request gate and by the tenant's own screen, so the
 *     refusal and the explanation cannot disagree.
 *
 *  The trading name is deliberately *not* copied. `organizations.name` is what
 *  the business trades under and what every screen shows; `legal_name` is what
 *  the CR calls it, and the two are different facts for most establishments.
 *  Verifying a registration must not rename a tenant.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  BUSINESS_ACTIVITIES,
  VERIFICATION_STATES,
  outstandingFor,
  type RegistrationActivityRow,
  type VerificationState,
  type VerificationStatus,
} from '@salis/contract'
import { hasFeature } from '../billing/plans'
import {
  branches,
  garageApplications,
  organizationActivities,
  organizationLicences,
  organizationRepresentatives,
  organizationVerificationStates,
  organizations,
  tenantFeatureFlags,
} from '../db/schema'
import type { Tx } from '../db/tenant'

/** A registration as it comes out of the database, before presentation. */
export interface LoadedRegistration {
  application: typeof garageApplications.$inferSelect
  activities: (typeof organizationActivities.$inferSelect)[]
  licences: (typeof organizationLicences.$inferSelect)[]
  representative: typeof organizationRepresentatives.$inferSelect | null
  states: (typeof organizationVerificationStates.$inferSelect)[]
  locations: { branchId: string; branchName: string; row: typeof branches.$inferSelect }[]
}

/** The live registration of one organization, or null.
 *
 *  Null is an ordinary answer: an organization that has never submitted one is
 *  outside the registration regime, which the gate and the screen both read as
 *  "nothing to enforce yet" rather than as an error. */
export async function loadRegistrationByOrg(tx: Tx, orgId: string): Promise<LoadedRegistration | null> {
  const [application] = await tx
    .select()
    .from(garageApplications)
    .where(
      and(
        eq(garageApplications.orgId, orgId),
        isNull(garageApplications.deletedAt),
      ),
    )
    .limit(1)
  if (!application) return null
  return loadChildren(tx, application)
}

/** The registration with this id, or null. A registration in another tenant
 *  reads as null under the caller's RLS context, which the route turns into
 *  the same 404 as one that does not exist. */
export async function loadRegistrationById(tx: Tx, id: string): Promise<LoadedRegistration | null> {
  const [application] = await tx
    .select()
    .from(garageApplications)
    .where(and(eq(garageApplications.id, id), isNull(garageApplications.deletedAt)))
    .limit(1)
  if (!application) return null
  return loadChildren(tx, application)
}

async function loadChildren(
  tx: Tx,
  application: typeof garageApplications.$inferSelect,
): Promise<LoadedRegistration> {
  const [activities, licences, representatives, states] = await Promise.all([
    tx
      .select()
      .from(organizationActivities)
      .where(
        and(
          eq(organizationActivities.applicationId, application.id),
          isNull(organizationActivities.deletedAt),
        ),
      )
      .orderBy(organizationActivities.activityCode),
    tx
      .select()
      .from(organizationLicences)
      .where(
        and(
          eq(organizationLicences.applicationId, application.id),
          isNull(organizationLicences.deletedAt),
        ),
      )
      .orderBy(organizationLicences.authority, organizationLicences.number),
    tx
      .select()
      .from(organizationRepresentatives)
      .where(
        and(
          eq(organizationRepresentatives.applicationId, application.id),
          isNull(organizationRepresentatives.deletedAt),
        ),
      )
      .limit(1),
    tx
      .select()
      .from(organizationVerificationStates)
      .where(
        and(
          eq(organizationVerificationStates.applicationId, application.id),
          isNull(organizationVerificationStates.deletedAt),
        ),
      ),
  ])

  /* Locations are branches: the registration adds the national address, so the
   * list is the organization's own branches with whatever address they carry. */
  const branchRows = application.orgId
    ? await tx
        .select()
        .from(branches)
        .where(and(eq(branches.orgId, application.orgId), isNull(branches.deletedAt)))
        .orderBy(branches.name)
    : []

  return {
    application,
    activities,
    licences,
    representative: representatives[0] ?? null,
    states,
    locations: branchRows.map((row) => ({ branchId: row.id, branchName: row.name, row })),
  }
}

/** Which of the six states stand `verified` right now. */
export function verifiedStates(loaded: LoadedRegistration): VerificationState[] {
  return loaded.states
    .filter((row) => row.status === 'verified')
    .map((row) => row.state as VerificationState)
}

/** The six rows a new registration starts with: every state `pending`,
 *  because nobody has looked yet and `pending` is not a judgement. */
export function initialStateRows(
  orgId: string,
  applicationId: string,
  actorId: string,
): (typeof organizationVerificationStates.$inferInsert)[] {
  return VERIFICATION_STATES.map((state) => ({
    id: ulid(),
    orgId,
    branchId: null,
    applicationId,
    state,
    status: 'pending' as const,
    createdBy: actorId,
    updatedBy: actorId,
  }))
}

/** The national address of a row that carries the six parts, or null when it
 *  carries none. All-or-nothing is a database CHECK, so "has a building
 *  number" is enough to know the rest is there. */
export function addressOf(row: {
  addrBuildingNumber: string | null
  addrStreet: string | null
  addrSecondaryNumber: string | null
  addrDistrict: string | null
  addrPostalCode: string | null
  addrShortAddress: string | null
  city?: string | null
}): {
  buildingNumber: string
  street: string
  secondaryNumber?: string
  district: string
  city: string
  postalCode: string
  shortAddress?: string
} | null {
  if (!row.addrBuildingNumber || !row.addrStreet || !row.addrDistrict || !row.addrPostalCode) return null
  return {
    buildingNumber: row.addrBuildingNumber,
    street: row.addrStreet,
    ...(row.addrSecondaryNumber ? { secondaryNumber: row.addrSecondaryNumber } : {}),
    district: row.addrDistrict,
    city: row.city ?? '',
    postalCode: row.addrPostalCode,
    ...(row.addrShortAddress ? { shortAddress: row.addrShortAddress } : {}),
  }
}

/** Each declared activity, with what it still needs and whether it may be
 *  used. `enabled` is the answer the gate enforces: an unrestricted activity
 *  is always enabled, and a restricted one needs every state it requires plus
 *  the OC-04 flag. */
export async function presentActivities(
  tx: Tx,
  loaded: LoadedRegistration,
): Promise<RegistrationActivityRow[]> {
  const verified = verifiedStates(loaded)
  const rows: RegistrationActivityRow[] = []
  for (const declared of loaded.activities) {
    const code = declared.activityCode
    const meta = BUSINESS_ACTIVITIES[code]
    const requires = meta?.requires ?? []
    const outstanding = outstandingFor(code, verified)
    const flagOn =
      meta?.featureKey && loaded.application.orgId
        ? await hasFeature(tx, loaded.application.orgId, meta.featureKey)
        : true
    rows.push({
      code,
      label: meta?.label ?? code,
      restricted: requires.length > 0,
      requires: [...requires],
      outstanding: [...outstanding],
      enabled: outstanding.length === 0 && flagOn,
      featureKey: meta?.featureKey ?? null,
    })
  }
  return rows
}

/** Why an activity is refused, or null when it is allowed.
 *
 *  The single answer to "may this organization do this?", so the request gate
 *  and the screen that explains the block cannot drift. The order of the
 *  checks is the order a person would ask them in: is it declared, is it
 *  proven, is it switched on.
 *
 *  An organization with **no registration** is not refused. It is outside the
 *  regime — the gate has nothing to enforce — and putting it inside is what
 *  submitting a registration does. That is a deliberate fail-open, for the
 *  same reason `registerFeatureGate` treats a missing flag row as "not
 *  configured": a gate that refused every organization that predates it would
 *  take the product down rather than protect anything. */
export async function activityRefusal(
  tx: Tx,
  orgId: string,
  code: string,
): Promise<{ reason: string; outstanding: VerificationState[] } | null> {
  const meta = BUSINESS_ACTIVITIES[code]
  if (!meta || meta.requires.length === 0) return null

  const loaded = await loadRegistrationByOrg(tx, orgId)
  if (!loaded) return null

  const declared = loaded.activities.some((row) => row.activityCode === code)
  if (!declared) {
    return {
      reason: `${meta.label} is not one of the activities on this organization's registration.`,
      outstanding: [],
    }
  }

  const outstanding = [...outstandingFor(code, verifiedStates(loaded))]
  if (outstanding.length > 0) {
    return {
      reason: `${meta.label} stays closed until the platform has verified: ${outstanding.join(', ')}.`,
      outstanding,
    }
  }

  if (meta.featureKey && !(await hasFeature(tx, orgId, meta.featureKey))) {
    return {
      reason: `${meta.label} is switched off for this organization.`,
      outstanding: [],
    }
  }
  return null
}

/** Writes the OC-04 feature flag for every restricted activity the
 *  registration declares.
 *
 *  **Why `override` and not `plan`.** A plan assignment replaces every
 *  `plan`-source row wholesale (`materializePlanFlags`), so a licensed
 *  activity recorded as a plan default would be silently switched off the next
 *  time an operator changed the tenant's plan — a licence lapsing because
 *  somebody upgraded a subscription. `override` is the row that survives a
 *  plan change, and platform approval *is* a per-tenant operator decision,
 *  which is what that source means.
 *
 *  The flag is not the authority: `activityRefusal` re-checks the states on
 *  every request, so a flag left on after a licence was rejected does not
 *  outlive the licence. The flag is what the rest of the product reads
 *  (`GET /platform/organizations/:id` and any later screen), kept in step here
 *  rather than inferred in five places.
 *
 *  This also runs inside a tenant's own submission, under the tenant's
 *  transaction, which `p_tenant` admits for its own rows. That is sound in the
 *  one direction it can go: `enabled` is computed from the verification states,
 *  a fresh submission has all six at `pending`, and a tenant cannot move one
 *  (0103's trigger). So the worst a tenant can do here is switch its own
 *  restricted activity **off** — which is exactly what replacing a
 *  registration should do, since what was checked is no longer what is on
 *  record. */
export async function recomputeActivityFlags(
  tx: Tx,
  loaded: LoadedRegistration,
  actorId: string | null,
): Promise<void> {
  const orgId = loaded.application.orgId
  if (!orgId) return
  const verified = verifiedStates(loaded)

  for (const declared of loaded.activities) {
    const meta = BUSINESS_ACTIVITIES[declared.activityCode]
    if (!meta?.featureKey || meta.requires.length === 0) continue
    const enabled = outstandingFor(declared.activityCode, verified).length === 0

    const [existing] = await tx
      .select({ id: tenantFeatureFlags.id, enabled: tenantFeatureFlags.enabled })
      .from(tenantFeatureFlags)
      .where(
        and(
          eq(tenantFeatureFlags.orgId, orgId),
          eq(tenantFeatureFlags.key, meta.featureKey),
          eq(tenantFeatureFlags.source, 'override'),
          isNull(tenantFeatureFlags.deletedAt),
        ),
      )
      .limit(1)

    if (!existing) {
      await tx.insert(tenantFeatureFlags).values({
        id: ulid(),
        orgId,
        branchId: null,
        key: meta.featureKey,
        enabled,
        source: 'override',
        createdBy: actorId,
        updatedBy: actorId,
      })
      continue
    }
    if (existing.enabled !== enabled) {
      await tx
        .update(tenantFeatureFlags)
        .set({ enabled, updatedBy: actorId, updatedAt: new Date() })
        .where(eq(tenantFeatureFlags.id, existing.id))
    }
  }
}

/** What a verified state copies onto the organization row.
 *
 *  The only place the claim becomes the record, and it moves one way:
 *
 *   - `legal_registration` verified → the CR number the registration carries;
 *   - `tax` verified → the VAT number, when VAT applies.
 *
 *  Neither copies when the registration holds nothing to copy, and the
 *  trading name is never touched (see the module note). Rejecting a state does
 *  not copy anything back out: a CR number that was right when it was recorded
 *  stays on the invoice identity until somebody changes it deliberately
 *  through `PATCH /organization`, because silently blanking the number every
 *  invoice carries would stop the tenant invoicing as a side effect of a
 *  review. */
export async function applyVerifiedStateToOrganization(
  tx: Tx,
  loaded: LoadedRegistration,
  state: VerificationState,
  status: VerificationStatus,
): Promise<{ crNumber?: string; vatNumber?: string } | null> {
  const orgId = loaded.application.orgId
  if (!orgId || status !== 'verified') return null

  if (state === 'legal_registration' && loaded.application.crNumber) {
    await tx
      .update(organizations)
      .set({ crNumber: loaded.application.crNumber, updatedAt: new Date() })
      .where(eq(organizations.id, orgId))
    return { crNumber: loaded.application.crNumber }
  }
  if (state === 'tax' && loaded.application.vatRequired && loaded.application.vatNumber) {
    await tx
      .update(organizations)
      .set({ vatNumber: loaded.application.vatNumber, updatedAt: new Date() })
      .where(eq(organizations.id, orgId))
    return { vatNumber: loaded.application.vatNumber }
  }
  return null
}

/** The counts an operator triages a queue by. */
export function stateCounts(states: { status: string }[]): {
  pending: number
  verified: number
  rejected: number
  approved: boolean
} {
  let pending = 0
  let verified = 0
  let rejected = 0
  for (const row of states) {
    if (row.status === 'pending' || row.status === 'in_review') pending += 1
    else if (row.status === 'verified') verified += 1
    else if (row.status === 'rejected') rejected += 1
  }
  return { pending, verified, rejected, approved: verified === VERIFICATION_STATES.length }
}
