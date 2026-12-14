/** Business registration and verification states (V5-01, P0-02..P0-07).
 *
 *  The tenant's side — one legal identity, submitted and read back:
 *
 *    GET  /registration/form                 the industry form to fill in
 *    GET  /registration                      this organization's registration
 *    POST /registration                      submit it, or replace it
 *
 *  The platform's side — the manual approval screen's API:
 *
 *    GET  /platform/registrations            the queue, across tenants
 *    GET  /platform/registrations/:id        one registration in full
 *    POST /platform/registrations/:id/verification/:state   decide one state
 *    POST /platform/registrations/:id/registry-check        the automatic check
 *
 *  **Six states, decided one at a time.** Each of the six moves on its own
 *  evidence through `LIFECYCLES.verificationState`; there is no endpoint that
 *  decides more than one, because there is no evidence that settles more than
 *  one. Verifying `legal_registration` copies the submitted CR number onto the
 *  organization and verifying `tax` copies the VAT number
 *  (`registration/service.ts`); nothing else crosses, and the trading name is
 *  never touched.
 *
 *  **A tenant may submit and may never decide.** The routes enforce it (the
 *  decision endpoints are `requirePlatformOperator`), and so does the database:
 *  0103's trigger refuses any write to a verification state outside the
 *  platform scope except an INSERT at `pending`, which is what submitting is.
 *  Two fences, because the second one is the one that still holds when
 *  somebody adds a third route.
 *
 *  **A workspace works before full verification.** Nothing here gates the
 *  product as a whole. `registerActivityGate` refuses only the *restricted*
 *  activities (`BUSINESS_ACTIVITIES`), and only for an organization that has
 *  submitted a registration: an organization outside the regime is not
 *  refused, for the same reason a missing feature-flag row is not read as off.
 *
 *  **The government boundary.** `POST .../registry-check` is where an
 *  automatic commercial-registry check would happen. No adapter is registered,
 *  so it answers 503 `external_dependency_unavailable` with the reason in both
 *  languages and changes nothing — the platform has no government access, so
 *  no authority was asked and no result is invented. The port and the open
 *  questions are `src/gov/ports/commercial-registry.ts` and
 *  `docs/gov-access/commercial-registry.md` (register row G-05, GV-04).
 *
 *  Money: none.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  BUSINESS_ACTIVITIES,
  CR_NUMBER_TAKEN_MESSAGE,
  LEGAL_ENTITY_TYPE_LABELS,
  VERIFICATION_STATES,
  activityForPath,
  platformRegistrationListQuery,
  registrationFormDefinition,
  registrationSubmit,
  ulid as ulidSchema,
  CR_CLAIM_NOTES,
  CR_HOLD_VERIFIED_MESSAGE,
  CR_NUMBER_HELD_MESSAGE,
  crDisputeRuling,
  crNumberRelease,
  crClaimStateOf,
  type CrClaimPolicy,
  type CrContenderRow,
  validateRegistrationAnswers,
  verificationDecision,
  verificationState as verificationStateSchema,
  type RegistrationFormDefinition,
  type VerificationState,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { writePlatformAudit } from '../audit/platform'
import type { Database } from '../db/client'
import {
  branches,
  garageApplications,
  organizationActivities,
  organizationLicences,
  organizationRepresentatives,
  organizationVerificationStates,
  organizations,
  registrationFormDefinitions,
} from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { ApiError, badRequest, conflict, externalDependencyUnavailable, forbidden, notFound } from '../http/errors'
import {
  commercialRegistryAvailability,
  commercialRegistryVerifierFor,
} from '../gov/ports/commercial-registry'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { requirePermission } from '../security/permissions'
import { requirePlatformOperator } from '../security/platform'
import { assertTransition } from '../writers'
import {
  activityRefusal,
  addressOf,
  applyVerifiedStateToOrganization,
  initialStateRows,
  loadRegistrationById,
  loadRegistrationByOrg,
  presentActivities,
  recomputeActivityFlags,
  stateCounts,
  type LoadedRegistration,
} from '../registration/service'

export interface RegistrationDeps {
  db: Database
  /** When a CR number becomes held (`CR_CLAIM_POLICY`). Absent means the default
   *  policy, `verified_only`. */
  crClaimPolicy?: CrClaimPolicy
}

