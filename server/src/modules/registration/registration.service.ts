/** Business registration: the rules for submitting a registration and for the
 *  platform deciding its verification states (V5-01, P0-02..P0-07).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `registration.repository.ts`; loading a whole registration and the
 *  activity flags stay in `src/registration/service.ts`, shared with the
 *  activity gate.
 *
 *  **Six states, decided one at a time**, each through
 *  `LIFECYCLES.verificationState`. **A tenant may submit and may never
 *  decide**: the route checks `requirePlatformOperator`, and 0103's trigger
 *  refuses any tenant write to a state except an INSERT at `pending`.
 *
 *  **The government boundary.** The registry check asks the commercial
 *  registry port; with no adapter registered it answers 503 with the reason
 *  in both languages and changes nothing.
 */
import { ulid } from 'ulid'
import {
  BUSINESS_ACTIVITIES,
  registrationFormDefinition,
  validateRegistrationAnswers,
  type PlatformRegistrationListQuery,
  type RegistrationFormDefinition,
  type RegistrationSubmit,
  type VerificationDecision,
  type VerificationState,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { writePlatformAudit } from '../../audit/platform'
import type { Principal, Tx } from '../../db/tenant'
import { commercialRegistryVerifierFor } from '../../gov/ports/commercial-registry'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import type { RequestMeta } from '../../http/context'
import {
  ApiError,
  badRequest,
  conflict,
  externalDependencyUnavailable,
  notFound,
} from '../../http/errors'
import {
  applyVerifiedStateToOrganization,
  initialStateRows,
  loadRegistrationById,
  loadRegistrationByOrg,
  recomputeActivityFlags,
  stateCounts,
  type LoadedRegistration,
} from '../../registration/service'
import { assertTransition } from '../../writers/writers'
import * as repo from './registration.repository'
import type { BranchRecord } from './registration.repository'

export type { LoadedRegistration } from '../../registration/service'
export type { BranchRecord } from './registration.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'business_registration'

/* ──────────────────────────────────────────────────────────────── the form */

/** The active form definition for a kind, parsed through the contract so a
 *  hand-edited row cannot reach a screen as something the renderer does not
 *  understand. */
async function activeForm(tx: Tx, kind: string): Promise<RegistrationFormDefinition | null> {
  const row = await repo.findActiveFormRow(tx, kind)
  if (!row) return null
  const parsed = registrationFormDefinition.safeParse(row)
  if (!parsed.success) {
    throw new ApiError(
      'internal',
      `The registration form for ${kind} is stored in a shape this build cannot render.`,
      { detail: { kind, issues: parsed.error.issues } },
    )
  }
  return parsed.data
}

export interface RegistrationForm {
  kind: string
  organizationKind: string
  sites: BranchRecord[]
  /** Null when no industry form is configured for that kind yet. */
  form: RegistrationFormDefinition | null
  activities: { code: string; label: string; restricted: boolean; requires: string[] }[]
}

/** The form to fill in. A caller may ask for another kind's form — a parts
 *  business deciding which it is — but it registers as its own kind. */
export async function registrationForm(
  tx: Tx,
  orgId: string,
  requestedKind: string | undefined,
): Promise<RegistrationForm> {
  const org = await repo.findOrganizationKind(tx, orgId)
  if (!org) throw notFound('Organization')
  const kind = requestedKind?.trim() || org.kind
  const form = await activeForm(tx, kind)
  /* Locations are branches: the form needs the list to attach a national
   * address to each, and a first-time submitter has no registration yet. */
  const sites = await repo.listOrganizationBranches(tx, orgId)
  return {
    kind,
    organizationKind: org.kind,
    sites,
    form,
    /* What the catalogue says this kind may declare, so the screen never
     * hard-codes the list. */
    activities: Object.entries(BUSINESS_ACTIVITIES)
      .filter(([, meta]) => meta.kinds.includes(kind as never))
      .map(([code, meta]) => ({
        code,
        label: meta.label,
        restricted: meta.requires.length > 0,
        requires: [...meta.requires],
      })),
  }
}

/** This organization's live registration, or null when it never submitted
 *  one — not an error: it is outside the regime and every unrestricted
 *  activity works. */
export async function ownRegistration(
  tx: Tx,
  orgId: string,
): Promise<{ loaded: LoadedRegistration | null; organizationKind: string }> {
  const loaded = await loadRegistrationByOrg(tx, orgId)
  if (loaded) return { loaded, organizationKind: loaded.application.kind }
  const org = await repo.findOrganizationKind(tx, orgId)
  return { loaded: null, organizationKind: org?.kind ?? 'garage' }
}

/* ──────────────────────────────────────────────────────────────── submit */

/** Submits the registration, or replaces the live one. Replacing, not
 *  merging: one legal identity per organization. The new registration gets
 *  six fresh `pending` states. */
export async function submitRegistration(
  tx: Tx,
  principal: Principal,
  input: RegistrationSubmit,
  meta: AuditMeta = {},
): Promise<LoadedRegistration> {
  const org = await repo.findOrganizationKind(tx, principal.orgId)
  if (!org) throw notFound('Organization')

  /* The industry form decides what else had to be answered. A kind with no
   * configured form accepts no answers rather than accepting anything. */
  const form = await activeForm(tx, org.kind)
  if (form) {
    const problems = validateRegistrationAnswers(form, input.answers)
    const first = problems[0]
    if (first) throw badRequest(first.message, `answers.${first.field}`)
  } else if (Object.keys(input.answers).length > 0) {
    throw badRequest(`No registration form is configured for a ${org.kind} yet.`, 'answers')
  }

  /* Only activities this kind may declare. A code from another industry is
   * a client sending the wrong form, not a business doing two things. */
  for (const code of input.activities) {
    if (!BUSINESS_ACTIVITIES[code]!.kinds.includes(org.kind as never)) {
      throw badRequest(
        `${BUSINESS_ACTIVITIES[code]!.label} is not an activity a ${org.kind} registers.`,
        'activities',
      )
    }
  }
  /* A licence held for an activity nobody declared cannot unblock one. */
  for (const licence of input.licences) {
    if (licence.activityCode && !input.activities.includes(licence.activityCode)) {
      throw badRequest('A licence names an activity this registration does not declare.', 'licences')
    }
  }

  /* Locations are branches: every id has to be one of this tenant's own.
   * RLS already confines the read, so a foreign branch and a missing one
   * are the same 404. */
  const branchIds = input.locations.map((location) => location.branchId)
  if (branchIds.length > 0) {
    const own = await repo.countVisibleBranches(tx, branchIds)
    if (own !== new Set(branchIds).size) throw notFound('Branch')
  }

  /* The old row is soft-deleted so the history of what was once claimed
   * survives. Its verification states stay attached to it: a tenant must not
   * be able to erase a rejection by resubmitting. */
  const previous = await loadRegistrationByOrg(tx, principal.orgId)
  const now = new Date()
  if (previous) {
    await repo.retireRegistration(tx, previous.application.id, principal.userId, now)
  }

  const id = ulid()
  const address = input.nationalAddress
  await repo.insertApplication(tx, {
    id,
    orgId: principal.orgId,
    kind: org.kind,
    legalName: input.legalName,
    legalNameAr: input.legalNameAr ?? null,
    legalEntityType: input.legalEntityType,
    crNumber: input.crNumber ?? null,
    crStanding: input.crStanding ?? null,
    crIssuedOn: input.crIssuedOn ?? null,
    crExpiresOn: input.crExpiresOn ?? null,
    vatRequired: input.vatRequired,
    vatNumber: input.vatNumber ?? null,
    /* The intake columns 0000 built the table with: for a registration
     * submitted from a workspace, the representative's details. */
    contactName: input.representative.name,
    phone: input.representative.phone,
    email: input.representative.email,
    city: address?.city ?? null,
    addrBuildingNumber: address?.buildingNumber ?? null,
    addrStreet: address?.street ?? null,
    addrSecondaryNumber: address?.secondaryNumber ?? null,
    addrDistrict: address?.district ?? null,
    addrPostalCode: address?.postalCode ?? null,
    addrShortAddress: address?.shortAddress ?? null,
    formVersion: form?.version ?? 1,
    answers: input.answers,
    notes: input.notes ?? null,
    status: 'pending',
    submittedAt: now,
    submittedBy: principal.userId,
  })

  if (input.activities.length > 0) {
    await repo.insertActivities(
      tx,
      input.activities.map((code) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: null,
        applicationId: id,
        activityCode: code,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
  }
  if (input.licences.length > 0) {
    await repo.insertLicences(
      tx,
      input.licences.map((licence) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: null,
        applicationId: id,
        authority: licence.authority,
        licenceType: licence.licenceType,
        number: licence.number,
        issuedOn: licence.issuedOn ?? null,
        expiresOn: licence.expiresOn ?? null,
        standing: licence.standing ?? null,
        evidenceRef: licence.evidenceRef ?? null,
        activityCode: licence.activityCode ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
  }
  await repo.insertRepresentative(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    applicationId: id,
    name: input.representative.name,
    nameAr: input.representative.nameAr ?? null,
    identityType: input.representative.identityType,
    identityNumber: input.representative.identityNumber,
    position: input.representative.position,
    authorization: input.representative.authorization,
    authorizationRef: input.representative.authorizationRef ?? null,
    authorizationExpiresOn: input.representative.authorizationExpiresOn ?? null,
    phone: input.representative.phone,
    email: input.representative.email ?? null,
    adminPermissions: input.representative.adminPermissions,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  /* The six states, all `pending` — which 0103's trigger allows a tenant. */
  await repo.insertVerificationStates(tx, initialStateRows(principal.orgId, id, principal.userId))

  for (const location of input.locations) {
    await repo.setBranchAddress(tx, location.branchId, location.address, principal.userId)
  }

  const loaded = await loadRegistrationByOrg(tx, principal.orgId)
  if (!loaded) throw new ApiError('internal', 'The registration vanished as it was written.')
  /* A replacement can only take flags away — every state is `pending` again. */
  await recomputeActivityFlags(tx, loaded, principal.userId)

  await writeAudit(tx, {
    actor: principal,
    action: previous ? 'update' : 'create',
    entity: ENTITY,
    entityId: id,
    after: {
      legalName: input.legalName,
      legalEntityType: input.legalEntityType,
      crNumber: input.crNumber ?? null,
      vatRequired: input.vatRequired,
      activities: input.activities,
      licences: input.licences.length,
      replaced: previous?.application.id ?? null,
    },
    reason: previous ? 'registration replaced' : 'registration submitted',
    ...meta,
  })
  return loaded
}

/* ─────────────────────────────────────────────────────── the platform side */

/** A queue row with how many of its six states sit in each status. */
export type QueueEntry = {
  id: string
  orgId: string | null
  orgName: string
  kind: string
  legalName: string
  crNumber: string | null
  submittedAt: string
} & ReturnType<typeof stateCounts>

/** The approval queue across tenants, one page; the read is audited. */
export async function registrationQueue(
  tx: Tx,
  principal: Principal,
  query: PlatformRegistrationListQuery,
  meta: AuditMeta = {},
): Promise<{
  rows: QueueEntry[]
  page: { page: number; pageSize: number; total: number; totalPages: number }
}> {
  const filter = { state: query.state, status: query.status }
  const total = await repo.countQueue(tx, filter)
  const rows = await repo.listQueue(tx, filter, query.page, query.pageSize)
  const states = await repo.listStateStatuses(
    tx,
    rows.map((row) => row.id),
  )

  await writePlatformAudit(tx, {
    actor: principal,
    action: 'read',
    entity: ENTITY,
    entityId: null,
    reason: 'registration queue',
    ...meta,
  })

  return {
    rows: rows.map((row) => ({
      id: row.id,
      orgId: row.orgId,
      orgName: row.orgName,
      kind: row.kind,
      legalName: row.legalName,
      crNumber: row.crNumber,
      submittedAt: (row.submittedAt ?? row.createdAt).toISOString(),
      ...stateCounts(states.filter((state) => state.applicationId === row.id)),
    })),
    page: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}

/** One registration in full for the operator; the read is audited. */
export async function registrationForReview(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<{
  loaded: LoadedRegistration
  organization: { name: string; nameAr: string | null; status: string } | null
}> {
  const loaded = await loadRegistrationById(tx, id)
  if (!loaded) throw notFound('Registration')
  const org = await repo.findOrganizationSummary(tx, loaded.application.orgId ?? '')

  await writePlatformAudit(tx, {
    actor: principal,
    action: 'read',
    entity: ENTITY,
    entityId: id,
    reason: 'registration reviewed',
    ...meta,
  })
  return {
    loaded,
    organization: org ? { name: org.name, nameAr: org.nameAr, status: org.status } : null,
  }
}

/** Decides one verification state. Verifying `legal_registration` or `tax`
 *  copies the CR or VAT number onto the organization; `platform_approval` is
 *  also the registration's headline status. */
export async function decideVerificationState(
  tx: Tx,
  principal: Principal,
  id: string,
  state: VerificationState,
  decision: VerificationDecision,
  meta: AuditMeta = {},
): Promise<LoadedRegistration> {
  const loaded = await loadRegistrationById(tx, id)
  if (!loaded) throw notFound('Registration')
  const existing = loaded.states.find((row) => row.state === state)
  if (!existing) throw notFound('Verification state')

  /* A repeat of the same answer is a 409; a wrong-state move is the
   * lifecycle's 422. */
  if (existing.status === decision.status) {
    throw conflict(`That verification state is already ${decision.status}.`)
  }
  assertTransition('verificationState', existing.status, decision.status)

  const now = new Date()
  const decided = decision.status !== 'pending'
  await repo.updateVerificationState(tx, existing.id, {
    status: decision.status,
    reason: decision.reason?.trim() ?? null,
    decidedBy: decided ? principal.userId : null,
    decidedByName: decided ? (principal.name ?? null) : null,
    decidedAt: decided ? now : null,
    /* `manual` is the truth: a person decided this. `gov_api` is written only
     * by an adapter, and none exists. */
    source: decided ? 'manual' : null,
    updatedBy: principal.userId,
    updatedAt: now,
  })

  if (state === 'platform_approval') {
    await repo.setApplicationReview(tx, loaded.application.id, {
      status:
        decision.status === 'verified'
          ? 'approved'
          : decision.status === 'rejected'
            ? 'rejected'
            : 'pending',
      rejectionReason: decision.status === 'rejected' ? (decision.reason?.trim() ?? null) : null,
      reviewedBy: principal.userId,
      reviewedAt: now,
      updatedAt: now,
    })
  }

  const after = await loadRegistrationById(tx, id)
  if (!after) throw new ApiError('internal', 'The registration vanished mid-decision.')
  const copied = await applyVerifiedStateToOrganization(tx, after, state, decision.status)
  await recomputeActivityFlags(tx, after, principal.userId)

  await writePlatformAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    before: { state, status: existing.status },
    after: { state, status: decision.status, copiedToOrganization: copied },
    reason:
      decision.reason?.trim() ??
      (decision.status === 'in_review' ? 'picked up for review' : 'returned to the queue'),
    ...meta,
  })
  return after
}

/** The automatic commercial-registry check. With no adapter registered this
 *  answers 503 with the reason in both languages and changes nothing. Once an
 *  adapter exists the answer is recorded as evidence; the state is still the
 *  operator's to move (GV-04). */
export async function runRegistryCheck(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<{ check: unknown }> {
  const loaded = await loadRegistrationById(tx, id)
  if (!loaded) throw notFound('Registration')
  if (!loaded.application.crNumber) {
    throw badRequest('This registration carries no commercial registration number to check.')
  }

  try {
    const verifier = commercialRegistryVerifierFor('gov_api')
    const record = await verifier.check({
      crNumber: loaded.application.crNumber,
      legalName: loaded.application.legalName,
      orgId: loaded.application.orgId ?? '',
    })
    await writePlatformAudit(tx, {
      actor: principal,
      action: 'read',
      entity: ENTITY,
      entityId: id,
      after: { registryCheck: record },
      reason: 'commercial registry checked',
      ...meta,
    })
    return { check: record }
  } catch (cause) {
    if (cause instanceof GovAccessNotConfigured) {
      throw externalDependencyUnavailable(cause.messageEn, {
        en: cause.messageEn,
        ar: cause.messageAr,
      })
    }
    throw cause
  }
}
