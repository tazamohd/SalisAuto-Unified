/** The partner flows that have no session yet: an organization applying to
 *  become a partner, and a colleague accepting a team invite.
 *
 *  They live in `src/auth/**` because they are the two places a partner
 *  credential comes from, and credential provisioning is what this directory
 *  is the fence around (`tests/isolation.test.ts` forbids `withAuthPlane`
 *  anywhere else). Both are authorised by a bearer SECRET the caller holds -
 *  the application token, the invite token - and every lookup is by the
 *  SHA-256 of it, compared in constant time. Neither ever trusts a value the
 *  caller merely asserts: the organization an invite joins comes from the
 *  invite row, the role from the invite row, the limits from the invite row.
 *
 *  What the platform operator does with an application - review, approve,
 *  reject - is NOT here. That runs under the operator's own principal in
 *  `src/partner/applications.ts`.
 */
import { randomBytes } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  PARTNER_REQUIRED_DOCUMENTS,
  type PartnerApplication,
  type PartnerApplicationCreate,
  type PartnerDocumentType,
  type PartnerInvitePreview,
  type PartnerKind,
  type PartnerRole,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import {
  organizations,
  partnerApplicationDocuments,
  partnerApplications,
  partnerInvites,
  partnerMembers,
  partnerOrganizations,
  users,
} from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { inviteStatus, presentApplication, scopeOf } from '../partner/present'
import type { AuthConfig } from './config'
import { withAuthPlane } from './context'
import { checkPasswordPolicy, hashPassword } from './password'
import { digestsMatch, hashSecret } from './tokens'

export interface PartnerOnboardingDeps {
  db: Database
  config: AuthConfig
}

export interface RequestFacts {
  ip?: string
  userAgent?: string
  requestId?: string
}

/** 256 bits, URL-safe. Shown once; only `hashSecret` of it is stored. */
export function newBearerToken(): string {
  return randomBytes(32).toString('base64url')
}

const OPEN_STATUSES = ['draft', 'needs_info'] as const


