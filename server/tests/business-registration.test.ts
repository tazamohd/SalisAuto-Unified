/** V5-01: business registration and the six verification states.
 *
 *  What these tests pin down, in one line each:
 *
 *  - a registration is submitted once per organization: resubmitting
 *    **replaces** it, and the superseded row keeps what was checked;
 *  - the six states start `pending` and **move independently** — verifying the
 *    tax registration leaves the other five exactly where they were;
 *  - a **restricted activity is refused** until every state it requires is
 *    verified, and allowed the moment they are, with the OC-04 flag
 *    (`tenant_feature_flags`) written by the approval and read by the gate;
 *  - an **unrestricted** activity is never gated: the workspace works while
 *    the registration is still being read;
 *  - a **tenant cannot verify itself** — not through the route (403) and not
 *    through the database either (0103's trigger, SQLSTATE 42501);
 *  - verifying `legal_registration` copies the CR number onto the
 *    organization and verifying `tax` copies the VAT number;
 *  - the **automatic registry check is refused explicitly**: 503, the
 *    contract's `external_dependency_unavailable`, a reason in both languages,
 *    and the registration left exactly as it was;
 *  - the industry form is **configuration**: it comes from the table, and an
 *    answer it does not ask for is refused.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { garageApplications, organizationVerificationStates, organizations } from '../src/db/schema'
import { applyTenantContext } from '../src/db/tenant'
import {
  CR_CLAIM_NOTES,
  CR_HOLD_VERIFIED_MESSAGE,
  CR_NUMBER_HELD_MESSAGE,
  CR_NUMBER_TAKEN_MESSAGE,
  platformRegistrationRow,
  registrationRow,
  type CrClaimPolicy,
} from '@salis/contract'
import { buildApp } from '../src/app'
import {
  registerCommercialRegistryVerifier,
  unregisterCommercialRegistryVerifier,
} from '../src/gov/ports/commercial-registry'
import { startHarness, SEED, type Harness } from './harness'
import { requester } from './workshop-ops-b-helpers'

let harness: Harness
let api: ReturnType<typeof requester>
/** The app exactly as the environment builds it, with no policy chosen. */
let defaultApi: ReturnType<typeof requester>
let pinned: Awaited<ReturnType<typeof buildApp>>
let owner: string
let operator: string
/** The CR numbers the fake adapter was asked about. */
const asked: string[] = []

/** A whole valid submission. Each case overrides the part it is about. */
function submission(overrides: Record<string, unknown> = {}) {
  return {
    legalName: 'Al Salis Workshop Establishment',
    legalNameAr: 'مؤسسة ورشة الساليس',
    legalEntityType: 'establishment',
    crNumber: '1010101010',
    crStanding: 'active',
    crIssuedOn: '2024-01-01',
    crExpiresOn: '2027-01-01',
    vatRequired: true,
    vatNumber: '300000000000003',
    nationalAddress: {
      buildingNumber: '1234',
      street: 'King Abdullah Road',
      district: 'Al Olaya',
      city: 'Riyadh',
      postalCode: '12211',
    },
    activities: ['general_repair', 'periodic_inspection'],
    licences: [
      {
        authority: 'Vehicle inspection authority',
        licenceType: 'Periodic inspection licence',
        number: 'PI-55512',
        issuedOn: '2025-02-01',
        expiresOn: '2027-02-01',
        standing: 'active',
        evidenceRef: 'cabinet 3, file 12',
        activityCode: 'periodic_inspection',
      },
    ],
    locations: [
      {
        branchId: SEED.mainBranchId,
        address: {
          buildingNumber: '4321',
          street: 'Industrial Street',
          district: 'Al Sulay',
          city: 'Riyadh',
          postalCode: '14271',
          shortAddress: 'RRAB4321',
        },
      },
    ],
    representative: {
      name: 'Motaz Al-Harbi',
      identityType: 'national_id',
      identityNumber: '1098765432',
      position: 'General manager',
      authorization: 'cr_manager',
      phone: '0551234567',
      email: 'motaz@example.sa',
      adminPermissions: ['admin', 'workshop'],
    },
    answers: {
      bay_count: 6,
      technician_count: 11,
      civil_defence_certificate: true,
      municipality_licence_number: 'MUN-7781',
    },
    ...overrides,
  }
}

/** Submits a registration as the owner and returns its id. */
async function submit(overrides: Record<string, unknown> = {}): Promise<string> {
  const response = await api.post('/registration', owner, submission(overrides))
  expect(response.statusCode, response.body).toBe(201)
  return response.json().registration.id as string
}

/** Decides one state as the platform operator. */
function decide(id: string, state: string, body: Record<string, unknown>) {
  return api.post(`/platform/registrations/${id}/verification/${state}`, operator, body)
}

/** The six states of a registration, as `{ state: status }`. */
async function statuses(id: string): Promise<Record<string, string>> {
  const response = await api.get(`/platform/registrations/${id}`, operator)
  expect(response.statusCode, response.body).toBe(200)
  const rows = response.json().registration.verification as { state: string; status: string }[]
  return Object.fromEntries(rows.map((row) => [row.state, row.status]))
}

