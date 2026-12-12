/** Business registration and verification (V5-01).
 *
 *  One legal identity per organization, several activities and branches, and
 *  six verification states that move independently of each other.
 *
 *  **What is the legal identity, and what is the claim.** `organizations`
 *  already carries the four fields the product prints on documents — name,
 *  Arabic name, CR number, VAT number — and `POST /invoices/:id/issue` reads
 *  them. Those stay authoritative and are not duplicated here. A
 *  `garage_applications` row is the *registration*: what the organization
 *  submitted about itself (legal entity type, the CR's standing and dates,
 *  whether VAT applies, the national address, the industry form's answers)
 *  plus the children it declares — activities, licences, the authorized
 *  representative. One row per organization: amending a registration replaces
 *  it, it never adds a second legal identity.
 *
 *  A submitted field is a *claim* until a platform operator verifies it. On
 *  `legal_registration` being verified the submitted CR number is copied onto
 *  the organization row; on `tax` being verified the VAT number is. Those two
 *  fields and no others: the trading name (`organizations.name`) is never
 *  overwritten by the legal name, because most establishments trade under a
 *  different one and verifying a registration must not rename a tenant. That
 *  copy is the one place the two shapes meet, so "which is authoritative" has
 *  an answer: the organization row is the record, the registration is the
 *  claim, and an operator's decision is what turns one into the other.
 *
 *  **Six states, six rows.** `VERIFICATION_STATES` is not a single status
 *  column with six values — it is six rows per registration, each with its own
 *  status, reason, decider and moment. The tax office verifying a VAT number
 *  says nothing about whether the industry licence is genuine, and a schema
 *  that forced one status would make a tenant with a lapsed licence and a
 *  sound CR unrepresentable.
 *
 *  **Nothing here calls an authority.** Every state is decided by a person
 *  today. The automatic check has a port and an explicit refusal
 *  (`server/src/gov/ports/commercial-registry.ts`,
 *  `docs/gov-access/commercial-registry.md`, register row G-05) and no
 *  adapter: asking for one answers 503 with a localized reason rather than
 *  returning a verification nobody performed.
 */
import { z } from 'zod'
/* The CR and VAT shapes are the ones `primitives` already defines and
 * `PATCH /organization` already validates against, imported rather than
 * restated: a number this registration accepts has to be one the invoice path
 * will accept later, and two regexes for one rule drift. */
import { crNumber, vatNumber } from '../primitives'
import { type LocalizedMessage } from './document-verification'
import { ORGANIZATION_KINDS, type OrganizationKind } from './organization'

/* ───────────────────────────────────────────────── the legal identity itself */

/** The legal forms a Saudi commercial registration is issued in.
 *
 *  Editable configuration, not a legal taxonomy: these are the forms the
 *  registration form offers, and adding one is a row in this list plus its
 *  Arabic string. `other` exists so a form nobody listed is recorded as
 *  itself rather than as the nearest wrong answer. */
export const LEGAL_ENTITY_TYPES = [
  'establishment',
  'llc',
  'joint_stock',
  'partnership',
  'branch_of_foreign_company',
  'non_profit',
  'other',
] as const
export const legalEntityType = z.enum(LEGAL_ENTITY_TYPES)
export type LegalEntityType = z.infer<typeof legalEntityType>

/** English source strings; the app translates them at render, the same way
 *  `ORGANIZATION_KIND_META` is translated. */
export const LEGAL_ENTITY_TYPE_LABELS: Readonly<Record<LegalEntityType, string>> = {
  establishment: 'Establishment',
  llc: 'Limited liability company',
  joint_stock: 'Joint stock company',
  partnership: 'Partnership',
  branch_of_foreign_company: 'Branch of a foreign company',
  non_profit: 'Non-profit entity',
  other: 'Another legal form',
}

/** How a registration document stands *today*, as read off the document.
 *
 *  One vocabulary for the CR and for every licence, because the question is
 *  the same one and two near-identical enums drift. Null — not a member here —
 *  is "the organization did not state it", which is a different fact from
 *  `expired` and must stay tellable apart from it. */
export const REGISTRATION_STANDINGS = ['active', 'expired', 'suspended', 'cancelled'] as const
export const registrationStanding = z.enum(REGISTRATION_STANDINGS)
export type RegistrationStanding = z.infer<typeof registrationStanding>

/** A Saudi national address.
 *
 *  Recorded as its parts, never as one free-text line: the parts are what a
 *  licence application, a delivery and a government form each ask for
 *  separately, and splitting a stored line back up is guesswork. `shortAddress`
 *  is the four-letter, four-digit code that encodes the same address; it is
 *  optional because it is derived from the rest by the postal authority and we
 *  do not compute it ourselves. */