export function createPartnerOnboarding(deps: PartnerOnboardingDeps) {
  const { db, config } = deps

  /** The application, only if `token` is the one issued with it. A wrong id
   *  and a wrong token are the same 404: neither confirms the other. */
  async function loadByToken(tx: Parameters<Parameters<typeof withAuthPlane>[1]>[0], id: string, token: string) {
    const [row] = await tx
      .select()
      .from(partnerApplications)
      .where(and(eq(partnerApplications.id, id), isNull(partnerApplications.deletedAt)))
      .limit(1)
    const presented = hashSecret(token)
    // Compare against a fixed-shape value when the row is absent so the work
    // done does not depend on whether the id exists.
    const stored = row?.accessTokenHash ?? hashSecret('no-such-application')
    const matches = digestsMatch(presented, stored)
    if (!row || !matches) throw notFound('Application')
    return row
  }

  async function documentsOf(tx: Parameters<Parameters<typeof withAuthPlane>[1]>[0], applicationId: string) {
    return tx
      .select()
      .from(partnerApplicationDocuments)
      .where(and(eq(partnerApplicationDocuments.applicationId, applicationId), isNull(partnerApplicationDocuments.deletedAt)))
  }

  return {
    /** Step 1-2 of PartnerJoin: the kind and the organization's details. */
    async createApplication(
      input: PartnerApplicationCreate,
      facts: RequestFacts,
    ): Promise<{ application: PartnerApplication; accessToken: string }> {
      const accessToken = newBearerToken()
      const id = ulid()
      return withAuthPlane(db, async (tx) => {
        const [partner] = await tx
          .select({ id: partnerOrganizations.id })
          .from(partnerOrganizations)
          .where(
            and(
              eq(partnerOrganizations.crNumber, input.crNumber),
              eq(partnerOrganizations.kind, input.kind),
              isNull(partnerOrganizations.deletedAt),
            ),
          )
          .limit(1)
        if (partner) {
          throw conflict('A partner with this commercial registration number already exists. Ask its account owner to invite you.', {
            en: 'A partner with this commercial registration number already exists. Ask its account owner to invite you.',
            ar: 'يوجد شريك بهذا الرقم من السجل التجاري. اطلب من مالك حسابه دعوتك.',
          })
        }
        const [open] = await tx
          .select({ id: partnerApplications.id })
          .from(partnerApplications)
          .where(
            and(
              eq(partnerApplications.crNumber, input.crNumber),
              eq(partnerApplications.kind, input.kind),
              isNull(partnerApplications.deletedAt),
              sql`${partnerApplications.status} in ('draft','submitted','needs_info')`,
            ),
          )
          .limit(1)
        if (open) {
          throw conflict('An application for this commercial registration number is already open.', {
            en: 'An application for this commercial registration number is already open.',
            ar: 'يوجد طلب مفتوح بهذا الرقم من السجل التجاري.',
          })
        }
        const [row] = await tx
          .insert(partnerApplications)
          .values({
            id,
            kind: input.kind,
            name: input.name,
            nameAr: input.nameAr ?? null,
            crNumber: input.crNumber,
            vatNumber: input.vatNumber ?? null,
            city: input.city ?? null,
            address: input.address ?? null,
            contactName: input.contactName,
            contactEmail: input.contactEmail,
            contactPhone: input.contactPhone,
            status: 'draft',
            accessTokenHash: hashSecret(accessToken),
          })
          .returning()
        void facts
        return { application: presentApplication(row!, []), accessToken }
      })
    },

    /** The applicant's own view of their application (the "under review"
     *  screen polls it). */
    async getApplication(id: string, token: string): Promise<PartnerApplication> {
      return withAuthPlane(db, async (tx) => {
        const row = await loadByToken(tx, id, token)
        return presentApplication(row, await documentsOf(tx, row.id))
      })
    },

    /** Records an uploaded file against the application, replacing the
     *  current one of the same type. Returns the storage key it replaced so
     *  the caller can delete the old bytes. */
    async attachDocument(
      id: string,
      token: string,
      doc: {
        type: PartnerDocumentType
        fileName: string
        contentType: string
        sizeBytes: number
        storageKey: string
        sha256: string
      },
    ): Promise<{ application: PartnerApplication; replacedStorageKey: string | null }> {
      return withAuthPlane(db, async (tx) => {
        const row = await loadByToken(tx, id, token)
        if (!(OPEN_STATUSES as readonly string[]).includes(row.status)) {
          throw ruleViolated('This application can no longer take documents.', 'status')
        }
        if (!PARTNER_REQUIRED_DOCUMENTS[row.kind as PartnerKind].includes(doc.type)) {
          throw badRequest('This document is not part of the application for this kind of partner.', 'type')
        }
        const [existing] = await tx
          .select()
          .from(partnerApplicationDocuments)
          .where(and(eq(partnerApplicationDocuments.applicationId, id), eq(partnerApplicationDocuments.docType, doc.type)))
          .limit(1)
        if (existing) {
          await tx
            .update(partnerApplicationDocuments)
            .set({
              fileName: doc.fileName,
              contentType: doc.contentType,
              sizeBytes: doc.sizeBytes,
              storageKey: doc.storageKey,
              sha256: doc.sha256,
              deletedAt: null,
            })
            .where(eq(partnerApplicationDocuments.id, existing.id))
        } else {
          await tx.insert(partnerApplicationDocuments).values({
            id: ulid(),
            applicationId: id,
            docType: doc.type,
            fileName: doc.fileName,
            contentType: doc.contentType,
            sizeBytes: doc.sizeBytes,
            storageKey: doc.storageKey,
            sha256: doc.sha256,
          })
        }
        return {
          application: presentApplication(row, await documentsOf(tx, id)),
          replacedStorageKey: existing?.storageKey ?? null,
        }
      })
    },

    /** Step 3: send for review. Refused until every required document is in. */
    async submitApplication(id: string, token: string): Promise<PartnerApplication> {
      return withAuthPlane(db, async (tx) => {
        const row = await loadByToken(tx, id, token)
        if (!(OPEN_STATUSES as readonly string[]).includes(row.status)) {
          throw ruleViolated('This application has already been submitted.', 'status')
        }
        const docs = await documentsOf(tx, id)
        const have = new Set(docs.map((d) => d.docType))
        const missing = PARTNER_REQUIRED_DOCUMENTS[row.kind as PartnerKind].filter((t) => !have.has(t))
        if (missing.length > 0) {
          throw ruleViolated(`Upload every required document first. Missing: ${missing.join(', ')}.`, 'documents')
        }
        const [updated] = await tx
          .update(partnerApplications)
          .set({ status: 'submitted', submittedAt: new Date(), decisionNote: null })
          .where(eq(partnerApplications.id, id))
          .returning()
        return presentApplication(updated!, docs)
      })
    },

    /** What the invite link shows before a password is chosen. Consumes
     *  nothing. A bad, used, revoked or expired token is one 404. */
    async previewInvite(token: string): Promise<PartnerInvitePreview> {
      return withAuthPlane(db, async (tx) => {
        const [row] = await tx
          .select({
            invite: partnerInvites,
            orgName: partnerOrganizations.name,
            orgNameAr: partnerOrganizations.nameAr,
            kind: partnerOrganizations.kind,
            orgStatus: partnerOrganizations.status,
            inviterName: users.name,
          })
          .from(partnerInvites)
          .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerInvites.partnerOrgId))
          .leftJoin(users, eq(users.id, partnerInvites.createdBy))
          .where(and(eq(partnerInvites.tokenHash, hashSecret(token)), isNull(partnerInvites.deletedAt)))
          .limit(1)
        if (!row || inviteStatus(row.invite) !== 'pending' || row.orgStatus !== 'active') throw notFound('Invitation')
        return {
          organizationName: row.orgName,
          organizationNameAr: row.orgNameAr,
          kind: row.kind as PartnerKind,
          inviterName: row.inviterName,
          email: row.invite.email,
          name: row.invite.name,
          role: row.invite.partnerRole as PartnerRole,
          approvalLimitHalalas: row.invite.approvalLimitHalalas,
          requestLimitHalalas: row.invite.requestLimitHalalas,
          scope: scopeOf(row.invite.scope),
          expiresAt: row.invite.expiresAt.toISOString(),
          mfaRequired: true as const,
        }
      })
    },

    /** Creates the user (role `partner`, home organization = the partner's)
     *  and the membership from the invite, in one transaction, and spends the
     *  invite. No session is opened: the person signs in, and two-step
     *  verification is required from that first sign-in on. */
    async acceptInvite(
      token: string,
      input: { name: string; password: string },
      facts: RequestFacts,
    ): Promise<{ email: string; organizationSlug: string }> {
      const policy = checkPasswordPolicy(input.password)
      if (policy) throw badRequest(policy.message, 'password')
      const passwordHash = await hashPassword(input.password, config)
      const userId = ulid()

      const accepted = await withAuthPlane(db, async (tx) => {
        const [row] = await tx
          .select({
            invite: partnerInvites,
            partnerOrgId: partnerOrganizations.id,
            homeOrgId: partnerOrganizations.orgId,
            orgStatus: partnerOrganizations.status,
          })
          .from(partnerInvites)
          .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerInvites.partnerOrgId))
          .where(and(eq(partnerInvites.tokenHash, hashSecret(token)), isNull(partnerInvites.deletedAt)))
          .limit(1)
        if (!row || inviteStatus(row.invite) !== 'pending' || row.orgStatus !== 'active') throw notFound('Invitation')
        const invite = row.invite

        const [taken] = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.orgId, row.homeOrgId), eq(users.email, invite.email), isNull(users.deletedAt)))
          .limit(1)
        if (taken) {
          throw conflict('That address already has an account in this organisation. Sign in instead.', {
            en: 'That address already has an account in this organisation. Sign in instead.',
            ar: 'هذا البريد لديه حساب في هذه المنشأة. سجّل الدخول بدلاً من ذلك.',
          })
        }

        await tx.insert(users).values({
          id: userId,
          orgId: row.homeOrgId,
          branchId: null,
          email: invite.email,
          name: input.name,
          role: 'partner',
          passwordHash,
          status: 'active',
          createdBy: invite.createdBy,
          updatedBy: userId,
        })
        await tx.insert(partnerMembers).values({
          id: ulid(),
          orgId: row.homeOrgId,
          partnerOrgId: row.partnerOrgId,
          userId,
          partnerRole: invite.partnerRole,
          status: 'active',
          approvalLimitHalalas: invite.approvalLimitHalalas,
          requestLimitHalalas: invite.requestLimitHalalas,
          scope: invite.scope,
          mfaRequired: true,
          createdBy: invite.createdBy,
          updatedBy: userId,
        })
        // The `accepted` guard in the WHERE is what makes the spend atomic: two
        // concurrent acceptances of one link cannot both pass it.
        const spent = await tx
          .update(partnerInvites)
          .set({ acceptedAt: new Date(), acceptedUserId: userId, updatedBy: userId })
          .where(and(eq(partnerInvites.id, invite.id), isNull(partnerInvites.acceptedAt), isNull(partnerInvites.revokedAt)))
          .returning({ id: partnerInvites.id })
        if (spent.length === 0) throw notFound('Invitation')

        const [org] = await tx.select({ slug: organizations.slug }).from(organizations).where(eq(organizations.id, row.homeOrgId)).limit(1)
        return { email: invite.email, slug: org?.slug ?? '', homeOrgId: row.homeOrgId, role: invite.partnerRole, inviteId: invite.id }
      })

      const actor: Principal = { userId, orgId: accepted.homeOrgId, branchId: null, role: 'partner', scope: 'partner', name: input.name }
      await withTenant(db, actor, (tx) =>
        writeAudit(tx, {
          actor,
          action: 'create',
          entity: 'partner_member',
          entityId: userId,
          after: { event: 'invite_accepted', inviteId: accepted.inviteId, email: accepted.email, role: accepted.role },
          ...facts,
        }),
      )
      return { email: accepted.email, organizationSlug: accepted.slug }
    },
  }
}

export type PartnerOnboarding = ReturnType<typeof createPartnerOnboarding>