/** The module the registration is administered under. A legal identity is
 *  organization administration — the same grant `PATCH /organization` needs to
 *  record a VAT number — not a workshop or finance concern. */
const MODULE = 'admin'
const ENTITY = 'business_registration'

/** A customer-portal or supplier login is not a party to its workshop's
 *  registration. Stated here rather than left to RLS, so the refusal is an
 *  answer instead of a policy violation surfacing as a database error. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('A business registration is an administration view.')
  }
}

/* ------------------------------------------------------------- presentation */

/** The registration as both sides read it. The representative's identity
 *  number comes back as its last four characters only: the whole number is
 *  personal data neither screen needs, and the operator deciding
 *  `representative` reads the document, not this field. */
async function present(tx: Tx, loaded: LoadedRegistration, policy: CrClaimPolicy) {
  const app = loaded.application
  const activities = await presentActivities(tx, loaded)
  const rep = loaded.representative
  return {
    id: app.id,
    orgId: app.orgId,
    kind: app.kind,
    legalName: app.legalName,
    legalNameAr: app.legalNameAr,
    legalEntityType: app.legalEntityType,
    legalEntityLabel: app.legalEntityType
      ? LEGAL_ENTITY_TYPE_LABELS[app.legalEntityType as keyof typeof LEGAL_ENTITY_TYPE_LABELS] ?? app.legalEntityType
      : null,
    crNumber: app.crNumber,
    crClaim: {
      state: crClaimStateOf(app),
      note: claimNoteOf(crClaimStateOf(app)),
      policy,
      releasedAt: app.crReleasedAt?.toISOString() ?? null,
      releaseReason: app.crReleaseReason,
      disputeOpenedAt: app.crDisputeOpenedAt?.toISOString() ?? null,
    },
    crStanding: app.crStanding,
    crIssuedOn: app.crIssuedOn,
    crExpiresOn: app.crExpiresOn,
    vatRequired: app.vatRequired,
    vatNumber: app.vatNumber,
    nationalAddress: addressOf(app),
    notes: app.notes,
    answers: app.answers ?? {},
    formVersion: app.formVersion,
    submittedAt: app.submittedAt?.toISOString() ?? app.createdAt.toISOString(),
    version: app.version,
    activities,
    licences: loaded.licences.map((row) => ({
      id: row.id,
      authority: row.authority,
      licenceType: row.licenceType,
      number: row.number,
      issuedOn: row.issuedOn,
      expiresOn: row.expiresOn,
      standing: row.standing,
      evidenceRef: row.evidenceRef,
      activityCode: row.activityCode,
    })),
    locations: loaded.locations.map((location) => ({
      branchId: location.branchId,
      branchName: location.branchName,
      address: addressOf(location.row),
    })),
    representative: rep
      ? {
          id: rep.id,
          name: rep.name,
          nameAr: rep.nameAr,
          identityType: rep.identityType,
          identityLast4: rep.identityNumber.slice(-4),
          position: rep.position,
          authorization: rep.authorization,
          authorizationRef: rep.authorizationRef,
          authorizationExpiresOn: rep.authorizationExpiresOn,
          phone: rep.phone,
          email: rep.email,
          adminPermissions: rep.adminPermissions ?? [],
        }
      : null,
    /* Always all six, in the declared order, including the ones nobody has
     * touched: a state missing from the list would read as "not applicable"
     * when it means "not looked at". */
    verification: VERIFICATION_STATES.map((state) => {
      const row = loaded.states.find((candidate) => candidate.state === state)
      return {
        state,
        status: row?.status ?? 'pending',
        reason: row?.reason ?? null,
        decidedBy: row?.decidedBy ?? null,
        decidedByName: row?.decidedByName ?? null,
        decidedAt: row?.decidedAt?.toISOString() ?? null,
        source: row?.source ?? null,
        updatedAt: (row?.updatedAt ?? app.updatedAt).toISOString(),
      }
    }),
  }
}