export const nationalAddress = z
  .object({
    buildingNumber: z
      .string()
      .trim()
      .regex(/^\d{4}$/, 'A building number is four digits.'),
    street: z.string().trim().min(2).max(120),
    secondaryNumber: z
      .string()
      .trim()
      .regex(/^\d{4}$/, 'An additional number is four digits.')
      .optional(),
    district: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(120),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{5}$/, 'A postal code is five digits.'),
    shortAddress: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{4}\d{4}$/, 'A short address is four letters followed by four digits.')
      .optional(),
  })
  .strict()
export type NationalAddress = z.infer<typeof nationalAddress>

/* ──────────────────────────────────────────────────────── the six states */

/** The six verification states, in the order a registration meets them.
 *
 *  Order is presentation only: each state moves on its own evidence and none
 *  waits for the one before it. A tenant whose representative is verified and
 *  whose CR is not is an ordinary case, not a broken one.
 *
 *   - `submitted_info` — the submission is complete and internally consistent;
 *   - `legal_registration` — the CR exists, names this organization, and stands;
 *   - `tax` — the VAT registration is real, or VAT genuinely does not apply;
 *   - `representative` — the person acting for the organization is who they say
 *     and is authorized to act;
 *   - `industry_licence` — the licence a restricted activity needs is held and
 *     current;
 *   - `platform_approval` — SALIS AUTO's own decision to let this organization
 *     trade on the platform. The only state that is ours rather than an
 *     authority's, and the last one for that reason. */
export const VERIFICATION_STATES = [
  'submitted_info',
  'legal_registration',
  'tax',
  'representative',
  'industry_licence',
  'platform_approval',
] as const
export const verificationState = z.enum(VERIFICATION_STATES)
export type VerificationState = z.infer<typeof verificationState>

export const VERIFICATION_STATE_LABELS: Readonly<Record<VerificationState, string>> = {
  submitted_info: 'Submitted information',
  legal_registration: 'Legal registration',
  tax: 'Tax registration',
  representative: 'Authorized representative',
  industry_licence: 'Industry licence',
  platform_approval: 'Platform approval',
}

/** What one state can be.
 *
 *  `pending` is "nobody has looked yet", which is where every state starts and
 *  is not a judgement. `in_review` is an operator having picked it up — worth a
 *  state of its own, because a tenant asking "is anyone looking at this?"
 *  deserves an answer other than silence. */
export const VERIFICATION_STATUSES = ['pending', 'in_review', 'verified', 'rejected'] as const
export const verificationStatus = z.enum(VERIFICATION_STATUSES)
export type VerificationStatus = z.infer<typeof verificationStatus>

/** The lifecycle of one verification state (`LIFECYCLES.verificationState`).
 *
 *  R4 directory-style: nothing is terminal, and every state is named so a
 *  legacy or corrupt stored value fails closed rather than moving.
 *
 *  `verified` deliberately has a way back. A CR expires, a licence lapses, a
 *  representative leaves — a verification is a statement about a moment, and a
 *  schema that made `verified` final would force an operator to either leave a
 *  false "verified" standing or delete the record that explains it. Going back
 *  needs a reason, like every other move an operator makes. */
export const VERIFICATION_STATUS_TRANSITIONS: Readonly<
  Record<VerificationStatus, readonly VerificationStatus[]>
> = {
  pending: ['in_review', 'verified', 'rejected'],
  in_review: ['pending', 'verified', 'rejected'],
  verified: ['in_review', 'rejected'],
  rejected: ['pending', 'in_review', 'verified'],
}

/** One state as the API presents it. `decidedBy` is the operator's user id and
 *  `decidedByName` their name at the moment of the decision — the row keeps
 *  both, because a user who later leaves must not take the record of their
 *  decision with them. */
export const verificationStateRow = z.object({
  state: verificationState,
  status: verificationStatus,
  /** Why it stands where it does. Required for every move but the first, so a
   *  rejection is never unexplained. */
  reason: z.string().nullable(),
  decidedBy: z.string().nullable(),
  decidedByName: z.string().nullable(),
  decidedAt: z.string().nullable(),
  /** `manual` — a person decided. `gov_api` is reserved for the adapter GV-04
   *  will add and is never written today. */
  source: z.enum(['manual', 'gov_api']).nullable(),
  updatedAt: z.string(),
})
export type VerificationStateRow = z.infer<typeof verificationStateRow>

/** An operator's decision on one state (`POST
 *  /platform/registrations/:id/verification/:state`).
 *
 *  **A judgement needs a reason; picking something up does not.** `verified`
 *  and `rejected` are judgements a tenant can be held to and an auditor will
 *  read, so the reason is mandatory — the same rule 0103's
 *  `organization_verification_states_reason_check` enforces in the database,
 *  stated here so the refusal is a 400 naming the field before it is ever a
 *  constraint violation. `in_review` ("somebody is looking at this") and
 *  `pending` ("back in the queue") carry an optional note, because demanding
 *  a justification for opening a file teaches operators to type a full stop.
 *
 *  `assertTransition` separately refuses a move
 *  `VERIFICATION_STATUS_TRANSITIONS` does not list. */