/** Verifies every state a restricted activity requires. */
async function approve(id: string, states: string[]): Promise<void> {
  for (const state of states) {
    const response = await decide(id, state, { status: 'verified', reason: 'documents seen' })
    expect(response.statusCode, response.body).toBe(200)
  }
}

/** Clears the registration between cases, so each starts from "never
 *  submitted". Done through the platform plane: the rows are the tenant's, and
 *  0103's trigger reserves a verification-state write to the platform scope. */
async function clearRegistrations(): Promise<void> {
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`delete from organization_verification_states`)
    await tx.execute(sql`delete from organization_activities`)
    await tx.execute(sql`delete from organization_licences`)
    await tx.execute(sql`delete from organization_representatives`)
    await tx.execute(sql`delete from garage_applications`)
    await tx.execute(sql`delete from tenant_feature_flags where source = 'override'`)
  })
}

beforeAll(async () => {
  harness = await startHarness()
  /* The default policy is `verified_only` (see the last describe). The cases
   * written for 0179 — one live registration per number, the second submission
   * refused — are the `first_claim` policy, so this file's app pins it. */
  pinned = await buildApp({
    db: harness.handle.db,
    env: { ...harness.env, CR_CLAIM_POLICY: 'first_claim' },
  })
  await pinned.ready()
  api = requester(pinned)
  defaultApi = requester(harness.app)
  owner = await harness.token('owner')
  operator = await harness.token('superadmin')
}, 180_000)

afterAll(async () => {
  await pinned?.close()
  await harness?.close()
})

