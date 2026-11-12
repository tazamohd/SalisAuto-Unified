/** Partner organisations — the foundation of the Partner Portals
 *  (`drizzle/0149`–`0154`, `server/src/partner/`, `docs/partner-portals/ARCHITECTURE.md`).
 *
 *  A partner is an EXTERNAL organisation — an insurer, a fleet or rental
 *  company, a parts supplier — that works with MANY workshop tenants. It has
 *  one `organizations` row of its own (its "home" tenant, kind `insurer` /
 *  `fleet` / `supplier`) where its people, sessions and audit rows live, and a
 *  `partner_organizations` row that carries what is specific to being a
 *  partner. Its users are ordinary `users` with the `partner` role; WHAT they
 *  may do inside the partner (reviewer, surveyor, fleet manager, driver…) is
 *  the `partnerRole` on their `partner_members` row, and WHICH workshops'
 *  rows they can reach is decided by `partner_workshop_links`, in the
 *  database, by RLS.
 *
 *  Money is integer halalas, as everywhere. The two limits on a member are
 *  halalas; `null` means "no limit set", which for an approval limit is NOT
 *  "unlimited" — see `PARTNER_ROLE_META`. */
import { z } from 'zod'
import { halalas, isoDateTime, ulid } from '../primitives'
import type { ModuleId } from '../rbac'

/* ------------------------------------------------------------------ kinds */

export const PARTNER_KINDS = ['fleet', 'supplier', 'insurer'] as const
export const partnerKind = z.enum(PARTNER_KINDS)
export type PartnerKind = z.infer<typeof partnerKind>

/** The documents each kind submits with its application (PartnerJoin step 3).
 *  An insurer also submits its central-bank (SAMA) licence; a supplier its VAT
 *  certificate. Every kind submits the signatory's authorisation letter. */
export const PARTNER_DOCUMENT_TYPES = [
  'commercial_registration',
  'vat_certificate',
  'regulator_licence',
  'authorization_letter',
] as const
export const partnerDocumentType = z.enum(PARTNER_DOCUMENT_TYPES)
export type PartnerDocumentType = z.infer<typeof partnerDocumentType>

export const PARTNER_REQUIRED_DOCUMENTS: Readonly<Record<PartnerKind, readonly PartnerDocumentType[]>> = {
  fleet: ['commercial_registration', 'authorization_letter'],
  supplier: ['commercial_registration', 'vat_certificate', 'authorization_letter'],
  insurer: ['commercial_registration', 'regulator_licence', 'authorization_letter'],
}

/** English source strings; the app translates them at render. `home` is where
 *  the kind's users land. `organizationKind` is the `organizations.kind` the
 *  partner's home tenant carries (0054's CHECK already admits all three). */
export const PARTNER_KIND_META: Readonly<
  Record<PartnerKind, { label: string; organizationKind: 'fleet' | 'supplier' | 'insurer'; home: string }>
> = {
  fleet: { label: 'Fleet or rental company', organizationKind: 'fleet', home: '/partner/fleet' },
  supplier: { label: 'Parts supplier', organizationKind: 'supplier', home: '/partner/supplier' },
  insurer: { label: 'Insurance company', organizationKind: 'insurer', home: '/partner/insurer' },
}

/* ------------------------------------------------------------------ roles */

/** The roles inside a partner, read off the three Settings boards and
 *  PartnerInvite. `partner_owner` exists in every kind: the primary user the
 *  application names. */
export const PARTNER_ROLES = [
  'partner_owner',
  // Insurer: reviewer · surveyor · finance · claims manager
  'ins_reviewer',
  'ins_surveyor',
  'ins_finance',
  'ins_manager',
  // Fleet: coordinator (requests only) · manager · finance · driver
  'flt_requester',
  'flt_manager',
  'flt_finance',
  'flt_driver',
  // Supplier
  'sup_manager',
  'sup_sales',
  'sup_warehouse',
  'sup_finance',
  'sup_driver',
  'sup_viewer',
] as const
export const partnerRole = z.enum(PARTNER_ROLES)
export type PartnerRole = z.infer<typeof partnerRole>

export interface PartnerRoleMeta {
  /** The kind this role belongs to; `null` for `partner_owner` (every kind). */
  kind: PartnerKind | null
  label: string
  labelAr: string
  /** The approval ceiling the role carries by default, in SAR as the boards
   *  state it (reviewer "up to 15,000", claims manager "up to 60,000", fleet
   *  manager "approves up to 10,000"). `null` = the role does not approve.
   *  Stored per member in halalas (`approvalLimitHalalas`), so an owner can
   *  tighten or widen it per person; this is only the default offered. */
  defaultApprovalLimitSar: number | null
  /** The role is confined to named vehicles (`scope.vehicleIds`). */
  vehicleScoped: boolean
  /** A field role that works from a phone app (survey, delivery, driver). */
  fieldRole: boolean
}