export const verificationDecision = z
  .object({
    status: verificationStatus,
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (value) =>
      (value.status !== 'verified' && value.status !== 'rejected') ||
      (value.reason?.trim().length ?? 0) >= 3,
    {
      message: 'Give a reason of at least 3 characters.',
      path: ['reason'],
    },
  )
export type VerificationDecision = z.infer<typeof verificationDecision>

/* ────────────────────────────────────────── activities and what they require */

/** What a business does, and what it must prove before it may do it here.
 *
 *  `requires` is the list of verification states that must stand `verified`
 *  before the activity's routes answer. An empty list is an *unrestricted*
 *  activity: a workshop can run its own jobs, invoice its own customers and
 *  keep its own stock while its CR is still being read, which is what "a
 *  workspace works before full verification" means.
 *
 *  `featureKey` is the OC-04 flag (`tenant_feature_flags`) that platform
 *  approval writes for a restricted activity. The flag is the switch the rest
 *  of the product reads; the states are the authority behind it. Both are
 *  checked on every request, so a flag left on after a licence lapsed does not
 *  outlive the licence.
 *
 *  `routePrefix` is the API surface the activity owns, and the only reason the
 *  gate can be generic: a request under the prefix belongs to the activity, so
 *  no route has to remember to ask. */
export interface BusinessActivityMeta {
  label: string
  requires: readonly VerificationState[]
  featureKey: string | null
  kinds: readonly OrganizationKind[]
  routePrefix: string | null
}

export const BUSINESS_ACTIVITIES: Readonly<Record<string, BusinessActivityMeta>> = {
  general_repair: {
    label: 'General vehicle repair and maintenance',
    requires: [],
    featureKey: null,
    kinds: ['garage', 'fleet'],
    routePrefix: null,
  },
  bodywork_paint: {
    label: 'Bodywork and paint',
    requires: [],
    featureKey: null,
    kinds: ['garage'],
    routePrefix: null,
  },
  roadside_assistance: {
    label: 'Roadside assistance and towing',
    requires: [],
    featureKey: null,
    kinds: ['garage', 'fleet'],
    routePrefix: null,
  },
  parts_retail: {
    label: 'Spare parts retail',
    requires: [],
    featureKey: null,
    kinds: ['parts_store', 'supplier'],
    routePrefix: null,
  },
  /* The three restricted ones. Each is restricted because somebody outside
   * this product decides who may do it — a licence, a registry entry, or an
   * insurance authority — and the platform's own approval is on every one of
   * them because the platform is answerable for what its tenants trade. */
  periodic_inspection: {
    label: 'Periodic technical inspection',
    requires: ['industry_licence', 'platform_approval'],
    featureKey: 'activity.periodic_inspection',
    kinds: ['garage'],
    routePrefix: '/inspection/periodic',
  },
  insurance_claims_handling: {
    label: 'Insurance claims handling',
    requires: ['industry_licence', 'platform_approval'],
    featureKey: 'activity.insurance_claims_handling',
    kinds: ['garage', 'insurer'],
    routePrefix: '/insurance-claims',
  },
  parts_import: {
    label: 'Spare parts import and distribution',
    requires: ['legal_registration', 'platform_approval'],
    featureKey: 'activity.parts_import',
    kinds: ['parts_store', 'supplier'],
    routePrefix: '/parts-network',
  },
}

export const BUSINESS_ACTIVITY_CODES = Object.keys(BUSINESS_ACTIVITIES) as readonly string[]
export const businessActivityCode = z.string().trim().refine((code) => code in BUSINESS_ACTIVITIES, {
  message: 'That is not an activity this platform registers.',
})

/** The activities a kind's registration form offers. A kind with none still
 *  registers — it simply declares no activity, which is the honest state for a
 *  business whose work this list does not yet name. */
export function activitiesFor(kind: OrganizationKind): readonly string[] {
  return BUSINESS_ACTIVITY_CODES.filter((code) => BUSINESS_ACTIVITIES[code]!.kinds.includes(kind))
}

/** Whether an activity needs an approval before it may be used. */
export function isRestrictedActivity(code: string): boolean {
  return (BUSINESS_ACTIVITIES[code]?.requires.length ?? 0) > 0
}

/** The activity a request path belongs to, or null.
 *
 *  A prefix matches the path itself and anything beneath it, never a longer
 *  sibling — the same rule `featureForPath` applies, so `/inspection/periodical`
 *  is not `/inspection/periodic`. */
export function activityForPath(path: string): string | null {
  for (const code of BUSINESS_ACTIVITY_CODES) {
    const prefix = BUSINESS_ACTIVITIES[code]!.routePrefix
    if (!prefix) continue
    if (path === prefix || path.startsWith(`${prefix}/`)) return code
  }
  return null
}

/** The states an activity still needs, given what stands verified.
 *
 *  Pure, and the one place the question is answered: the server refuses with
 *  it, and the screen names the same outstanding states to the tenant, so the
 *  refusal and the explanation cannot disagree. */
export function outstandingFor(
  code: string,
  verified: readonly VerificationState[],
): readonly VerificationState[] {
  const meta = BUSINESS_ACTIVITIES[code]
  if (!meta) return []
  return meta.requires.filter((state) => !verified.includes(state))
}

/* ─────────────────────────────────────────── licences and the representative */

/** How somebody is authorized to act for the organization. The *evidence*,
 *  not the assertion: `cr_manager` is the CR naming them as manager, the rest
 *  are documents that have to exist. */
export const AUTHORIZATION_TYPES = [
  'cr_manager',
  'power_of_attorney',
  'board_resolution',
  'delegation_letter',
] as const
export const authorizationType = z.enum(AUTHORIZATION_TYPES)
export type AuthorizationType = z.infer<typeof authorizationType>

export const AUTHORIZATION_TYPE_LABELS: Readonly<Record<AuthorizationType, string>> = {
  cr_manager: 'Named as manager on the commercial registration',
  power_of_attorney: 'Power of attorney',
  board_resolution: 'Board resolution',
  delegation_letter: 'Delegation letter',
}

/** Which document a person's identity was read from. */
export const IDENTITY_DOCUMENT_TYPES = ['national_id', 'iqama', 'passport'] as const
export const identityDocumentType = z.enum(IDENTITY_DOCUMENT_TYPES)
export type IdentityDocumentType = z.infer<typeof identityDocumentType>

export const IDENTITY_DOCUMENT_TYPE_LABELS: Readonly<Record<IdentityDocumentType, string>> = {
  national_id: 'National ID',
  iqama: 'Residence permit (iqama)',
  passport: 'Passport',
}

/** A licence the organization holds.
 *
 *  `evidenceRef` is how the copy on file is found — a document id, a file
 *  reference, or the words a filing clerk would use. It is not a claim that
 *  anybody checked it: that is `industry_licence`'s business, and it is
 *  decided by a person. */
export const registrationLicence = z
  .object({
    authority: z.string().trim().min(2).max(160),
    licenceType: z.string().trim().min(2).max(120),
    number: z.string().trim().min(1).max(60),
    issuedOn: z.string().date().optional(),
    expiresOn: z.string().date().optional(),
    standing: registrationStanding.optional(),
    evidenceRef: z.string().trim().max(300).optional(),
    /** The activity this licence is held for, when it is held for one. A
     *  licence nobody can tie to an activity cannot unblock one. */
    activityCode: businessActivityCode.optional(),
  })
  .strict()
  .refine(
    (value) => !value.issuedOn || !value.expiresOn || value.issuedOn <= value.expiresOn,
    { message: 'A licence cannot expire before it was issued.', path: ['expiresOn'] },
  )
export type RegistrationLicence = z.infer<typeof registrationLicence>

/** The person who acts for the organization inside this product.
 *
 *  `adminPermissions` is what they may administer — permission module ids, the
 *  same vocabulary `RBAC.md` uses. Recording it here does **not** grant it:
 *  a grant is a `users` row and a role, and the two are deliberately separate
 *  so that "who the organization says may act" and "who the system lets act"
 *  can be compared rather than conflated. */
export const registrationRepresentative = z
  .object({
    name: z.string().trim().min(2).max(200),
    nameAr: z.string().trim().min(2).max(200).optional(),
    identityType: identityDocumentType,
    /** Ten digits for a national id or an iqama; a passport is alphanumeric.
     *  Checked by shape only — whether the number is real is G-01's question
     *  (`docs/gov-access/REGISTER.md`), and no code here pretends to know. */
    identityNumber: z.string().trim().min(5).max(40),
    position: z.string().trim().min(2).max(120),
    authorization: authorizationType,
    authorizationRef: z.string().trim().max(300).optional(),
    authorizationExpiresOn: z.string().date().optional(),
    phone: z.string().trim().min(8).max(32),
    /** Required, and the one field here that is not about the person but about
     *  reaching them: a registration under review is a correspondence, and
     *  `garage_applications.email` has been NOT NULL since 0000. Asking for it
     *  is how that column holds a real address instead of an invented one. */
    email: z.string().trim().email().max(254),
    adminPermissions: z.array(z.string().trim().min(1).max(40)).max(40).default([]),
  })
  .strict()
  .refine(
    (value) => value.authorization === 'cr_manager' || (value.authorizationRef?.trim().length ?? 0) > 0,
    {
      message: 'Say where the authorization document can be found.',
      path: ['authorizationRef'],
    },
  )
export type RegistrationRepresentative = z.infer<typeof registrationRepresentative>

/* ───────────────────────────────── the industry form, driven by configuration */

/** One field of an industry registration form. The types are what an input
 *  can be, not what a database column is: everything lands in one `answers`
 *  JSON object, because a form a platform operator can add a row for cannot
 *  also be a migration. */
export const registrationFormField = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z][a-z0-9_]{1,39}$/, 'A field key is lower case, starts with a letter.'),
    label: z.string().trim().min(2).max(160),
    type: z.enum(['text', 'number', 'date', 'select', 'boolean']),
    required: z.boolean().default(false),
    /** `select` only. Values are stored; labels are translated at render. */
    options: z.array(z.object({ value: z.string().trim().min(1).max(60), label: z.string().trim().min(1).max(160) })).optional(),
    maxLength: z.number().int().min(1).max(2000).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    help: z.string().trim().max(300).optional(),
  })
  .strict()