describe('business registration (V5-01)', () => {
  it('serves the industry form from the table, not from the code', async () => {
    const response = await api.get('/registration/form', owner)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.organizationKind).toBe('garage')
    expect(body.form.title).toBe('Workshop registration')
    const keys = body.form.sections.flatMap((section: { fields: { key: string }[] }) =>
      section.fields.map((field) => field.key),
    )
    expect(keys).toContain('bay_count')
    /* The activity catalogue travels with the form, so no screen hard-codes
     * which activities a garage may declare or what each one needs. */
    const inspection = body.activities.find((a: { code: string }) => a.code === 'periodic_inspection')
    expect(inspection.restricted).toBe(true)
    expect(inspection.requires).toEqual(['industry_licence', 'platform_approval'])
  })

  it('refuses an answer the form does not ask for', async () => {
    await clearRegistrations()
    const response = await api.post(
      '/registration',
      owner,
      submission({ answers: { bay_count: 4, civil_defence_certificate: true, secret_field: 'x' } }),
    )
    expect(response.statusCode).toBe(400)
    expect(response.json().error.field).toBe('answers.secret_field')
  })

  it('refuses a registration that says VAT applies but names no number', async () => {
    await clearRegistrations()
    const response = await api.post(
      '/registration',
      owner,
      submission({ vatRequired: true, vatNumber: undefined }),
    )
    expect(response.statusCode).toBe(400)
    expect(response.json().error.field).toBe('vatNumber')
  })

  it('refuses an activity another industry registers', async () => {
    await clearRegistrations()
    const response = await api.post(
      '/registration',
      owner,
      submission({ activities: ['general_repair', 'parts_import'], licences: [] }),
    )
    expect(response.statusCode).toBe(400)
    expect(response.json().error.field).toBe('activities')
  })

  it('answers in the shape the contract declares', async () => {
    await clearRegistrations()
    const id = await submit()
    const tenantView = await api.get('/registration', owner)
    expect(tenantView.statusCode, tenantView.body).toBe(200)
    /* Parsed, not spot-checked: a field the route stops sending, or sends in
     * another shape, fails here rather than in a screen. */
    const parsed = registrationRow.safeParse(tenantView.json().registration)
    expect(parsed.success ? [] : parsed.error.issues).toEqual([])

    const queue = await api.get('/platform/registrations', operator)
    const row = queue.json().rows.find((candidate: { id: string }) => candidate.id === id)
    const parsedRow = platformRegistrationRow.safeParse(row)
    expect(parsedRow.success ? [] : parsedRow.error.issues).toEqual([])
  })

  it('starts every one of the six states at pending', async () => {
    await clearRegistrations()
    const id = await submit()
    expect(await statuses(id)).toEqual({
      submitted_info: 'pending',
      legal_registration: 'pending',
      tax: 'pending',
      representative: 'pending',
      industry_licence: 'pending',
      platform_approval: 'pending',
    })
  })

  it('keeps one legal identity per organization: resubmitting replaces it', async () => {
    await clearRegistrations()
    const first = await submit()
    await approve(first, ['submitted_info'])

    const second = await submit({ legalName: 'Al Salis Workshop Company' })
    expect(second).not.toBe(first)

    /* One live row, and it is the new one. */
    const live = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ id: garageApplications.id, legalName: garageApplications.legalName })
        .from(garageApplications)
        .where(sql`${garageApplications.deletedAt} is null and ${garageApplications.orgId} = ${SEED.orgId}`),
    )
    expect(live).toHaveLength(1)
    expect(live[0]!.legalName).toBe('Al Salis Workshop Company')

    /* The replacement is back to pending across the board — what was checked
     * is no longer what is on record. */
    expect(Object.values(await statuses(second)).every((status) => status === 'pending')).toBe(true)

    /* And the superseded registration keeps its own record of what had been
     * verified, rather than the tenant erasing it by resubmitting. */
    const retired = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ state: organizationVerificationStates.state, status: organizationVerificationStates.status })
        .from(organizationVerificationStates)
        .where(eq(organizationVerificationStates.applicationId, first)),
    )
    expect(retired.find((row) => row.state === 'submitted_info')?.status).toBe('verified')
  })

  it('moves each state independently of the other five', async () => {
    await clearRegistrations()
    const id = await submit()

    expect((await decide(id, 'tax', { status: 'verified', reason: 'VAT certificate seen' })).statusCode).toBe(200)
    expect(await statuses(id)).toEqual({
      submitted_info: 'pending',
      legal_registration: 'pending',
      tax: 'verified',
      representative: 'pending',
      industry_licence: 'pending',
      platform_approval: 'pending',
    })

    expect((await decide(id, 'representative', { status: 'in_review' })).statusCode).toBe(200)
    expect(
      (await decide(id, 'industry_licence', { status: 'rejected', reason: 'licence expired last month' }))
        .statusCode,
    ).toBe(200)

    const after = await statuses(id)
    expect(after).toEqual({
      submitted_info: 'pending',
      legal_registration: 'pending',
      tax: 'verified',
      representative: 'in_review',
      industry_licence: 'rejected',
      platform_approval: 'pending',
    })
  })

  it('needs a reason to verify or reject, and none to put a state back', async () => {
    await clearRegistrations()
    const id = await submit()
    const noReason = await decide(id, 'tax', { status: 'verified' })
    expect(noReason.statusCode).toBe(400)
    expect(noReason.json().error.field).toBe('reason')

    await approve(id, ['tax'])
    expect((await decide(id, 'tax', { status: 'in_review' })).statusCode).toBe(200)
  })

  it('refuses a move the lifecycle does not allow, and a repeat of the same answer', async () => {
    await clearRegistrations()
    const id = await submit()
    await approve(id, ['tax'])

    /* `verified` has no edge back to `pending`: re-opening is `in_review`. */
    const wrong = await decide(id, 'tax', { status: 'pending' })
    expect(wrong.statusCode).toBe(422)
    expect(wrong.json().error.code).toBe('rule_violated')

    const repeat = await decide(id, 'tax', { status: 'verified', reason: 'again' })
    expect(repeat.statusCode).toBe(409)
  })

  it('copies the CR number across when the legal registration is verified, and the VAT number when tax is', async () => {
    await clearRegistrations()
    /* Blank both on the organization first, so the copy is visible rather than
     * coinciding with what the seed already carried. */
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.update(organizations).set({ crNumber: null, vatNumber: null }).where(eq(organizations.id, SEED.orgId)),
    )
    const id = await submit()

    await approve(id, ['legal_registration'])
    let org = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ crNumber: organizations.crNumber, vatNumber: organizations.vatNumber, name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, SEED.orgId)),
    )
    expect(org[0]!.crNumber).toBe('1010101010')
    /* The VAT number is the tax state's business, not this one's. */
    expect(org[0]!.vatNumber).toBeNull()
    /* And the trading name is never overwritten by the legal name. */
    expect(org[0]!.name).not.toBe('Al Salis Workshop Establishment')

    await approve(id, ['tax'])
    org = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ crNumber: organizations.crNumber, vatNumber: organizations.vatNumber, name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, SEED.orgId)),
    )
    expect(org[0]!.vatNumber).toBe('300000000000003')
  })

  it('blocks a restricted activity until every state it requires is verified', async () => {
    await clearRegistrations()
    /* Before any registration exists the organization is outside the regime
     * and the gate refuses nothing — a workspace works before verification. */
    const ungoverned = await api.get('/insurance-claims', owner)
    expect(ungoverned.statusCode).toBe(200)

    const id = await submit({
      activities: ['general_repair', 'insurance_claims_handling'],
      licences: [
        {
          authority: 'Insurance authority',
          licenceType: 'Claims handling licence',
          number: 'CH-9001',
          standing: 'active',
          evidenceRef: 'cabinet 1, file 4',
          activityCode: 'insurance_claims_handling',
        },
      ],
    })

    const blocked = await api.get('/insurance-claims', owner)
    expect(blocked.statusCode).toBe(403)
    expect(blocked.json().error.code).toBe('feature_not_enabled')
    expect(blocked.json().error.message).toContain('industry_licence')

    /* One of the two is not enough: the states are independent, so the gate
     * waits for both. */
    await approve(id, ['industry_licence'])
    const half = await api.get('/insurance-claims', owner)
    expect(half.statusCode).toBe(403)
    expect(half.json().error.message).toContain('platform_approval')

    await approve(id, ['platform_approval'])
    const allowed = await api.get('/insurance-claims', owner)
    expect(allowed.statusCode, allowed.body).toBe(200)

    /* The approval wrote the OC-04 flag, which is what the rest of the
     * product reads. */
    const flags = await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(
        sql`select key, enabled, source from tenant_feature_flags
             where org_id = ${SEED.orgId} and key = 'activity.insurance_claims_handling'`,
      ),
    )
    expect(flags).toHaveLength(1)
    expect((flags as unknown as { enabled: boolean; source: string }[])[0]).toMatchObject({
      enabled: true,
      source: 'override',
    })

    /* And it closes again the moment the licence is rejected: the flag is not
     * the authority, the states are. */
    expect(
      (await decide(id, 'industry_licence', { status: 'rejected', reason: 'licence withdrawn' })).statusCode,
    ).toBe(200)
    const closed = await api.get('/insurance-claims', owner)
    expect(closed.statusCode).toBe(403)
    expect(closed.json().error.code).toBe('feature_not_enabled')
  })

  it('never gates an activity that is not restricted', async () => {
    await clearRegistrations()
    await submit({ activities: ['general_repair'], licences: [] })
    /* `general_repair` has an empty `requires`, and job cards are its surface:
     * nothing about a pending registration closes the workshop's own work. */
    const jobs = await api.get('/jobs', owner)
    expect(jobs.statusCode, jobs.body).toBe(200)
  })

  it('refuses a restricted activity the registration never declared', async () => {
    await clearRegistrations()
    await submit({ activities: ['general_repair'], licences: [] })
    const response = await api.get('/insurance-claims', owner)
    expect(response.statusCode).toBe(403)
    expect(response.json().error.message).toContain('not one of the activities')
  })

  it('does not let a tenant verify itself — through the route or the database', async () => {
    await clearRegistrations()
    const id = await submit()

    /* The route is the platform operator's. An owner holding `admin:vcedax`
     * still gets 403, because the guard asks for the platform scope too. */
    const viaRoute = await api.post(`/platform/registrations/${id}/verification/tax`, owner, {
      status: 'verified',
      reason: 'I checked it myself',
    })
    expect(viaRoute.statusCode).toBe(403)

    /* And 0103's trigger refuses the write even with the row in reach:
     * 42501 insufficient_privilege, not a policy violation and not a success. */
    const state = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ id: organizationVerificationStates.id })
        .from(organizationVerificationStates)
        .where(eq(organizationVerificationStates.applicationId, id))
        .limit(1),
    )
    const sqlstate = await harness.handle.db
      .transaction(async (tx) => {
        await applyTenantContext(tx as never, {
          userId: SEED.systemUserId,
          orgId: SEED.orgId,
          branchId: null,
          role: 'owner',
          scope: 'all',
        })
        await tx.execute(
          sql`update organization_verification_states set status = 'verified', reason = 'self',
                 decided_by = ${SEED.systemUserId}, decided_at = now(), source = 'manual'
               where id = ${state[0]!.id}`,
        )
        return null
      })
      .catch((error: unknown) => codeOf(error))
    expect(sqlstate).toBe('42501')
  })

  it('refuses the automatic registry check explicitly, and changes nothing', async () => {
    await clearRegistrations()
    const id = await submit()

    const response = await api.post(`/platform/registrations/${id}/registry-check`, operator, {})
    expect(response.statusCode).toBe(503)
    const error = response.json().error
    expect(error.code).toBe('external_dependency_unavailable')
    /* The reason travels in both languages, because "this cannot be run" is a
     * different thing to tell a user than "this failed". */
    expect(error.messages.en).toContain('government access')
    expect(error.messages.ar.length).toBeGreaterThan(10)

    /* Nothing about the registration moved: no state was decided, and no
     * verification was invented. */
    expect(Object.values(await statuses(id)).every((status) => status === 'pending')).toBe(true)

    /* The detail view says the check is unavailable, so the screen can
     * disable the button with a reason instead of offering an action that
     * always fails. */
    const detail = await api.get(`/platform/registrations/${id}`, operator)
    expect(detail.json().registryCheck).toMatchObject({
      available: false,
      port: 'CommercialRegistryVerifier',
      doc: 'docs/gov-access/commercial-registry.md',
    })
  })

  it('runs the check through the port once an adapter exists, and leaves the state to a person', async () => {
    await clearRegistrations()
    const id = await submit()

    /* What GV-04 will register. Installed here to prove the boundary swaps
     * without the route changing: the same endpoint that answers 503 today
     * returns the registry's answer with an adapter in place — and still does
     * not decide the verification state, which stays a person's to move. */
    registerCommercialRegistryVerifier({
      id: 'gov_api',
      async check(query) {
        asked.push(query.crNumber)
        return {
          status: 'verified',
          standing: 'active',
          registeredName: 'Al Salis Workshop Establishment',
          issuedOn: '2024-01-01',
          expiresOn: '2027-01-01',
          note: 'fake adapter, test only',
          providerReference: 'TEST-REF-1',
          checkedAt: new Date().toISOString(),
        }
      },
    })
    try {
      const response = await api.post(`/platform/registrations/${id}/registry-check`, operator, {})
      expect(response.statusCode, response.body).toBe(200)
      expect(response.json().check).toMatchObject({ status: 'verified', standing: 'active' })
      expect(asked).toEqual(['1010101010'])
      /* The answer is evidence, not a decision. */
      expect(Object.values(await statuses(id)).every((status) => status === 'pending')).toBe(true)
    } finally {
      /* Put the refusal back, so every suite after this one sees the boundary
       * as it actually ships. */
      unregisterCommercialRegistryVerifier('gov_api')
    }

    const afterRemoval = await api.post(`/platform/registrations/${id}/registry-check`, operator, {})
    expect(afterRemoval.statusCode).toBe(503)
  })

  it('lists the queue for the platform, and only for the platform', async () => {
    await clearRegistrations()
    const id = await submit()
    await approve(id, ['submitted_info', 'legal_registration'])

    const queue = await api.get('/platform/registrations', operator)
    expect(queue.statusCode, queue.body).toBe(200)
    const row = queue.json().rows.find((candidate: { id: string }) => candidate.id === id)
    expect(row).toMatchObject({ orgName: expect.any(String), verified: 2, pending: 4, approved: false })

    /* Filtering by one state's status is an EXISTS over the state rows, so a
     * registration matches once however many of its six states do. */
    const pending = await api.get('/platform/registrations?state=tax&status=pending', operator)
    expect(pending.statusCode, pending.body).toBe(200)
    expect(pending.json().rows.filter((r: { id: string }) => r.id === id)).toHaveLength(1)
    const verifiedTax = await api.get('/platform/registrations?state=tax&status=verified', operator)
    expect(verifiedTax.json().rows.some((r: { id: string }) => r.id === id)).toBe(false)

    expect((await api.get('/platform/registrations', owner)).statusCode).toBe(403)
  })

  it('keeps the registration out of a customer-portal login', async () => {
    await clearRegistrations()
    await submit()
    const customer = await harness.token('customer', { customerId: null })
    const response = await api.get('/registration', customer)
    expect(response.statusCode).toBe(403)
  })
})