export const PARTNER_ROLE_META: Readonly<Record<PartnerRole, PartnerRoleMeta>> = {
  partner_owner: { kind: null, label: 'Account owner', labelAr: 'مالك الحساب', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  ins_reviewer: { kind: 'insurer', label: 'Claims reviewer', labelAr: 'مراجع مطالبات', defaultApprovalLimitSar: 15000, vehicleScoped: false, fieldRole: false },
  ins_surveyor: { kind: 'insurer', label: 'Field surveyor', labelAr: 'معاين ميداني', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: true },
  ins_finance: { kind: 'insurer', label: 'Finance', labelAr: 'مالية', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  ins_manager: { kind: 'insurer', label: 'Claims manager', labelAr: 'مدير المطالبات', defaultApprovalLimitSar: 60000, vehicleScoped: false, fieldRole: false },
  flt_requester: { kind: 'fleet', label: 'Maintenance coordinator', labelAr: 'منسق صيانة', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  flt_manager: { kind: 'fleet', label: 'Fleet manager', labelAr: 'مدير الأسطول', defaultApprovalLimitSar: 10000, vehicleScoped: false, fieldRole: false },
  flt_finance: { kind: 'fleet', label: 'Finance manager', labelAr: 'المدير المالي', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  flt_driver: { kind: 'fleet', label: 'Driver', labelAr: 'سائق', defaultApprovalLimitSar: null, vehicleScoped: true, fieldRole: true },
  sup_manager: { kind: 'supplier', label: 'Supplier manager', labelAr: 'مدير المورد', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  sup_sales: { kind: 'supplier', label: 'Sales and quotations', labelAr: 'مبيعات وعروض أسعار', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  sup_warehouse: { kind: 'supplier', label: 'Warehouse', labelAr: 'المستودع', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  sup_finance: { kind: 'supplier', label: 'Finance', labelAr: 'مالية', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
  sup_driver: { kind: 'supplier', label: 'Delivery driver', labelAr: 'سائق توصيل', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: true },
  sup_viewer: { kind: 'supplier', label: 'View only', labelAr: 'مشاهدة فقط', defaultApprovalLimitSar: null, vehicleScoped: false, fieldRole: false },
}

/** The roles a kind may hold: its own plus the owner. */
export function partnerRolesFor(kind: PartnerKind): PartnerRole[] {
  return PARTNER_ROLES.filter((r) => PARTNER_ROLE_META[r].kind === null || PARTNER_ROLE_META[r].kind === kind)
}

/** The role the application's primary user receives. */
export const PARTNER_PRIMARY_ROLE: PartnerRole = 'partner_owner'

/* ------------------------------------------------------------ permissions */

/** The RBAC modules the partner portals own (`rbac.ts`). The `partner` user
 *  role holds `v` on `partnerportal` and the one module for its kind; the
 *  finer, per-member grants are `PARTNER_ROLE_GRANTS` below. A portal agent
 *  that needs another module adds it to BOTH. */
export const PARTNER_MODULE_IDS = [
  'partnerportal',
  'partnerteam',
  'partnerlinks',
  'partnerinsurer',
  'partnerfleet',
  'partnersupplier',
] as const satisfies readonly ModuleId[]
export type PartnerModuleId = (typeof PARTNER_MODULE_IDS)[number]

/** The module a partner kind's own routes are gated on. */
export const PARTNER_KIND_MODULE: Readonly<Record<PartnerKind, PartnerModuleId>> = {
  insurer: 'partnerinsurer',
  fleet: 'partnerfleet',
  supplier: 'partnersupplier',
}

/** partner role → module → granted letters (`v c e d a x`, as `PERMS`).
 *
 *  This layer says what a MEMBER may do inside a partner. It never says which
 *  rows: that is RLS. A role absent from a module holds nothing on it. The
 *  portal agents extend the kind's own module row for their roles; they do not
 *  add rows for other kinds. */
export const PARTNER_ROLE_GRANTS: Readonly<Record<PartnerRole, Readonly<Partial<Record<PartnerModuleId, string>>>>> = {
  partner_owner: { partnerportal: 'v', partnerteam: 'vcedx', partnerlinks: 'vced', partnerinsurer: 'vcedax', partnerfleet: 'vcedax', partnersupplier: 'vcedax' },
  ins_reviewer: { partnerportal: 'v', partnerteam: 'v', partnerlinks: 'v', partnerinsurer: 'vcea' },
  ins_surveyor: { partnerportal: 'v', partnerinsurer: 'vc' },
  ins_finance: { partnerportal: 'v', partnerteam: 'v', partnerlinks: 'v', partnerinsurer: 'vx' },
  ins_manager: { partnerportal: 'v', partnerteam: 'vc', partnerlinks: 'vce', partnerinsurer: 'vcedax' },
  flt_requester: { partnerportal: 'v', partnerlinks: 'v', partnerfleet: 'vc' },
  flt_manager: { partnerportal: 'v', partnerteam: 'vc', partnerlinks: 'vce', partnerfleet: 'vceax' },
  flt_finance: { partnerportal: 'v', partnerteam: 'v', partnerlinks: 'v', partnerfleet: 'vax' },
  flt_driver: { partnerportal: 'v', partnerfleet: 'vc' },
  sup_manager: { partnerportal: 'v', partnerteam: 'vc', partnerlinks: 'vce', partnersupplier: 'vcedax' },
  sup_sales: { partnerportal: 'v', partnerlinks: 'v', partnersupplier: 'vce' },
  sup_warehouse: { partnerportal: 'v', partnersupplier: 'vce' },
  sup_finance: { partnerportal: 'v', partnerteam: 'v', partnerlinks: 'v', partnersupplier: 'vx' },
  sup_driver: { partnerportal: 'v', partnersupplier: 'vc' },
  sup_viewer: { partnerportal: 'v', partnersupplier: 'v' },
}

export function partnerCan(role: PartnerRole, module: PartnerModuleId, act: 'v' | 'c' | 'e' | 'd' | 'a' | 'x'): boolean {
  return (PARTNER_ROLE_GRANTS[role]?.[module] ?? '').includes(act)
}

/* ---------------------------------------------------------- shared shapes */

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{9,16}$/, 'Enter a valid mobile number.')

/** What confines a member beyond the partner itself. For a fleet driver or
 *  requester: the vehicles they may see and request for. Optional everywhere
 *  else. A portal agent reads it; the foundation only stores it. */
export const partnerMemberScope = z
  .object({
    vehicleIds: z.array(ulid).max(500).default([]),
    /** A label the boards show ("Riyadh branch · 9 vehicles"), set by the inviter. */
    label: z.string().trim().max(120).optional(),
  })
  .strict()
export type PartnerMemberScope = z.infer<typeof partnerMemberScope>

export const partnerOrgStatus = z.enum(['active', 'suspended'])
export type PartnerOrgStatus = z.infer<typeof partnerOrgStatus>

/* ----------------------------------------------------------- organisation */

export const partnerOrganization = z.object({
  id: ulid,
  /** The partner's home `organizations` row. */
  orgId: ulid,
  kind: partnerKind,
  name: z.string(),
  nameAr: z.string().nullable(),
  crNumber: z.string().nullable(),
  vatNumber: z.string().nullable(),
  city: z.string().nullable(),
  status: partnerOrgStatus,
  /** The slug a member signs in with when their address exists in more than
   *  one organisation (`POST /auth/login` `orgSlug`). */
  slug: z.string(),
  createdAt: isoDateTime,
})
export type PartnerOrganization = z.infer<typeof partnerOrganization>

/* ----------------------------------------------------------------- member */

export const partnerMemberStatus = z.enum(['active', 'suspended'])
export type PartnerMemberStatus = z.infer<typeof partnerMemberStatus>

export const partnerMember = z.object({
  id: ulid,
  userId: ulid,
  name: z.string(),
  email: z.string(),
  role: partnerRole,
  status: partnerMemberStatus,
  approvalLimitHalalas: halalas.nullable(),
  requestLimitHalalas: halalas.nullable(),
  scope: partnerMemberScope,
  mfaEnrolled: z.boolean(),
  createdAt: isoDateTime,
})
export type PartnerMember = z.infer<typeof partnerMember>

export const partnerMemberUpdate = z
  .object({
    role: partnerRole.optional(),
    status: partnerMemberStatus.optional(),
    approvalLimitHalalas: halalas.nullable().optional(),
    requestLimitHalalas: halalas.nullable().optional(),
    scope: partnerMemberScope.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change.')
export type PartnerMemberUpdate = z.infer<typeof partnerMemberUpdate>

/* ----------------------------------------------------------------- invite */

/** An invite lives seven days (PartnerInvite: "الدعوة صالحة 7 أيام"). */
export const PARTNER_INVITE_TTL_DAYS = 7

export const partnerInviteStatus = z.enum(['pending', 'accepted', 'revoked', 'expired'])
export type PartnerInviteStatus = z.infer<typeof partnerInviteStatus>

export const partnerInviteCreate = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    name: z.string().trim().min(1).max(200).optional(),
    role: partnerRole,
    approvalLimitHalalas: halalas.nullable().optional(),
    requestLimitHalalas: halalas.nullable().optional(),
    scope: partnerMemberScope.optional(),
  })
  .strict()
export type PartnerInviteCreate = z.infer<typeof partnerInviteCreate>

export const partnerInvite = z.object({
  id: ulid,
  email: z.string(),
  name: z.string().nullable(),
  role: partnerRole,
  approvalLimitHalalas: halalas.nullable(),
  requestLimitHalalas: halalas.nullable(),
  scope: partnerMemberScope,
  status: partnerInviteStatus,
  expiresAt: isoDateTime,
  createdAt: isoDateTime,
})
export type PartnerInvite = z.infer<typeof partnerInvite>

/** What the invitee sees before choosing a password: the organisation, the
 *  role, the vehicle scope and the limits — exactly the rows PartnerInvite
 *  shows — and nothing else. */
export const partnerInvitePreview = z.object({
  organizationName: z.string(),
  organizationNameAr: z.string().nullable(),
  kind: partnerKind,
  inviterName: z.string().nullable(),
  email: z.string(),
  name: z.string().nullable(),
  role: partnerRole,
  approvalLimitHalalas: halalas.nullable(),
  requestLimitHalalas: halalas.nullable(),
  scope: partnerMemberScope,
  expiresAt: isoDateTime,
  mfaRequired: z.literal(true),
})
export type PartnerInvitePreview = z.infer<typeof partnerInvitePreview>

export const partnerInviteAccept = z
  .object({
    name: z.string().trim().min(1, 'Please enter your name.').max(200),
    password: z.string().min(1).max(200),
  })
  .strict()
export type PartnerInviteAccept = z.infer<typeof partnerInviteAccept>

/* ------------------------------------------------------------------- link */

/** `pending_partner`: a workshop invited the partner and waits for it.
 *  `pending_workshop`: the partner invited the workshop and waits for it.
 *  Only the side that did NOT invite may accept; a trigger in the database
 *  (`partner_links_guard`, 0152) holds that, not only the route. */
export const partnerLinkStatus = z.enum(['pending_partner', 'pending_workshop', 'active', 'declined', 'revoked'])
export type PartnerLinkStatus = z.infer<typeof partnerLinkStatus>

export const partnerLinkInitiator = z.enum(['partner', 'workshop'])
export type PartnerLinkInitiator = z.infer<typeof partnerLinkInitiator>

export const partnerWorkshopLink = z.object({
  id: ulid,
  partnerOrgId: ulid,
  partnerName: z.string(),
  partnerKind: partnerKind,
  /** The workshop tenant. */
  workshopOrgId: ulid,
  workshopName: z.string(),
  workshopSlug: z.string(),
  status: partnerLinkStatus,
  initiatedBy: partnerLinkInitiator,
  invitedByName: z.string().nullable(),
  respondedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
})
export type PartnerWorkshopLink = z.infer<typeof partnerWorkshopLink>

/** Partner → workshop: name the workshop by its public slug. */
export const partnerLinkInviteByPartner = z.object({ workshopSlug: z.string().trim().min(1).max(80) }).strict()
/** Workshop → partner: pick from the partner directory. */
export const partnerLinkInviteByWorkshop = z.object({ partnerOrgId: ulid }).strict()
export const partnerLinkRespond = z.object({ decision: z.enum(['accept', 'decline']) }).strict()

/** One row of the directory a counterparty searches when it invites. Only
 *  what the public garage directory already shows: a name, a kind, a city. */
export const partnerDirectoryEntry = z.object({
  id: ulid,
  name: z.string(),
  nameAr: z.string().nullable(),
  kind: partnerKind,
  city: z.string().nullable(),
})
export type PartnerDirectoryEntry = z.infer<typeof partnerDirectoryEntry>

/* ------------------------------------------------------------ application */

export const partnerApplicationStatus = z.enum(['draft', 'submitted', 'needs_info', 'approved', 'rejected'])
export type PartnerApplicationStatus = z.infer<typeof partnerApplicationStatus>

const crNumberSchema = z.string().trim().regex(/^\d{10}$/, 'A commercial registration number is ten digits.')
const vatNumberSchema = z.string().trim().regex(/^3\d{14}$/, 'A VAT number is fifteen digits starting with 3.')

export const partnerApplicationCreate = z
  .object({
    kind: partnerKind,
    name: z.string().trim().min(2).max(200),
    nameAr: z.string().trim().max(200).optional(),
    crNumber: crNumberSchema,
    vatNumber: vatNumberSchema.optional(),
    city: z.string().trim().max(80).optional(),
    address: z.string().trim().max(300).optional(),
    contactName: z.string().trim().min(1).max(200),
    contactEmail: z.string().trim().toLowerCase().email().max(254),
    contactPhone: phoneSchema,
  })
  .strict()
export type PartnerApplicationCreate = z.infer<typeof partnerApplicationCreate>

export const partnerApplicationDocument = z.object({
  id: ulid,
  type: partnerDocumentType,
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  uploadedAt: isoDateTime,
})
export type PartnerApplicationDocument = z.infer<typeof partnerApplicationDocument>

export const partnerApplication = z.object({
  id: ulid,
  kind: partnerKind,
  name: z.string(),
  nameAr: z.string().nullable(),
  crNumber: z.string(),
  vatNumber: z.string().nullable(),
  city: z.string().nullable(),
  address: z.string().nullable(),
  contactName: z.string(),
  contactEmail: z.string(),
  contactPhone: z.string(),
  status: partnerApplicationStatus,
  decisionNote: z.string().nullable(),
  submittedAt: isoDateTime.nullable(),
  decidedAt: isoDateTime.nullable(),
  requiredDocuments: z.array(partnerDocumentType),
  documents: z.array(partnerApplicationDocument),
  createdAt: isoDateTime,
})
export type PartnerApplication = z.infer<typeof partnerApplication>

/** What the applicant is given on creating the application: the id, and the
 *  bearer token that authorises the next calls (documents, submit, status).
 *  Shown once; only its hash is stored. */
export const partnerApplicationCreated = z.object({
  application: partnerApplication,
  accessToken: z.string(),
})
export type PartnerApplicationCreated = z.infer<typeof partnerApplicationCreated>

export const PARTNER_APPLICATION_TOKEN_HEADER = 'x-application-token'

export const partnerApplicationDecision = z
  .object({
    decision: z.enum(['approve', 'reject', 'request_info']),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((v) => v.decision === 'approve' || (v.note ?? '').length > 0, {
    message: 'Say why when you reject an application or ask for more information.',
    path: ['note'],
  })
export type PartnerApplicationDecision = z.infer<typeof partnerApplicationDecision>

/** The commercial-registration "fetch data" step. The answer is what OUR port
 *  says it needs (`CommercialRegistryRecord`); until an authority adapter is
 *  registered the route answers 503 with a localized reason. */
export const partnerRegistryLookup = z.object({ crNumber: crNumberSchema, name: z.string().trim().max(200).optional() }).strict()
export const partnerRegistryLookupResult = z.object({
  registeredName: z.string().nullable(),
  standing: z.enum(['active', 'expired', 'suspended', 'cancelled']).nullable(),
  issuedOn: z.string().nullable(),
  expiresOn: z.string().nullable(),
  checkedAt: z.string(),
})
export type PartnerRegistryLookupResult = z.infer<typeof partnerRegistryLookupResult>

/* --------------------------------------------------------------------- me */

export const partnerLinkedWorkshop = z.object({
  linkId: ulid,
  orgId: ulid,
  name: z.string(),
  slug: z.string(),
})
export type PartnerLinkedWorkshop = z.infer<typeof partnerLinkedWorkshop>

/** `GET /partner/me` — everything the shell needs in one call. */
export const partnerMe = z.object({
  organization: partnerOrganization,
  member: z.object({
    id: ulid,
    userId: ulid,
    name: z.string(),
    email: z.string(),
    role: partnerRole,
    approvalLimitHalalas: halalas.nullable(),
    requestLimitHalalas: halalas.nullable(),
    scope: partnerMemberScope,
    /** What this member may do, module by module (`PARTNER_ROLE_GRANTS`). */
    grants: z.record(z.string(), z.string()),
  }),
  /** Two-factor is required for every partner member. `mfaEnrolled` false
   *  means the shell must send them to enrolment: every route but this one and
   *  the enrolment routes answers 403 until it is true. */
  mfaRequired: z.boolean(),
  mfaEnrolled: z.boolean(),
  linkedWorkshops: z.array(partnerLinkedWorkshop),
  pendingLinks: z.number().int().nonnegative(),
})
export type PartnerMe = z.infer<typeof partnerMe>