/** The active form definition for a kind, parsed through the contract so a
 *  hand-edited row cannot reach a screen as something the renderer does not
 *  understand. */
async function activeForm(tx: Tx, kind: string): Promise<RegistrationFormDefinition | null> {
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

/* ------------------------------------------------------------- the routes */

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
function isCrNumberTaken(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') return candidate.constraint_name === CR_NUMBER_INDEX
    current = (current as { cause?: unknown }).cause
  }
  return false
}

/** What the tenant is told about a number it does not hold. */
function claimNoteOf(state: ReturnType<typeof crClaimStateOf>) {
  return state === 'unheld' || state === 'disputed' || state === 'released' ? CR_CLAIM_NOTES[state] : null
}

/** Makes this registration the holder of its number, or says who stands in the
 *  way. The 23505 aborts the transaction, so the caller's only move is to
 *  throw, which rolls everything back: nothing is half-held. Used where a
 *  registration earns the hold — a legal-registration verification, a reopened
 *  rejection, an upheld dispute. */
async function acquireHold(tx: Tx, applicationId: string): Promise<void> {
  try {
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
  } catch (error) {
    if (isCrNumberTaken(error)) {
      throw new ApiError('conflict', CR_NUMBER_HELD_MESSAGE.en, {
        field: 'crNumber',
        messages: CR_NUMBER_HELD_MESSAGE,
      })
    }
    throw error
  }
}