/** One commercial registration number, one live registration, platform-wide
 *  (`drizzle/0179`). The second tenant is the seed's other organization: its
 *  owner cannot see the first tenant's rows (RLS), so these cases prove the
 *  refusal comes from the database's index and not from a read the second
 *  tenant could never have made. */
describe('a commercial registration number belongs to one registration', () => {
  let otherOwner: string

  /** A submission the other organization can make: its own branch, or none. */
  function otherSubmission(overrides: Record<string, unknown> = {}) {
    return submission({ locations: [], legalName: 'Second Garage Establishment', ...overrides })
  }
  const submitAsOther = (overrides: Record<string, unknown> = {}) =>
    api.post('/registration', otherOwner, otherSubmission(overrides))

  beforeAll(async () => {
    otherOwner = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JBBBBBBBBBBBBBBBBBBOWNER',
    })
  })

  it('refuses a number another organization already holds, in both languages, on the CR field', async () => {
    await clearRegistrations()
    await submit({ crNumber: '1010101010' })

    const response = await submitAsOther({ crNumber: '1010101010' })
    expect(response.statusCode, response.body).toBe(409)
    const { error } = response.json()
    expect(error.code).toBe('conflict')
    expect(error.field).toBe('crNumber')
    expect(error.message).toBe(CR_NUMBER_TAKEN_MESSAGE.en)
    expect(error.messages).toEqual({ en: CR_NUMBER_TAKEN_MESSAGE.en, ar: CR_NUMBER_TAKEN_MESSAGE.ar })
    expect(error.messages.ar).toMatch(/[\u0600-\u06FF]/)

    /* The refused organization has no registration: the transaction rolled back. */
    const rows = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ id: garageApplications.id })
        .from(garageApplications)
        .where(sql`${garageApplications.orgId} = ${SEED.otherOrgId}`),
    )
    expect(rows).toHaveLength(0)
  })

  it('is the same number in Arabic digits, so the second registration is still refused', async () => {
    await clearRegistrations()
    await submit({ crNumber: '1010101010' })

    const response = await submitAsOther({ crNumber: '١٠١٠١٠١٠١٠' })
    expect(response.statusCode, response.body).toBe(409)
    expect(response.json().error.field).toBe('crNumber')
  })

  it('says nothing about who holds the number', async () => {
    await clearRegistrations()
    await submit({ crNumber: '1010101010', legalName: 'Al Salis Workshop Establishment' })

    const response = await submitAsOther({ crNumber: '1010101010' })
    expect(response.statusCode).toBe(409)
    /* Neither the holder's name, nor its organization id, nor its registration
     * id appears anywhere in the body a stranger receives. */
    const body = response.body
    expect(body).not.toContain('Al Salis')
    expect(body).not.toContain(SEED.orgId)
    expect(body).not.toMatch(/garage_applications/)
  })

  it('accepts a different number from the other organization', async () => {
    await clearRegistrations()
    await submit({ crNumber: '1010101010' })

    const response = await submitAsOther({ crNumber: '2020202020' })
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().registration.crNumber).toBe('2020202020')
  })

  it('lets an organization resubmit its own registration with its own number', async () => {
    await clearRegistrations()
    const first = await submit({ crNumber: '1010101010' })
    const second = await submit({ crNumber: '1010101010', legalName: 'Al Salis Workshop Company' })
    expect(second).not.toBe(first)
  })

  it('releases a number when its registration is superseded', async () => {
    await clearRegistrations()
    await submit({ crNumber: '1010101010' })
    /* The first organization corrects its number: the old registration is
     * superseded, and 1010101010 is nobody's again. */
    await submit({ crNumber: '3030303030' })

    const response = await submitAsOther({ crNumber: '1010101010' })
    expect(response.statusCode, response.body).toBe(201)
  })

  it('lets only one of two simultaneous submissions take the number', async () => {
    await clearRegistrations()
    const [a, b] = await Promise.all([
      api.post('/registration', owner, submission({ crNumber: '4040404040' })),
      submitAsOther({ crNumber: '4040404040' }),
    ])
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409])

    const live = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ orgId: garageApplications.orgId })
        .from(garageApplications)
        .where(sql`${garageApplications.deletedAt} is null and ${garageApplications.crNumber} = '4040404040'`),
    )
    expect(live).toHaveLength(1)
  })

  it('does not treat a missing number as a clash: two registrations without one are both accepted', async () => {
    await clearRegistrations()
    const withoutNumber = { crNumber: undefined, crStanding: undefined, crIssuedOn: undefined, crExpiresOn: undefined }
    await submit(withoutNumber)
    const response = await submitAsOther(withoutNumber)
    expect(response.statusCode, response.body).toBe(201)
  })

  it('is held by the database itself: a second live row with the same number is refused at the index', async () => {
    await clearRegistrations()
    await submit({ crNumber: '5050505050' })

    let failure: unknown = null
    try {
      await withAuthPlane(harness.handle.db, (tx) =>
        tx.execute(sql`
          insert into garage_applications
            (id, org_id, kind, legal_name, legal_entity_type, cr_number, cr_number_hold, contact_name, phone, email, submitted_at)
          values
            ('01JCRDUPLICATE000000000001', ${SEED.otherOrgId}, 'garage', 'Duplicate', 'establishment',
             '5050505050', true, 'X', '0550000000', 'x@example.sa', now())`),
      )
    } catch (error) {
      failure = error
    }
    expect(failure, 'the insert should have been refused').not.toBeNull()
    expect(codeOf(failure)).toBe('23505')
  })
})

