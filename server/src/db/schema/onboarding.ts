/** Registration and onboarding: garage and supplier applications, the
 *  registration's children and verification states, and subscription
 *  requests. */
import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { organizations } from './organizations'

/** The organization's business registration — its legal identity (V5-01, 0103).
 *
 *  0000 created this as a pre-workspace intake form and nothing ever read it.
 *  0103 keeps those columns and makes the table the **registration record**:
 *  one live row per organization (`garage_applications_org_key`), holding what
 *  the organization submitted about itself.
 *
 *  **Claim here, record on `organizations`.** `legalName`, `crNumber` and
 *  `vatNumber` on this row are what was *submitted*; `organizations.name`,
 *  `.crNumber` and `.vatNumber` are what the product acts on — the invoice
 *  path reads them and refuses to issue without the VAT number. The route
 *  copies a claim across only when an operator verifies the state that covers
 *  it (`legal_registration` for the CR number, `tax` for the VAT number) — the
 *  trading name is never touched, because `organizations.name` is what the
 *  business trades under and verifying a registration must not rename a
 *  tenant. So
 *  the direction of travel is one way and "which is authoritative" has an
 *  answer.
 *
 *  `orgId` is nullable for the pre-workspace rows 0000 allowed; a registration
 *  submitted from a workspace always carries one, and 0103's CHECK requires
 *  such a row to name its entity type and the moment it was submitted. */
export const garageApplications = pgTable('garage_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  /** The workspace this registration belongs to. Null for a pre-workspace
   *  intake row, which the RLS policy keeps visible to the platform only. */
  orgId: varchar('org_id', { length: ULID_LENGTH }).references(
    (): AnyPgColumn => organizations.id,
    { onDelete: 'restrict' },
  ),
  /** Which industry form was answered (`ORGANIZATION_KINDS`). */
  kind: varchar('kind', { length: 16 }).notNull().default('garage'),
  /** The name on the commercial registration, which is not always the name the
   *  business trades under (`organizations.name`). Both are kept. */
  legalName: varchar('legal_name', { length: 200 }).notNull(),
  legalNameAr: varchar('legal_name_ar', { length: 200 }),
  legalEntityType: varchar('legal_entity_type', { length: 32 }),
  crNumber: varchar('cr_number', { length: 20 }),
  /** How the CR stands as the organization reported it
   *  (`REGISTRATION_STANDINGS`). Null is "it did not say", which is a
   *  different fact from `expired`. */
  crStanding: varchar('cr_standing', { length: 16 }),
  crIssuedOn: date('cr_issued_on'),
  crExpiresOn: date('cr_expires_on'),
  /** Whether VAT applies at all — separate from the number, because "not
   *  registered" and "registered but unrecorded" are different states and only
   *  the second blocks invoicing. */
  vatRequired: boolean('vat_required').notNull().default(false),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  city: varchar('city', { length: 120 }),
  /* The registered national address, in its parts (see `branches`). */
  addrBuildingNumber: varchar('addr_building_number', { length: 4 }),
  addrStreet: varchar('addr_street', { length: 120 }),
  addrSecondaryNumber: varchar('addr_secondary_number', { length: 4 }),
  addrDistrict: varchar('addr_district', { length: 120 }),
  addrPostalCode: varchar('addr_postal_code', { length: 5 }),
  addrShortAddress: varchar('addr_short_address', { length: 8 }),
  planRequested: varchar('plan_requested', { length: 40 }),
  /** Which version of the industry form was answered, and the answers
   *  themselves. JSON rather than columns because a form a platform operator
   *  can add a row for cannot also be a migration;
   *  `validateRegistrationAnswers` checks them against the definition. */
  formVersion: integer('form_version').notNull().default(1),
  answers: jsonb('answers').$type<Record<string, unknown>>().notNull().default({}),
  notes: text('notes'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  /** Whether this registration currently *holds* its CR number (`drizzle/0180`).
   *  Claiming a number and holding it are different facts: the unique index is
   *  on holders, so a number someone merely submitted cannot lock out the real
   *  owner. `CR_CLAIM_POLICY` decides when a registration becomes a holder. */
  crNumberHold: boolean('cr_number_hold').notNull().default(false),
  /** The dispute policy's record: `open` while an operator has not ruled. */
  crDisputeState: varchar('cr_dispute_state', { length: 16 }),
  crDisputeOpenedAt: timestamp('cr_dispute_opened_at', { withTimezone: true }),
  /** An operator ended this registration's hold, and why. */
  crReleasedAt: timestamp('cr_released_at', { withTimezone: true }),
  crReleasedBy: varchar('cr_released_by', { length: ULID_LENGTH }),
  crReleaseReason: text('cr_release_reason'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
}, (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('garage_applications_org_id_key').on(t.orgId, t.id),
  /* One live registration per commercial registration number, platform-wide
   * (`drizzle/0180`, after `0179` checked the data). A database index and not a route-side lookup because RLS
   * hides other tenants' rows from a tenant-scoped read, and because only an
   * index holds when two submissions race. Not named `_org_<column>_idx`, so
   * `app.ts` does not guess a field from it: the registration route catches
   * this constraint by name and answers with the contract's bilingual message. */
  crNumberKey: uniqueIndex('garage_applications_cr_number_hold_key')
    .on(t.crNumber)
    .where(sql`${t.deletedAt} is null and ${t.crNumberHold}`),
}))