export type RegistrationFormField = z.infer<typeof registrationFormField>

export const registrationFormSection = z
  .object({
    key: z.string().trim().min(1).max(40),
    title: z.string().trim().min(2).max(160),
    fields: z.array(registrationFormField).min(1).max(40),
  })
  .strict()
export type RegistrationFormSection = z.infer<typeof registrationFormSection>

/** A whole industry form, as `registration_form_definitions` stores it and
 *  `GET /registration/form` serves it.
 *
 *  Adding an industry is a row in that table: a new `kind` with its sections.
 *  Nothing in the server or the screen enumerates the four that exist today —
 *  the screen renders whatever sections it is handed, and the server validates
 *  the answers against the same definition, so the two cannot disagree about
 *  what the form asked. */
export const registrationFormDefinition = z
  .object({
    kind: z.enum(ORGANIZATION_KINDS),
    version: z.number().int().positive(),
    title: z.string().trim().min(2).max(160),
    sections: z.array(registrationFormSection).min(1).max(20),
  })
  .strict()
export type RegistrationFormDefinition = z.infer<typeof registrationFormDefinition>

/** One problem with a set of answers: the field, and what is wrong with it. */
export interface AnswerProblem {
  field: string
  message: string
}

/** Checks `answers` against a definition.
 *
 *  Pure, and shared: the server refuses a submission with the first problem
 *  this returns, and the screen shows all of them beside their fields. A
 *  required field that is missing, a number that is not one, a select whose
 *  value the definition does not offer, and a key the form never asked for are
 *  each a problem — the last one because an answer nobody asked for is either
 *  a stale client or an attempt to write past the form. */