/** The other live registrations naming the same number, for an operator. */
async function contendersOf(tx: Tx, app: typeof garageApplications.$inferSelect): Promise<CrContenderRow[]> {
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

export function registerRegistrationRoutes(app: FastifyInstance, deps: RegistrationDeps): void {
  const policy: CrClaimPolicy = deps.crClaimPolicy ?? 'verified_only'
  /* ---------------------------------------------------- the form to fill in */
  app.get('/registration/form', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as { kind?: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [org] = await tx
        .select({ kind: organizations.kind })
        .from(organizations)
        .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
        .limit(1)
      if (!org) throw notFound('Organization')
      /* A caller may ask for another kind's form — a parts business deciding
       * which it is before it commits — but what it registers as is its own
       * `kind`, which the submission reads from the organization row. */
      const kind = query.kind?.trim() || org.kind
      const form = await activeForm(tx, kind)
      /* The organization's own sites, because locations *are* branches: the
       * form needs the list to attach a national address to each, and a
       * first-time submitter has no registration to read it from yet. */
      const sites = await tx
        .select()
        .from(branches)
        .where(and(eq(branches.orgId, principal.orgId), isNull(branches.deletedAt)))
        .orderBy(branches.name)
      return {
        kind,
        organizationKind: org.kind,
        locations: sites.map((row) => ({
          branchId: row.id,
          branchName: row.name,
          address: addressOf(row),
        })),
        /* Null is an honest answer: no industry form is configured for that
         * kind yet, and the screen says so instead of rendering an empty one.
         * Adding one is a `registration_form_definitions` row. */
        form,
        /* What the catalogue says this kind may declare, and what each needs.
         * Sent with the form so the screen never hard-codes the list. */
        activities: Object.entries(BUSINESS_ACTIVITIES)
          .filter(([, meta]) => meta.kinds.includes(kind as never))
          .map(([code, meta]) => ({
            code,
            label: meta.label,
            restricted: meta.requires.length > 0,
            requires: [...meta.requires],
          })),
      }
    })
  })

  /* ------------------------------------------------ this organization's own */
  app.get('/registration', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationByOrg(tx, principal.orgId)
      if (!loaded) {
        /* Never submitted. Not an error — the organization is outside the
         * registration regime, every unrestricted activity works, and the
         * screen renders an invitation. */
        const [org] = await tx
          .select({ kind: organizations.kind })
          .from(organizations)
          .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
          .limit(1)
        return { registration: null, organizationKind: org?.kind ?? 'garage' }
      }
      return {
        registration: await present(tx, loaded, policy),
        organizationKind: loaded.application.kind,
      }
    })
  })

  /* --------------------------------------------------------------- submit it */
  app.post('/registration', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')
    const parsed = registrationSubmit.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid registration.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [org] = await tx
        .select({ id: organizations.id, kind: organizations.kind })
        .from(organizations)
        .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
        .limit(1)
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
          throw badRequest(
            'A licence names an activity this registration does not declare.',
            'licences',
          )
        }
      }

      /* Locations are branches: every id has to be one of this tenant's own.
       * RLS already confines the read, so a foreign branch and a missing one
       * are the same 404. */
      const branchIds = input.locations.map((location) => location.branchId)
      if (branchIds.length > 0) {
        const own = await tx
          .select({ id: branches.id })
          .from(branches)
          .where(and(inArray(branches.id, branchIds), isNull(branches.deletedAt)))
        if (own.length !== new Set(branchIds).size) throw notFound('Branch')
      }

      /* Replacing, not merging: one legal identity per organization. The old
       * row is soft-deleted so the history of what was once claimed survives,
       * and its children go with it — the partial unique indexes are all on
       * `deleted_at IS NULL`, so the new row can take the same keys. */
      const previous = await loadRegistrationByOrg(tx, principal.orgId)
      const now = new Date()
      if (previous) {
        for (const table of [
          organizationActivities,
          organizationLicences,
          organizationRepresentatives,
        ] as const) {
          await tx
            .update(table)
            .set({ deletedAt: now, updatedBy: principal.userId })
            .where(eq(table.applicationId, previous.application.id))
        }
        /* The old verification states are **left as they are**, attached to
         * the superseded registration: they are the record of what was
         * checked, and a tenant must not be able to erase a rejection by
         * resubmitting. They go out of view with their application — every
         * read here loads the live row — and the new registration gets six
         * fresh `pending` rows, because what was checked is no longer what is
         * on record. 0103's trigger would refuse a tenant touching them
         * anyway, and nothing here tries. */
        await tx
          .update(garageApplications)
          .set({ deletedAt: now, updatedAt: now, status: 'superseded' })
          .where(eq(garageApplications.id, previous.application.id))
      }

      const id = ulid()
      const address = input.nationalAddress
      const application = {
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
        /* The intake columns 0000 built the table with. For a registration
         * submitted from a workspace they are the representative's details:
         * the person who filed it is the person to come back to. */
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
      }
      /* Claiming a number is not the same as holding it. `first_claim` holds on
       * submission; `verified_only` holds nothing until an operator verifies
       * the legal registration; `dispute` tries to hold and, when another
       * registration already does, is accepted as an open dispute instead of
       * refused. The attempt runs in a savepoint so a refused hold does not
       * abort the registration being filed. */
      if (!input.crNumber || policy === 'verified_only') {
        await tx.insert(garageApplications).values({ ...application, crNumberHold: false })
      } else if (policy === 'first_claim') {
        await tx.insert(garageApplications).values({ ...application, crNumberHold: true })
      } else {
        try {
          await tx.transaction(async (sp) => {
            await sp.insert(garageApplications).values({ ...application, crNumberHold: true })
          })
        } catch (error) {
          if (!isCrNumberTaken(error)) throw error
          await tx.insert(garageApplications).values({
            ...application,
            crNumberHold: false,
            crDisputeState: 'open',
            crDisputeOpenedAt: now,
          })
        }
      }

      if (input.activities.length > 0) {
        await tx.insert(organizationActivities).values(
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
        await tx.insert(organizationLicences).values(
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
      await tx.insert(organizationRepresentatives).values({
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

      /* The six states, all `pending`. Inserted by the tenant, which 0103's
       * trigger allows precisely because the status is `pending`. */
      await tx.insert(organizationVerificationStates).values(
        initialStateRows(principal.orgId, id, principal.userId),
      )

      /* Each location's national address onto its branch row. */
      for (const location of input.locations) {
        await tx
          .update(branches)
          .set({
            addrBuildingNumber: location.address.buildingNumber,
            addrStreet: location.address.street,
            addrSecondaryNumber: location.address.secondaryNumber ?? null,
            addrDistrict: location.address.district,
            addrPostalCode: location.address.postalCode,
            addrShortAddress: location.address.shortAddress ?? null,
            city: location.address.city,
            updatedBy: principal.userId,
          })
          .where(eq(branches.id, location.branchId))
      }

      const loaded = await loadRegistrationByOrg(tx, principal.orgId)
      if (!loaded) throw new ApiError('internal', 'The registration vanished as it was written.')
      /* A replacement can only take flags away — every state is `pending`
       * again — and leaving them on would let a licence that is being
       * re-reviewed keep its activity open. */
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
        ...metaOf(request),
      })

      return present(tx, loaded, policy)
    }).catch((error: unknown) => {
      /* The number belongs to another live registration. 409, both languages,
       * bound to the CR field — and nothing about whose it is: this is the
       * answer a stranger would get, so it must not work as a directory of
       * other workshops. The transaction rolled back, so the organization's
       * own earlier registration is exactly as it was. */
      if (isCrNumberTaken(error)) {
        throw new ApiError('conflict', CR_NUMBER_TAKEN_MESSAGE.en, {
          field: 'crNumber',
          messages: CR_NUMBER_TAKEN_MESSAGE,
        })
      }
      throw error
    })

    reply.code(201)
    return { registration: created }
  })

  /* ------------------------------------------------------- the platform queue */
  app.get('/platform/registrations', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const parsed = platformRegistrationListQuery.safeParse(request.query ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.'))
    }
    const query = parsed.data

    return withTenant(deps.db, principal, async (tx) => {
      /* The filter is a state's status, so it is an EXISTS over the state rows
       * rather than a join: a registration matches when *one* of its six
       * states does, and joining would return it once per matching row. */
      const matching =
        query.state || query.status
          ? sql`exists (
              select 1 from organization_verification_states v
               where v.application_id = garage_applications.id
                 and v.deleted_at is null
                 ${query.state ? sql`and v.state = ${query.state}` : sql``}
                 ${query.status ? sql`and v.status = ${query.status}` : sql``})`
          : sql`true`

      const where = and(
        isNull(garageApplications.deletedAt),
        sql`${garageApplications.orgId} is not null`,
        matching,
      )

      const [{ total }] = (await tx
        .select({ total: sql<number>`count(*)`.mapWith(Number) })
        .from(garageApplications)
        .where(where)) as { total: number }[]

      const rows = await tx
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
        .where(where)
        .orderBy(desc(garageApplications.submittedAt), asc(garageApplications.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize)

      const ids = rows.map((row) => row.id)
      const states = ids.length
        ? await tx
            .select({
              applicationId: organizationVerificationStates.applicationId,
              status: organizationVerificationStates.status,
            })
            .from(organizationVerificationStates)
            .where(
              and(
                inArray(organizationVerificationStates.applicationId, ids),
                isNull(organizationVerificationStates.deletedAt),
              ),
            )
        : []

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'read',
        entity: ENTITY,
        entityId: null,
        reason: 'registration queue',
        ...metaOf(request),
      })

      return {
        rows: rows.map((row) => {
          const counts = stateCounts(states.filter((state) => state.applicationId === row.id))
          return {
            id: row.id,
            orgId: row.orgId,
            orgName: row.orgName,
            kind: row.kind,
            legalName: row.legalName,
            crNumber: row.crNumber,
            submittedAt: (row.submittedAt ?? row.createdAt).toISOString(),
            ...counts,
          }
        }),
        page: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      }
    })
  })

  /* -------------------------------------------------- one registration, full */
  app.get('/platform/registrations/:id', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = idOf(request.params)

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationById(tx, id)
      if (!loaded) throw notFound('Registration')
      const [org] = await tx
        .select({ name: organizations.name, nameAr: organizations.nameAr, status: organizations.status })
        .from(organizations)
        .where(eq(organizations.id, loaded.application.orgId ?? ''))
        .limit(1)

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'read',
        entity: ENTITY,
        entityId: id,
        reason: 'registration reviewed',
        ...metaOf(request),
      })

      return {
        registration: await present(tx, loaded, policy),
        organization: org ? { name: org.name, nameAr: org.nameAr, status: org.status } : null,
        /* So the screen can disable the automatic check *with a reason*
         * instead of offering an action that always fails. */
        registryCheck: commercialRegistryAvailability(),
        /* Who else names this number. An operator's view only: the tenant's own
         * registration never carries it. */
        crContenders: await contendersOf(tx, loaded.application),
      }
    })
  })

  /* ------------------------------------------------------- decide one state */
  app.post('/platform/registrations/:id/verification/:state', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)
    const stateParsed = verificationStateSchema.safeParse(
      (request.params as { state?: string }).state,
    )
    if (!stateParsed.success) throw badRequest('That is not one of the verification states.', 'state')
    const state: VerificationState = stateParsed.data

    const parsed = verificationDecision.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const decision = parsed.data

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationById(tx, id)
      if (!loaded) throw notFound('Registration')
      const existing = loaded.states.find((row) => row.state === state)
      if (!existing) throw notFound('Verification state')

      /* A repeat of the same answer is a 409, the way every other same-state
       * action in this API is: the thing already happened and the client's
       * answer is to reload. A wrong-state move is the lifecycle's 422. */
      if (existing.status === decision.status) {
        throw conflict(`That verification state is already ${decision.status}.`)
      }
      assertTransition('verificationState', existing.status, decision.status)

      const now = new Date()
      const decided = decision.status !== 'pending'
      await tx
        .update(organizationVerificationStates)
        .set({
          status: decision.status,
          reason: decision.reason?.trim() ?? null,
          decidedBy: decided ? principal.userId : null,
          decidedByName: decided ? principal.name ?? null : null,
          decidedAt: decided ? now : null,
          /* `manual` is the truth: a person decided this. `gov_api` is written
           * only by an adapter, and none exists. */
          source: decided ? 'manual' : null,
          updatedBy: principal.userId,
          updatedAt: now,
        })
        .where(eq(organizationVerificationStates.id, existing.id))

      /* `platform_approval` is also the registration's own headline status, so
       * the row 0000 built keeps meaning what it says. */
      if (state === 'platform_approval') {
        await tx
          .update(garageApplications)
          .set({
            status:
              decision.status === 'verified'
                ? 'approved'
                : decision.status === 'rejected'
                  ? 'rejected'
                  : 'pending',
            rejectionReason: decision.status === 'rejected' ? decision.reason?.trim() ?? null : null,
            reviewedBy: principal.userId,
            reviewedAt: now,
            updatedAt: now,
          })
          .where(eq(garageApplications.id, loaded.application.id))
      }

      /* The hold follows the decision. A rejection ends it — a rejected claim
       * must not keep a number from the business that owns it. Verifying the
       * legal registration earns it, under every policy: it is the one basis
       * that is exclusive. Reopening a rejection earns it back only under
       * `first_claim`, where a submission holds; a collision refuses the
       * decision with the operator's message and rolls the whole thing back. */
      const legalNow = loaded.states.find((row) => row.state === 'legal_registration')
      if (
        state === 'platform_approval' &&
        decision.status === 'rejected' &&
        legalNow?.status !== 'verified'
      ) {
        /* A verified number stays held: rejecting the platform approval does
         * not undo the legal verification, and releasing here would let a
         * second registration verify the same number. */
        await tx
          .update(garageApplications)
          .set({ crNumberHold: false, updatedAt: now })
          .where(eq(garageApplications.id, loaded.application.id))
      }
      if (
        (state === 'legal_registration' && decision.status === 'verified') ||
        (state === 'platform_approval' &&
          decision.status !== 'rejected' &&
          existing.status === 'rejected' &&
          policy === 'first_claim')
      ) {
        await acquireHold(tx, loaded.application.id)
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
        ...metaOf(request),
      })

      return { registration: await present(tx, after, policy) }
    })
  })

  /* --------------------------------------------- end a hold on a CR number */
  app.post('/platform/registrations/:id/cr-number/release', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)
    const parsed = crNumberRelease.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Give the reason for the release.', issue?.path.join('.') || 'reason')
    }
    const reason = parsed.data.reason

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationById(tx, id)
      if (!loaded) throw notFound('Registration')
      const app_ = loaded.application
      if (!app_.crNumberHold) throw conflict('This registration does not hold its commercial registration number.')
      /* A verified number is the exclusive one. Taking it away is changing a
       * verification, which has its own route and its own reasons. */
      const legal = loaded.states.find((row) => row.state === 'legal_registration')
      if (legal?.status === 'verified') {
        throw new ApiError('conflict', CR_HOLD_VERIFIED_MESSAGE.en, {
          field: 'crNumber',
          messages: CR_HOLD_VERIFIED_MESSAGE,
        })
      }

      const now = new Date()
      await tx
        .update(garageApplications)
        .set({
          crNumberHold: false,
          crReleasedAt: now,
          crReleasedBy: principal.userId,
          crReleaseReason: reason,
          updatedAt: now,
        })
        .where(eq(garageApplications.id, app_.id))

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: id,
        before: { crNumber: app_.crNumber, crNumberHold: true },
        after: { crNumber: app_.crNumber, crNumberHold: false },
        reason: `commercial registration number released: ${reason}`,
        ...metaOf(request),
      })

      const after = await loadRegistrationById(tx, id)
      if (!after) throw new ApiError('internal', 'The registration vanished mid-release.')
      return { registration: await present(tx, after, policy) }
    })
  })

  /* ------------------------------------------------------ rule on a dispute */
  app.post('/platform/registrations/:id/cr-dispute', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)
    const parsed = crDisputeRuling.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid ruling.', issue?.path.join('.'))
    }
    const { ruling, reason } = parsed.data

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationById(tx, id)
      if (!loaded) throw notFound('Registration')
      const claim = loaded.application
      if (claim.crDisputeState !== 'open') throw conflict('This registration has no open dispute.')
      const now = new Date()

      if (ruling === 'uphold') {
        /* The holder loses the number, unless a verification stands behind it:
         * a verified number is exclusive, and that is not this route's call. */
        const others = (await contendersOf(tx, claim)).filter((row) => row.holdsNumber)
        if (others.some((row) => row.legalRegistrationVerified)) {
          throw new ApiError('conflict', CR_HOLD_VERIFIED_MESSAGE.en, {
            field: 'crNumber',
            messages: CR_HOLD_VERIFIED_MESSAGE,
          })
        }
        for (const holder of others) {
          await tx
            .update(garageApplications)
            .set({
              crNumberHold: false,
              crReleasedAt: now,
              crReleasedBy: principal.userId,
              crReleaseReason: `lost a dispute: ${reason}`,
              updatedAt: now,
            })
            .where(eq(garageApplications.id, holder.id))
          await writePlatformAudit(tx, {
            actor: principal,
            action: 'update',
            entity: ENTITY,
            entityId: holder.id,
            before: { crNumber: claim.crNumber, crNumberHold: true },
            after: { crNumber: claim.crNumber, crNumberHold: false },
            reason: `commercial registration number awarded to another claim: ${reason}`,
            ...metaOf(request),
          })
        }
        await acquireHold(tx, claim.id)
      }
      await tx
        .update(garageApplications)
        .set({
          crDisputeState: ruling === 'uphold' ? 'upheld' : 'dismissed',
          updatedAt: now,
        })
        .where(eq(garageApplications.id, claim.id))

      await writePlatformAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: id,
        before: { crDisputeState: 'open' },
        after: { crDisputeState: ruling === 'uphold' ? 'upheld' : 'dismissed' },
        reason: `commercial registration number dispute ${ruling === 'uphold' ? 'upheld' : 'dismissed'}: ${reason}`,
        ...metaOf(request),
      })

      const after = await loadRegistrationById(tx, id)
      if (!after) throw new ApiError('internal', 'The registration vanished mid-ruling.')
      return { registration: await present(tx, after, policy) }
    })
  })

  /* --------------------------------------------- the automatic registry check */
  app.post('/platform/registrations/:id/registry-check', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)

    return withTenant(deps.db, principal, async (tx) => {
      const loaded = await loadRegistrationById(tx, id)
      if (!loaded) throw notFound('Registration')
      if (!loaded.application.crNumber) {
        throw badRequest('This registration carries no commercial registration number to check.')
      }

      /* The boundary. No adapter is registered, so this raises, the route
       * answers 503 with the reason in both languages, and nothing about the
       * registration changes. An operator can still verify the state from the
       * documents — which is what the refusal says. */
      try {
        const verifier = commercialRegistryVerifierFor('gov_api')
        const record = await verifier.check({
          crNumber: loaded.application.crNumber,
          legalName: loaded.application.legalName,
          orgId: loaded.application.orgId ?? '',
        })
        /* Reached only once an adapter exists. The answer is recorded as
         * evidence for the operator, and the state is still theirs to move:
         * an automatic check that decided a verification on its own would be
         * the thing GV-04 has to be allowed to do deliberately, not a side
         * effect of this route shipping first. */
        await writePlatformAudit(tx, {
          actor: principal,
          action: 'read',
          entity: ENTITY,
          entityId: id,
          after: { registryCheck: record },
          reason: 'commercial registry checked',
          ...metaOf(request),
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
    })
  })
}