/* ── V5-01: the registration's children, and the six verification states ── */

/** What the organization declares it does (0103).
 *
 *  One row per activity: an organization has several, and a JSON list cannot
 *  be joined, counted or constrained. `activityCode` is a key of
 *  `BUSINESS_ACTIVITIES` in the contract — unconstrained text in the database
 *  on purpose, because a CHECK naming today's codes would refuse tomorrow's,
 *  and the route refuses a code the catalogue does not list. */
export const organizationActivities = pgTable(
  'organization_activities',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    activityCode: varchar('activity_code', { length: 48 }).notNull(),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `application_id`. */
    application: foreignKey({
      name: 'organization_activities_application_fk',
      columns: [t.orgId, t.applicationId],
      foreignColumns: [garageApplications.orgId, garageApplications.id],
    }).onDelete('restrict'),
    byOrg: index('organization_activities_org_idx').on(t.orgId, t.applicationId),
    onePerRegistration: uniqueIndex('organization_activities_key')
      .on(t.applicationId, t.activityCode)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** A licence the organization holds, as it reported it (0103).
 *
 *  Recording a licence is not a claim that anybody checked it: that is the
 *  `industry_licence` verification state's business, and a person decides it.
 *  `evidenceRef` is how the copy on file is found. */
export const organizationLicences = pgTable(
  'organization_licences',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    authority: varchar('authority', { length: 160 }).notNull(),
    licenceType: varchar('licence_type', { length: 120 }).notNull(),
    number: varchar('number', { length: 60 }).notNull(),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    standing: varchar('standing', { length: 16 }),
    evidenceRef: varchar('evidence_ref', { length: 300 }),
    /** The activity it is held for, when it is held for one. A licence nobody
     *  can tie to an activity cannot unblock one. */
    activityCode: varchar('activity_code', { length: 48 }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `application_id`. */
    application: foreignKey({
      name: 'organization_licences_application_fk',
      columns: [t.orgId, t.applicationId],
      foreignColumns: [garageApplications.orgId, garageApplications.id],
    }).onDelete('restrict'),
    byOrg: index('organization_licences_org_idx').on(t.orgId, t.applicationId),
    byExpiry: index('organization_licences_expiry_idx').on(t.orgId, t.expiresOn),
  }),
)

/** The person authorized to act for the organization (0103).
 *
 *  `adminPermissions` is what the organization says they may administer —
 *  permission module ids. Recording it does **not** grant it: a grant is a
 *  `users` row and a role, kept apart so the two can be compared rather than
 *  conflated. `identityNumber` is personal data, stored because the operator
 *  deciding `representative` has to match it to the document; the API returns
 *  only its last four characters. */