export function validateRegistrationAnswers(
  definition: RegistrationFormDefinition,
  answers: Record<string, unknown>,
): AnswerProblem[] {
  const problems: AnswerProblem[] = []
  const fields = new Map<string, RegistrationFormField>()
  for (const section of definition.sections) {
    for (const field of section.fields) fields.set(field.key, field)
  }

  for (const key of Object.keys(answers)) {
    if (!fields.has(key)) problems.push({ field: key, message: 'This form does not ask that.' })
  }

  for (const [key, field] of fields) {
    const value = answers[key]
    const empty = value === undefined || value === null || value === ''
    if (empty) {
      if (field.required) problems.push({ field: key, message: `${field.label} is required.` })
      continue
    }
    switch (field.type) {
      case 'text': {
        if (typeof value !== 'string') {
          problems.push({ field: key, message: `${field.label} must be text.` })
          break
        }
        if (field.maxLength !== undefined && value.length > field.maxLength) {
          problems.push({ field: key, message: `${field.label} is longer than ${field.maxLength} characters.` })
        }
        break
      }
      case 'number': {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          problems.push({ field: key, message: `${field.label} must be a number.` })
          break
        }
        if (field.min !== undefined && value < field.min) {
          problems.push({ field: key, message: `${field.label} cannot be below ${field.min}.` })
        }
        if (field.max !== undefined && value > field.max) {
          problems.push({ field: key, message: `${field.label} cannot be above ${field.max}.` })
        }
        break
      }
      case 'date': {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          problems.push({ field: key, message: `${field.label} must be a date.` })
        }
        break
      }
      case 'boolean': {
        if (typeof value !== 'boolean') {
          problems.push({ field: key, message: `${field.label} must be yes or no.` })
        }
        break
      }
      case 'select': {
        const allowed = (field.options ?? []).map((option) => option.value)
        if (typeof value !== 'string' || !allowed.includes(value)) {
          problems.push({ field: key, message: `${field.label} is not one of the choices.` })
        }
        break
      }
    }
  }
  return problems
}

/* ──────────────────────────────────────────────────── submit, and read back */

/** A location's national address, attached to a branch the organization
 *  already has.
 *
 *  Locations are **branches** — the table that already models an
 *  organization's sites — so a registration does not create a parallel list of
 *  places. What it adds is the national address of each, which a branch row
 *  had no room for. A branch id from another tenant, or one that does not
 *  exist, is a 404 like every other cross-tenant read. */
export const registrationLocation = z
  .object({
    branchId: z.string().trim().min(1).max(26),
    address: nationalAddress,
  })
  .strict()