/** The `:id` path parameter, validated as a ULID so a malformed id is a 400
 *  rather than a query against nothing. */
function idOf(params: unknown): string {
  const raw = (params as { id?: string }).id ?? ''
  const parsed = ulidSchema.safeParse(raw)
  if (!parsed.success) throw badRequest('That is not a registration id.', 'id')
  return parsed.data
}

/* ------------------------------------------------------- the restricted gate */

/** Refuses a request to a restricted activity the organization may not do yet.
 *
 *  Register this **before** the routes it covers: a Fastify hook only applies
 *  to routes added to the scope after it, which is the same arrangement
 *  `registerFeatureGate` depends on.
 *
 *  What it refuses, and what it does not:
 *
 *   - a path that belongs to no restricted activity goes through untouched;
 *   - an organization with no registration goes through untouched — it is
 *     outside the regime, and a workspace works before verification;
 *   - a registration that does not declare the activity, one whose required
 *     states are not all verified, and one whose OC-04 flag is off are each
 *     refused with `feature_not_enabled` (403) and a message that names what
 *     is outstanding.
 *
 *  The registration is read under the organization's own context rather than
 *  the caller's, for the reason `registerFeatureGate` gives: reading as the
 *  caller would make the gate fail open for exactly the principals whose RLS
 *  returns nothing. The organization id comes from the verified principal,
 *  never from the request. */
export function registerActivityGate(
  app: FastifyInstance,
  deps: RegistrationDeps,
  apiPrefix: string,
): void {
  app.addHook('preHandler', async (request) => {
    const principal = request.principal
    if (!principal) return
    const path = (request.url.split('?')[0] ?? '').replace(apiPrefix, '')
    const code = activityForPath(path)
    if (!code) return

    const reader = systemPrincipal(principal.orgId, principal.userId)
    const refusal = await withTenant(deps.db, reader, (tx) =>
      activityRefusal(tx, principal.orgId, code),
    )
    if (!refusal) return
    throw new ApiError('feature_not_enabled', refusal.reason, {
      detail: { activity: code, outstanding: refusal.outstanding },
    })
  })
}