export const organizationRepresentatives = pgTable(
  'organization_representatives',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    identityType: varchar('identity_type', { length: 16 }).notNull(),
    identityNumber: varchar('identity_number', { length: 40 }).notNull(),
    position: varchar('position', { length: 120 }).notNull(),
    authorization: varchar('authorization', { length: 32 }).notNull(),
    authorizationRef: varchar('authorization_ref', { length: 300 }),
    authorizationExpiresOn: date('authorization_expires_on'),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    adminPermissions: jsonb('admin_permissions').$type<string[]>().notNull().default([]),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `application_id`. */
    application: foreignKey({
      name: 'organization_representatives_application_fk',
      columns: [t.orgId, t.applicationId],
      foreignColumns: [garageApplications.orgId, garageApplications.id],
    }).onDelete('restrict'),
    byOrg: index('organization_representatives_org_idx').on(t.orgId, t.applicationId),
    onePerRegistration: uniqueIndex('organization_representatives_key')
      .on(t.applicationId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** One of the six verification states on a registration (0103).
 *
 *  Six rows, not one status column with six values: verifying a VAT number
 *  says nothing about whether an industry licence is genuine, and a single
 *  status would make a tenant with a sound CR and a lapsed licence
 *  unrepresentable. Each row moves through `LIFECYCLES.verificationState` on
 *  its own.
 *
 *  A tenant may create its rows at `pending` (that is what submitting does)
 *  and may never decide one: 0103's `organization_verification_platform_only`
 *  trigger refuses every other write outside the platform scope, the way
 *  0036's trigger refuses a tenant moving its own `organizations.status`. */
export const organizationVerificationStates = pgTable(
  'organization_verification_states',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    /** `VERIFICATION_STATES` — one of the six. */
    state: varchar('state', { length: 24 }).notNull(),
    /** `VERIFICATION_STATUSES`. `pending` is "nobody has looked yet", which is
     *  where every state starts and is not a judgement. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    reason: text('reason'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    /** The decider's name at the moment of the decision: a user who later
     *  leaves must not take the record of their decision with them. */
    decidedByName: varchar('decided_by_name', { length: 200 }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** `manual` — a person decided. `gov_api` is reserved for the adapter
     *  GV-04 will add and is never written today. */
    source: varchar('source', { length: 16 }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `application_id`. */
    application: foreignKey({
      name: 'organization_verification_states_application_fk',
      columns: [t.orgId, t.applicationId],
      foreignColumns: [garageApplications.orgId, garageApplications.id],
    }).onDelete('restrict'),
    byOrg: index('organization_verification_states_org_idx').on(t.orgId, t.applicationId),
    queue: index('organization_verification_states_queue_idx').on(t.state, t.status),
    onePerState: uniqueIndex('organization_verification_states_key')
      .on(t.applicationId, t.state)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The industry registration forms, as configuration (0103).
 *
 *  Platform-owned like `plans` and `saasPlans`: no tenant columns, readable by
 *  every internal scope because a screen has to render the form it is asked to
 *  fill in, writable only under the platform scope.
 *
 *  **Adding an industry is a row here.** Nothing in the server or the screen
 *  enumerates the four seeded by 0103: the screen renders whatever sections it
 *  is handed and the server validates the answers against the same definition,
 *  so the two cannot disagree about what the form asked. */
export const registrationFormDefinitions = pgTable(
  'registration_form_definitions',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    kind: varchar('kind', { length: 16 }).notNull(),
    version: integer('version').notNull().default(1),
    title: varchar('title', { length: 160 }).notNull(),
    /** `RegistrationFormSection[]`, validated by the contract on the way in
     *  and on the way out. */
    sections: jsonb('sections').$type<unknown[]>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /* One active definition per kind; a new version supersedes the old one by
     * deactivating it, so a registration that recorded `formVersion` can still
     * be read against the form it answered. */
    activeKind: uniqueIndex('registration_form_definitions_active_kind_key')
      .on(t.kind)
      .where(sql`${t.isActive} = true`),
    kindVersion: uniqueIndex('registration_form_definitions_version_key').on(t.kind, t.version),
  }),
)
/* ── end V5-01 ── */

export const supplierApplications = pgTable('supplier_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  company: varchar('company', { length: 200 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  categories: jsonb('categories').$type<string[]>().notNull().default([]),
  regions: jsonb('regions').$type<string[]>().notNull().default([]),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const subscriptionRequests = pgTable('subscription_requests', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id),
  fromPlan: varchar('from_plan', { length: 40 }).notNull(),
  toPlan: varchar('to_plan', { length: 40 }).notNull(),
  direction: varchar('direction', { length: 16 }).notNull(),
  reason: text('reason'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  requestedBy: varchar('requested_by', { length: ULID_LENGTH }),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  effectiveAt: timestamp('effective_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
