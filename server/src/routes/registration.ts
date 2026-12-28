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
 *    POST /platform/registrations/:id/cr-number/release     end a CR number's hold
 *    POST /platform/registrations/:id/cr-dispute            rule on a dispute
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
 *
 *  This file is HTTP only: parse, check the grant, open the tenant
 *  transaction and present the registration. The rules are in
 *  `modules/registration/registration.service.ts` and the queries in
 *  `registration.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import type { ZodType } from 'zod'
import {
  LEGAL_ENTITY_TYPE_LABELS,
  VERIFICATION_STATES,
  activityForPath,
  crClaimStateOf,
  crDisputeRuling,
  crNumberRelease,
  platformRegistrationListQuery,
  registrationSubmit,
  ulid as ulidSchema,
  verificationDecision,
  verificationState as verificationStateSchema,
  type CrClaimPolicy,
  type VerificationState,
} from '@salis/contract'
import type { Database } from '../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { ApiError, badRequest, forbidden } from '../http/errors'
import { commercialRegistryAvailability } from '../gov/ports/commercial-registry'
import {
  claimNoteOf,
  decideVerificationState,
  ownRegistration,
  registrationForReview,
  registrationForm,
  registrationQueue,
  releaseCrNumber,
  ruleOnCrDispute,
  runRegistryCheck,
  submitRegistration,
} from '../modules/registration/registration.service'
import { requirePermission } from '../security/permissions'
import { requirePlatformOperator } from '../security/platform'
import {
  activityRefusal,
  addressOf,
  presentActivities,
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

/** A customer-portal or supplier login is not a party to its workshop's
 *  registration. Stated here rather than left to RLS, so the refusal is an
 *  answer instead of a policy violation surfacing as a database error. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'A business registration is an administration view.',
      ar: 'بيانات تسجيل المنشأة مخصصة للإدارة.',
    })
  }
}

/** The body or query, or a 400 naming the first field that failed — or
 *  `field`, when given, if the failure names none (a missing body). */
function parse<T>(schema: ZodType<T>, value: unknown, fallback: string, field?: string): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const path = issue?.path.join('.')
    throw badRequest(issue?.message ?? fallback, field ? path || field : path)
  }
  return parsed.data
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

/* ------------------------------------------------------------- the routes */

export function registerRegistrationRoutes(app: FastifyInstance, deps: RegistrationDeps): void {
  const policy: CrClaimPolicy = deps.crClaimPolicy ?? 'verified_only'
  /* ---------------------------------------------------- the form to fill in */
  app.get('/registration/form', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as { kind?: string }

    return withTenant(deps.db, principal, async (tx) => {
      const found = await registrationForm(tx, principal.orgId, query.kind)
      return {
        kind: found.kind,
        organizationKind: found.organizationKind,
        locations: found.sites.map((row) => ({
          branchId: row.id,
          branchName: row.name,
          address: addressOf(row),
        })),
        /* Null is an honest answer: no industry form is configured for that
         * kind yet, and the screen says so instead of rendering an empty one.
         * Adding one is a `registration_form_definitions` row. */
        form: found.form,
        activities: found.activities,
      }
    })
  })

  /* ------------------------------------------------ this organization's own */
  app.get('/registration', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const { loaded, organizationKind } = await ownRegistration(tx, principal.orgId)
      return {
        registration: loaded ? await present(tx, loaded, policy) : null,
        organizationKind,
      }
    })
  })

  /* --------------------------------------------------------------- submit it */
  app.post('/registration', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')
    const input = parse(registrationSubmit, request.body, 'Invalid registration.')

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(tx, await submitRegistration(tx, principal, input, policy, metaOf(request)), policy),
    )
    reply.code(201)
    return { registration: created }
  })

  /* ------------------------------------------------------- the platform queue */
  app.get('/platform/registrations', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parse(platformRegistrationListQuery, request.query ?? {}, 'Invalid query.')

    return withTenant(deps.db, principal, (tx) =>
      registrationQueue(tx, principal, query, metaOf(request)),
    )
  })

  /* -------------------------------------------------- one registration, full */
  app.get('/platform/registrations/:id', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = idOf(request.params)

    return withTenant(deps.db, principal, async (tx) => {
      const found = await registrationForReview(tx, principal, id, metaOf(request))
      return {
        registration: await present(tx, found.loaded, policy),
        organization: found.organization,
        /* So the screen can disable the automatic check *with a reason*
         * instead of offering an action that always fails. */
        registryCheck: commercialRegistryAvailability(),
        /* Who else names this number. An operator's view only: the tenant's own
         * registration never carries it. */
        crContenders: found.crContenders,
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
    const decision = parse(verificationDecision, request.body, 'Invalid decision.')

    return withTenant(deps.db, principal, async (tx) => ({
      registration: await present(
        tx,
        await decideVerificationState(tx, principal, id, state, decision, policy, metaOf(request)),
        policy,
      ),
    }))
  })

  /* --------------------------------------------- the automatic registry check */
  app.post('/platform/registrations/:id/registry-check', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)

    return withTenant(deps.db, principal, (tx) =>
      runRegistryCheck(tx, principal, id, metaOf(request)),
    )
  })

  /* --------------------------------------------- end a hold on a CR number */
  app.post('/platform/registrations/:id/cr-number/release', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)
    const { reason } = parse(crNumberRelease, request.body, 'Give the reason for the release.', 'reason')

    return withTenant(deps.db, principal, async (tx) => ({
      registration: await present(
        tx,
        await releaseCrNumber(tx, principal, id, reason, metaOf(request)),
        policy,
      ),
    }))
  })

  /* ------------------------------------------------------ rule on a dispute */
  app.post('/platform/registrations/:id/cr-dispute', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = idOf(request.params)
    const { ruling, reason } = parse(crDisputeRuling, request.body, 'Invalid ruling.')

    return withTenant(deps.db, principal, async (tx) => ({
      registration: await present(
        tx,
        await ruleOnCrDispute(tx, principal, id, ruling, reason, metaOf(request)),
        policy,
      ),
    }))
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