/** Who *holds* a number (`drizzle/0180`). Submitting a number is a claim;
 *  holding it is what makes it exclusive, and the server's `CR_CLAIM_POLICY`
 *  decides when a claim becomes a hold. `verified_only` is the default; the other
 *  two are built, and these cases run each on its own app instance over the same
 *  database so the switch is proved to be configuration. */
describe('who holds a commercial registration number', () => {
  let otherOwner: string
  const apps: Record<CrClaimPolicy, ReturnType<typeof requester>> = {} as never
  const closers: Array<() => Promise<void>> = []

  beforeAll(async () => {
    otherOwner = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JBBBBBBBBBBBBBBBBBBOWNER',
    })
    apps.first_claim = api
    for (const policy of ['verified_only', 'dispute'] as const) {
      const extra = await buildApp({
        db: harness.handle.db,
        env: { ...harness.env, CR_CLAIM_POLICY: policy },
      })
      await extra.ready()
      closers.push(() => extra.close())
      apps[policy] = requester(extra)
    }
  })
  afterAll(async () => {
    for (const close of closers) await close()
  })

  const first = (overrides: Record<string, unknown> = {}, policy: CrClaimPolicy = 'first_claim') =>
    apps[policy].post('/registration', owner, submission(overrides))
  const second = (overrides: Record<string, unknown> = {}, policy: CrClaimPolicy = 'first_claim') =>
    apps[policy].post('/registration', otherOwner, submission({ locations: [], legalName: 'Second Garage Establishment', ...overrides }))
  const decideOn = (policy: CrClaimPolicy, id: string, state: string, body: Record<string, unknown>) =>
    apps[policy].post(`/platform/registrations/${id}/verification/${state}`, operator, body)

  describe('the default policy', () => {
    it('is verified_only: unverified claims coexist and the tenant is told so', async () => {
      await clearRegistrations()
      const mine = await defaultApi.post('/registration', owner, submission({ crNumber: '9191919191' }))
      expect(mine.statusCode, mine.body).toBe(201)
      /* The same number, from the other organization, is not refused. */
      const theirs = await defaultApi.post('/registration', otherOwner, submission({ locations: [], legalName: 'Second Garage Establishment', crNumber: '9191919191' }))
      expect(theirs.statusCode, theirs.body).toBe(201)
      expect(mine.json().registration.crClaim).toMatchObject({ state: 'unheld', policy: 'verified_only' })
    })
  })

  describe('the CR number at sign-up', () => {
    const SIGN_UP_PASSWORD = 'a-perfectly-ordinary-password'
    const signUp = (extra: Record<string, unknown>, email: string) =>
      pinned.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({
          name: 'Sign Up Owner',
          email,
          password: SIGN_UP_PASSWORD,
          ...extra,
        }),
      })

    it('refuses a number another registration holds, in both languages, and creates nothing', async () => {
      await clearRegistrations()
      expect((await second({ crNumber: '3030303030' })).statusCode).toBe(201)

      const refused = await signUp({ crNumber: '3030303030' }, 'cr-held-signup@example.test')
      expect(refused.statusCode, refused.body).toBe(409)
      const error = refused.json().error
      expect(error.field).toBe('crNumber')
      expect(error.messages).toEqual(CR_NUMBER_TAKEN_MESSAGE)

      /* The account was not created: the same address can sign up once the
       * number is dropped. */
      const retry = await signUp({}, 'cr-held-signup@example.test')
      expect(retry.statusCode, retry.body).toBe(201)
    })

    it('accepts a free number without storing it as a claim', async () => {
      await clearRegistrations()
      const before = await withAuthPlane(harness.handle.db, (tx) => tx.select().from(garageApplications))
      const ok = await signUp({ crNumber: '4040404040' }, 'cr-free-signup@example.test')
      expect(ok.statusCode, ok.body).toBe(201)
      const after = await withAuthPlane(harness.handle.db, (tx) => tx.select().from(garageApplications))
      expect(after).toHaveLength(before.length)
    })

    it('refuses a number that is not 10 digits', async () => {
      const bad = await signUp({ crNumber: '12345' }, 'cr-bad-signup@example.test')
      expect(bad.statusCode, bad.body).toBe(400)
    })
  })

  describe('first_claim (the pinned policy for the 0179 cases)', () => {
    it('lets a rejection release the number to the business that owns it', async () => {
      await clearRegistrations()
      const squatter = (await second({ crNumber: '6060606060' })).json().registration.id as string
      expect((await first({ crNumber: '6060606060' })).statusCode).toBe(409)

      const rejected = await decide(squatter, 'platform_approval', { status: 'rejected', reason: 'not the owner of this number' })
      expect(rejected.statusCode, rejected.body).toBe(200)

      const owned = await first({ crNumber: '6060606060' })
      expect(owned.statusCode, owned.body).toBe(201)
    })

    it('keeps a verified number held when the platform approval is later rejected', async () => {
      await clearRegistrations()
      const holder = (await second({ crNumber: '8080808080' })).json().registration.id as string
      expect((await decide(holder, 'legal_registration', { status: 'verified', reason: 'certificate seen' })).statusCode).toBe(200)
      expect((await decide(holder, 'platform_approval', { status: 'rejected', reason: 'licence paperwork incomplete' })).statusCode).toBe(200)

      /* Still the verified holder: the same number is not free for another
       * business to submit, let alone verify. */
      expect((await first({ crNumber: '8080808080' })).statusCode).toBe(409)
    })

    it('lets an operator release a squatted number, with a reason, and records it', async () => {
      await clearRegistrations()
      const squatter = (await second({ crNumber: '7070707070' })).json().registration.id as string

      const noReason = await api.post(`/platform/registrations/${squatter}/cr-number/release`, operator, { reason: 'short' })
      expect(noReason.statusCode).toBe(400)
      expect((await api.post(`/platform/registrations/${squatter}/cr-number/release`, owner, { reason: 'a long enough reason' })).statusCode).toBe(403)

      const released = await api.post(`/platform/registrations/${squatter}/cr-number/release`, operator, {
        reason: 'submitted by another business, certificate does not match',
      })
      expect(released.statusCode, released.body).toBe(200)
      expect(released.json().registration.crClaim).toMatchObject({
        state: 'released',
        releaseReason: 'submitted by another business, certificate does not match',
      })

      /* Not a holder any more, so it cannot be released twice. */
      expect((await api.post(`/platform/registrations/${squatter}/cr-number/release`, operator, { reason: 'a long enough reason' })).statusCode).toBe(409)
      expect((await first({ crNumber: '7070707070' })).statusCode).toBe(201)

      const audited = await withAuthPlane(harness.handle.db, (tx) =>
        tx.execute(sql`select reason from audit_log where entity = 'business_registration' and entity_id = ${squatter} and reason like 'commercial registration number released:%'`),
      )
      expect(audited).toHaveLength(1)
    })

    it('refuses to release a number whose legal registration is verified', async () => {
      await clearRegistrations()
      const id = (await first({ crNumber: '8080808080' })).json().registration.id as string
      await approve(id, ['legal_registration'])
      const refused = await api.post(`/platform/registrations/${id}/cr-number/release`, operator, { reason: 'a long enough reason' })
      expect(refused.statusCode, refused.body).toBe(409)
      expect(refused.json().error.messages).toEqual({ en: CR_HOLD_VERIFIED_MESSAGE.en, ar: CR_HOLD_VERIFIED_MESSAGE.ar })
    })

    it('shows an operator who else names the number, and shows a tenant nothing of it', async () => {
      await clearRegistrations()
      const mine = (await first({ crNumber: '9090909090' })).json().registration.id as string
      await second({ crNumber: '9090909090' })
      const detail = await api.get(`/platform/registrations/${mine}`, operator)
      expect(detail.json().crContenders).toEqual([])
      expect(detail.json().registration.crClaim).toMatchObject({ state: 'held', policy: 'first_claim' })

      const tenant = await api.get('/registration', owner)
      expect(tenant.json().registration.crContenders).toBeUndefined()
      expect(JSON.stringify(tenant.json())).not.toContain('Second Garage')
    })
  })

  describe('verified_only (built, not active)', () => {
    it('lets competing unverified claims coexist, and holds the number only once verified', async () => {
      await clearRegistrations()
      const a = await first({ crNumber: '1212121212' }, 'verified_only')
      const b = await second({ crNumber: '1212121212' }, 'verified_only')
      expect([a.statusCode, b.statusCode]).toEqual([201, 201])
      expect(a.json().registration.crClaim).toMatchObject({ state: 'unheld', policy: 'verified_only' })

      const aId = a.json().registration.id as string
      const bId = b.json().registration.id as string
      const detail = await apps.verified_only.get(`/platform/registrations/${aId}`, operator)
      expect(detail.json().crContenders).toEqual([
        expect.objectContaining({ id: bId, holdsNumber: false, legalRegistrationVerified: false }),
      ])

      expect((await decideOn('verified_only', aId, 'legal_registration', { status: 'verified', reason: 'certificate seen' })).statusCode).toBe(200)
      expect((await apps.verified_only.get(`/platform/registrations/${aId}`, operator)).json().registration.crClaim.state).toBe('held')

      /* The other claim cannot be verified while the first holds the number,
       * and the refusal leaves it exactly as it was. */
      const clash = await decideOn('verified_only', bId, 'legal_registration', { status: 'verified', reason: 'certificate seen' })
      expect(clash.statusCode, clash.body).toBe(409)
      expect(clash.json().error.messages).toEqual({ en: CR_NUMBER_HELD_MESSAGE.en, ar: CR_NUMBER_HELD_MESSAGE.ar })
      const after = (await apps.verified_only.get(`/platform/registrations/${bId}`, operator)).json()
      expect(after.registration.crClaim.state).toBe('unheld')
      expect(after.registration.verification.find((row: { state: string }) => row.state === 'legal_registration').status).toBe('pending')
    })
  })

  describe('dispute (built, not active)', () => {
    it('accepts a claim against a held number as an open dispute, and an operator rules on it', async () => {
      await clearRegistrations()
      const holder = (await first({ crNumber: '1313131313' }, 'dispute')).json().registration.id as string
      const challenged = await second({ crNumber: '1313131313' }, 'dispute')
      expect(challenged.statusCode, challenged.body).toBe(201)
      const claim = challenged.json().registration
      expect(claim.crClaim).toMatchObject({ state: 'disputed', policy: 'dispute' })
      expect(CR_CLAIM_NOTES.disputed.ar).toMatch(/[\u0600-\u06FF]/)

      const bad = await apps.dispute.post(`/platform/registrations/${claim.id}/cr-dispute`, operator, { ruling: 'uphold', reason: 'short' })
      expect(bad.statusCode).toBe(400)

      const upheld = await apps.dispute.post(`/platform/registrations/${claim.id}/cr-dispute`, operator, {
        ruling: 'uphold',
        reason: 'certificate names the challenger',
      })
      expect(upheld.statusCode, upheld.body).toBe(200)
      expect(upheld.json().registration.crClaim.state).toBe('held')
      const lost = (await apps.dispute.get(`/platform/registrations/${holder}`, operator)).json().registration.crClaim
      expect(lost).toMatchObject({ state: 'released' })
      expect(lost.releaseReason).toContain('lost a dispute')

      /* Ruled once; a second ruling has nothing to rule on. */
      const again = await apps.dispute.post(`/platform/registrations/${claim.id}/cr-dispute`, operator, { ruling: 'dismiss', reason: 'a long enough reason' })
      expect(again.statusCode).toBe(409)
    })

    it('dismisses a claim without touching the holder', async () => {
      await clearRegistrations()
      const holder = (await first({ crNumber: '1414141414' }, 'dispute')).json().registration.id as string
      const claim = (await second({ crNumber: '1414141414' }, 'dispute')).json().registration.id as string
      const dismissed = await apps.dispute.post(`/platform/registrations/${claim}/cr-dispute`, operator, { ruling: 'dismiss', reason: 'no evidence offered' })
      expect(dismissed.statusCode, dismissed.body).toBe(200)
      expect(dismissed.json().registration.crClaim.state).toBe('unheld')
      expect((await apps.dispute.get(`/platform/registrations/${holder}`, operator)).json().registration.crClaim.state).toBe('held')
    })

    it('does not take a verified holder\u2019s number away', async () => {
      await clearRegistrations()
      const holder = (await first({ crNumber: '1515151515' }, 'dispute')).json().registration.id as string
      await decideOn('dispute', holder, 'legal_registration', { status: 'verified', reason: 'certificate seen' })
      const claim = (await second({ crNumber: '1515151515' }, 'dispute')).json().registration.id as string
      const refused = await apps.dispute.post(`/platform/registrations/${claim}/cr-dispute`, operator, { ruling: 'uphold', reason: 'a long enough reason' })
      expect(refused.statusCode, refused.body).toBe(409)
    })

    it('makes exactly one of two simultaneous submissions the holder', async () => {
      await clearRegistrations()
      const [a, b] = await Promise.all([first({ crNumber: '1616161616' }, 'dispute'), second({ crNumber: '1616161616' }, 'dispute')])
      expect([a.statusCode, b.statusCode]).toEqual([201, 201])
      const states = [a, b].map((r) => r.json().registration.crClaim.state).sort()
      expect(states).toEqual(['disputed', 'held'])
    })
  })
})

/** The PostgreSQL SQLSTATE a rejected statement failed with, whether the
 *  driver error arrives bare or wrapped by the query builder — the same reader
 *  `platform-admin.test.ts` uses. */
function codeOf(error: unknown): string | null {
  let e: unknown = error
  for (let depth = 0; e && depth < 5; depth += 1) {
    const code = (e as { code?: unknown }).code
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code
    e = (e as { cause?: unknown }).cause
  }
  return null
}