export type RegistrationLocation = z.infer<typeof registrationLocation>

/** The registration, as the tenant submits it (`POST /registration`).
 *
 *  Submitting again replaces it: one legal identity per organization, so the
 *  children (activities, licences, representatives, the locations' addresses)
 *  are the set given here and not a union with what was there. Every
 *  verification state that was `verified` or `rejected` goes back to `pending`
 *  on a replacement, because what was checked is no longer what is on record —
 *  the server does that, not the client.
 *
 *  `legalName` is the name on the CR, which is not always the name the
 *  workshop trades under (`organizations.name`). Both are kept; the operator
 *  verifying `legal_registration` is what copies this one onto the
 *  organization row. */
export const registrationSubmit = z
  .object({
    legalName: z.string().trim().min(2).max(200),
    legalNameAr: z.string().trim().min(2).max(200).optional(),
    legalEntityType: legalEntityType,
    crNumber: crNumber.optional(),
    crStanding: registrationStanding.optional(),
    crIssuedOn: z.string().date().optional(),
    crExpiresOn: z.string().date().optional(),
    /** Whether VAT applies to this organization. When it does, the number is
     *  required — "registered for VAT with no number" is not a state a
     *  registration may be submitted in, because invoicing would refuse later
     *  with no explanation of why. */
    vatRequired: z.boolean(),
    vatNumber: vatNumber.optional(),
    /** The registered address — the one on the CR, which is the organization's
     *  address whether or not it is also a branch. */
    nationalAddress: nationalAddress.optional(),
    activities: z.array(businessActivityCode).max(20).default([]),
    licences: z.array(registrationLicence).max(20).default([]),
    locations: z.array(registrationLocation).max(50).default([]),
    representative: registrationRepresentative,
    /** The industry form's answers, checked against the definition for the
     *  organization's kind. */
    answers: z.record(z.string(), z.unknown()).default({}),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((value) => !value.vatRequired || (value.vatNumber?.length ?? 0) > 0, {
    message: 'Give the VAT number, or say that VAT does not apply.',
    path: ['vatNumber'],
  })
  .refine((value) => !value.crIssuedOn || !value.crExpiresOn || value.crIssuedOn <= value.crExpiresOn, {
    message: 'A registration cannot expire before it was issued.',
    path: ['crExpiresOn'],
  })
  .refine((value) => !value.crStanding || (value.crNumber?.length ?? 0) > 0, {
    message: 'A registration standing needs the registration number it describes.',
    path: ['crNumber'],
  })
export type RegistrationSubmit = z.infer<typeof registrationSubmit>

/** One declared activity, as read back: what it is, and whether it may be
 *  used yet. `outstanding` is empty for an unrestricted activity and for a
 *  restricted one whose states all stand verified. */
export const registrationActivityRow = z.object({
  code: z.string(),
  label: z.string(),
  restricted: z.boolean(),
  requires: z.array(verificationState),
  outstanding: z.array(verificationState),
  enabled: z.boolean(),
  featureKey: z.string().nullable(),
})
export type RegistrationActivityRow = z.infer<typeof registrationActivityRow>

/** The whole registration as `GET /registration` serves it to the tenant and
 *  `GET /platform/registrations/:id` to the operator. `null` for an
 *  organization that has never submitted one — which is a state the screen
 *  renders as an invitation, not an error. */
/* ------------------------------------------------------ who holds a CR number */

/** How a commercial registration number comes to be *held* (`CR_CLAIM_POLICY`
 *  on the server, `drizzle/0174`). Submitting a number is a claim; holding it is
 *  what makes it exclusive. The three policies answer a squatter — a tenant
 *  who submits another business's number first — differently:
 *
 *   - `first_claim`   a submission holds at once. A rejection or an audited
 *                     operator release ends the hold.
 *   - `verified_only` a submission holds nothing. The number is held only once
 *                     an operator verifies the legal-registration state, so
 *                     competing unverified claims coexist. **The default**: a
 *                     claim nobody has verified cannot lock anyone out. A
 *                     registry adapter (register row G-05) would verify.
 *   - `dispute`       a submission against a held number is accepted but
 *                     flagged, and an operator rules on it. */
export const CR_CLAIM_POLICIES = ['first_claim', 'verified_only', 'dispute'] as const
export const crClaimPolicy = z.enum(CR_CLAIM_POLICIES)
export type CrClaimPolicy = z.infer<typeof crClaimPolicy>

/** Where one registration stands on its own number. */
export const CR_CLAIM_STATES = ['none', 'held', 'unheld', 'disputed', 'released'] as const
export const crClaimState = z.enum(CR_CLAIM_STATES)
export type CrClaimState = z.infer<typeof crClaimState>

/** What the tenant is shown about its own claim. Never who else is involved. */
export const crClaimRow = z.object({
  state: crClaimState,
  policy: crClaimPolicy,
  releasedAt: z.string().nullable(),
  releaseReason: z.string().nullable(),
  disputeOpenedAt: z.string().nullable(),
  /** What to tell the tenant about a number it does not hold, in both
   *  languages, so a screen shows the server's sentence and keeps no copy. */
  note: z.object({ en: z.string(), ar: z.string() }).nullable(),
})
export type CrClaimRow = z.infer<typeof crClaimRow>

/** The state, from the facts on the row. One function so the server and a test
 *  cannot disagree about which fact wins: holding beats everything, an open
 *  dispute beats a past release. */
export function crClaimStateOf(row: {
  crNumber: string | null
  crNumberHold: boolean
  crDisputeState: string | null
  crReleasedAt: Date | string | null
}): CrClaimState {
  if (!row.crNumber) return 'none'
  if (row.crNumberHold) return 'held'
  if (row.crDisputeState === 'open') return 'disputed'
  if (row.crReleasedAt) return 'released'
  return 'unheld'
}

/** The other live registrations naming the same number, as only an operator
 *  sees them — the tenant's own answers never carry this. */
export const crContenderRow = z.object({
  id: z.string(),
  orgId: z.string(),
  legalName: z.string(),
  status: z.string(),
  holdsNumber: z.boolean(),
  legalRegistrationVerified: z.boolean(),
  disputeState: z.string().nullable(),
})
export type CrContenderRow = z.infer<typeof crContenderRow>

/** An operator ends one registration's hold on its number. A reason is
 *  required: a release with no reason cannot be audited. */
export const crNumberRelease = z.object({
  reason: z.string().trim().min(10, 'Give the reason, in at least ten characters.').max(500),
})
export type CrNumberRelease = z.infer<typeof crNumberRelease>

/** An operator rules on a disputed claim. `uphold`: this registration takes
 *  the number and the current holder loses it. `dismiss`: this claim loses. */
export const crDisputeRuling = z.object({
  ruling: z.enum(['uphold', 'dismiss']),
  reason: z.string().trim().min(10, 'Give the reason, in at least ten characters.').max(500),
})
export type CrDisputeRuling = z.infer<typeof crDisputeRuling>

export const registrationRow = z.object({
  id: z.string(),
  orgId: z.string(),
  kind: z.enum(ORGANIZATION_KINDS),
  legalName: z.string(),
  legalNameAr: z.string().nullable(),
  /** Nullable because the pre-workspace intake rows 0000 allowed carry none;
   *  a registration submitted from a workspace always states its form. */
  legalEntityType: legalEntityType.nullable(),
  /** The English label for that form, so a screen does not keep its own copy
   *  of `LEGAL_ENTITY_TYPE_LABELS` in step. */
  legalEntityLabel: z.string().nullable(),
  crNumber: z.string().nullable(),
  /** Whether this registration holds the number, and what it may tell the
   *  tenant about it. */
  crClaim: crClaimRow,
  crStanding: registrationStanding.nullable(),
  crIssuedOn: z.string().nullable(),
  crExpiresOn: z.string().nullable(),
  vatRequired: z.boolean(),
  vatNumber: z.string().nullable(),
  nationalAddress: nationalAddress.nullable(),
  notes: z.string().nullable(),
  answers: z.record(z.string(), z.unknown()),
  formVersion: z.number().int(),
  submittedAt: z.string(),
  /** Optimistic-concurrency guard on the registration row. */
  version: z.number().int(),
  activities: z.array(registrationActivityRow),
  licences: z.array(
    z.object({
      id: z.string(),
      authority: z.string(),
      licenceType: z.string(),
      number: z.string(),
      issuedOn: z.string().nullable(),
      expiresOn: z.string().nullable(),
      standing: registrationStanding.nullable(),
      evidenceRef: z.string().nullable(),
      activityCode: z.string().nullable(),
    }),
  ),
  locations: z.array(
    z.object({
      branchId: z.string(),
      branchName: z.string(),
      address: nationalAddress.nullable(),
    }),
  ),
  representative: z
    .object({
      id: z.string(),
      name: z.string(),
      nameAr: z.string().nullable(),
      identityType: identityDocumentType,
      /** Masked to its last four characters on the way out: the whole number
       *  is personal data the screens never need, and an operator deciding
       *  `representative` reads the document, not this field. */
      identityLast4: z.string(),
      position: z.string(),
      authorization: authorizationType,
      authorizationRef: z.string().nullable(),
      authorizationExpiresOn: z.string().nullable(),
      phone: z.string(),
      email: z.string().nullable(),
      adminPermissions: z.array(z.string()),
    })
    .nullable(),
  verification: z.array(verificationStateRow),
})
export type RegistrationRow = z.infer<typeof registrationRow>

/** A registration in the platform's queue. The counts are what an operator
 *  triages by: how many states still wait, and whether anything was rejected. */
export const platformRegistrationRow = z.object({
  id: z.string(),
  orgId: z.string(),
  orgName: z.string(),
  kind: z.enum(ORGANIZATION_KINDS),
  legalName: z.string(),
  crNumber: z.string().nullable(),
  submittedAt: z.string(),
  pending: z.number().int(),
  verified: z.number().int(),
  rejected: z.number().int(),
  approved: z.boolean(),
})
export type PlatformRegistrationRow = z.infer<typeof platformRegistrationRow>

export const platformRegistrationListQuery = z.object({
  state: verificationState.optional(),
  status: verificationStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
})
export type PlatformRegistrationListQuery = z.infer<typeof platformRegistrationListQuery>

/** The wording both sides render when the commercial-registry check is asked
 *  for and no government access exists.
 *
 *  One definition, so the API's 503 message and the disabled button cannot
 *  disagree — the same arrangement `GOV_ACCESS_NOT_CONFIGURED_MESSAGE` makes
 *  for the document verifier. It says what *can* be done instead, because a
 *  refusal that names no alternative reads as a fault. */
export const COMMERCIAL_REGISTRY_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Checking a commercial registration automatically needs government access, which this platform does not have yet. A platform operator can verify the registration from the documents instead.',
  ar: 'التحقق التلقائي من السجل التجاري يحتاج إلى وصول حكومي لم يُمنح لهذه المنصة بعد. يمكن لمشغّل المنصة توثيق السجل من المستندات بدلًا من ذلك.',
}

/** The refusal when a commercial registration number is already held by
 *  another business's live registration.
 *
 *  One CR number identifies one legal entity, so it can sit on only one live
 *  registration across the whole platform. The sentence names no business and
 *  no tenant: the caller learns that the number is taken and what to do about
 *  it, never who holds it, because a lookup that answered "taken by X" would
 *  turn the registration form into a directory of other workshops.
 *
 *  One definition so the API's 409 and the screen's field message cannot
 *  disagree. A business that really does own the number — because somebody
 *  else registered it by mistake or in bad faith — resolves it with the
 *  platform operator, who can see both registrations. */
export const CR_NUMBER_TAKEN_MESSAGE: LocalizedMessage = {
  en: 'This commercial registration number is already used by another registration. Check the number against your commercial registration certificate. If it is correct, contact the platform operator.',
  ar: 'رقم السجل التجاري هذا مستخدم بالفعل في تسجيل آخر. تحقق من الرقم في شهادة السجل التجاري. إذا كان الرقم صحيحًا فتواصل مع مشغّل المنصة.',
}

/** What a tenant is told about a number it does not hold. Each names the next
 *  step and none names the other party. */
export const CR_CLAIM_NOTES: Record<'unheld' | 'disputed' | 'released', LocalizedMessage> = {
  unheld: {
    en: 'This registration does not hold its commercial registration number yet. Until it does, the number can also be claimed by another registration.',
    ar: 'هذا التسجيل لا يحتفظ برقم السجل التجاري بعد. وإلى أن يحتفظ به قد يُطالَب بالرقم نفسه في تسجيل آخر.',
  },
  disputed: {
    en: 'Another registration already holds this number. Yours was accepted, and a platform operator will rule on the claim. Keep your commercial registration certificate ready.',
    ar: 'رقم السجل التجاري هذا محتفَظ به في تسجيل آخر. قُبل تسجيلك، وسيفصل مشغّل المنصة في المطالبة. أبقِ شهادة السجل التجاري جاهزة.',
  },
  released: {
    en: 'A platform operator ended this registration’s hold on its commercial registration number. Contact the operator if you believe the number is yours.',
    ar: 'أنهى مشغّل المنصة احتفاظ هذا التسجيل برقم السجل التجاري. تواصل مع المشغّل إذا كنت ترى أن الرقم يخصك.',
  },
}

/** The refusal when an operator tries to verify a registration whose number
 *  another registration already holds. It is an operator's message, so it may
 *  say what to do about the other holder. */
export const CR_NUMBER_HELD_MESSAGE: LocalizedMessage = {
  en: 'Another registration already holds this commercial registration number. Release that hold with a reason, or reject this registration, before verifying it.',
  ar: 'تسجيل آخر يحتفظ بالفعل برقم السجل التجاري هذا. أنهِ ذلك الاحتفاظ مع ذكر السبب، أو ارفض هذا التسجيل، قبل توثيقه.',
}

/** The refusal when a hold cannot be ended because the legal-registration
 *  state behind it is verified: a verified number is the one that is
 *  exclusive, and removing it is a verification decision, not a release. */
export const CR_HOLD_VERIFIED_MESSAGE: LocalizedMessage = {
  en: 'This number is held by a registration whose legal registration is verified, so it cannot be released here. Change that verification first.',
  ar: 'هذا الرقم محتفَظ به في تسجيل تم توثيق سجله النظامي، لذلك لا يمكن إنهاء الاحتفاظ به من هنا. غيّر ذلك التوثيق أولًا.',
}
