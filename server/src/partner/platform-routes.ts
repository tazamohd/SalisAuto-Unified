/** The platform operator's review of partner applications.
 *
 *    GET  /platform/partner-applications?status=           the queue, across applicants
 *    GET  /platform/partner-applications/:id               one application with its documents
 *    GET  /platform/partner-applications/:id/documents/:docId/file   a document's bytes
 *    POST /platform/partner-applications/:id/decision      approve | reject | request_info
 *    POST /platform/partner-applications/:id/owner-invite  send the owner a fresh invitation
 *
 *  Operator only (`requirePlatformOperator`); the applications' own RLS lets
 *  the platform scope see rows that belong to no tenant yet.
 *
 *  Approving is one transaction: the partner's home `organizations` row (kind
 *  from `PARTNER_KIND_META`), its `partner_organizations` row, the application
 *  marked approved with both ids, its documents re-homed to the new
 *  organization so the partner can read its own papers, and the invitation for
 *  the application's contact as `partner_owner` (seven days). The invitation
 *  e-mail is sent AFTER the commit; if no provider is configured the approval
 *  stands and the response says the invitation was not delivered, so the
 *  operator can send it again (`owner-invite`) rather than the approval being
 *  undone by a mail server.
 *
 *  Nothing here calls an authority. Whether the commercial registration is
 *  genuine is the operator's reading of the uploaded documents until the
 *  `CommercialRegistryVerifier` port has an adapter (register row G-05).
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ulid } from 'ulid'
import {
  PARTNER_INVITE_TTL_DAYS,
  PARTNER_KIND_META,
  PARTNER_PRIMARY_ROLE,
  partnerApplicationDecision,
  partnerApplicationStatus,
  type PartnerKind,
  ulid as ulidSchema,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { TransportUnavailable, type OtpTransport } from '../auth/otp'
import { newBearerToken } from '../auth/partner-onboarding'
import { hashSecret } from '../auth/tokens'
import type { Database } from '../db/client'
import { organizations, partnerApplicationDocuments, partnerApplications, partnerInvites, partnerOrganizations } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePlatformOperator } from '../security/platform'
import type { DocumentStore } from '../storage/documents'
import { presentApplication } from './present'

export interface PartnerPlatformDeps {
  db: Database
  transport: OtpTransport
  documentStore: DocumentStore
}

const DAY_MS = 24 * 60 * 60 * 1000

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function ulidParam(params: unknown, key: string, what: string): string {
  const parsed = ulidSchema.safeParse((params as Record<string, string | undefined>)[key] ?? '')
  if (!parsed.success) throw notFound(what)
  return parsed.data
}

/** A URL-safe, database-unique slug for a partner's home organization. Latin
 *  letters from the name when there are any; otherwise the kind and the last
 *  digits of the registration number, which an Arabic-only name needs. */
async function uniquePartnerSlug(tx: Tx, name: string, kind: PartnerKind, crNumber: string): Promise<string> {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || `${kind}-${crNumber.slice(-6)}`
  for (let attempt = 0; ; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`
    const [clash] = await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, candidate)).limit(1)
    if (!clash) return candidate
  }
}

export function registerPartnerPlatformRoutes(app: FastifyInstance, deps: PartnerPlatformDeps): void {
  const { db, transport, documentStore } = deps

  app.get('/platform/partner-applications', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const query = parse(z.object({ status: partnerApplicationStatus.optional() }), request.query)
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(partnerApplications)
        .where(and(isNull(partnerApplications.deletedAt), query.status ? eq(partnerApplications.status, query.status) : sql`${partnerApplications.status} <> 'draft'`))
        .orderBy(desc(partnerApplications.submittedAt))
        .limit(200)
      return { applications: rows.map((row) => presentApplication(row, [])) }
    })
  })

  app.get('/platform/partner-applications/:id', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = ulidParam(request.params, 'id', 'Application')
    return withTenant(db, principal, async (tx) => {
      const [row] = await tx.select().from(partnerApplications).where(and(eq(partnerApplications.id, id), isNull(partnerApplications.deletedAt))).limit(1)
      if (!row) throw notFound('Application')
      const docs = await tx.select().from(partnerApplicationDocuments).where(and(eq(partnerApplicationDocuments.applicationId, id), isNull(partnerApplicationDocuments.deletedAt)))
      return { application: presentApplication(row, docs) }
    })
  })

  app.get('/platform/partner-applications/:id/documents/:docId/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'v')
    const id = ulidParam(request.params, 'id', 'Application')
    const docId = ulidParam(request.params, 'docId', 'Document')
    const doc = await withTenant(db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(partnerApplicationDocuments)
        .where(and(eq(partnerApplicationDocuments.id, docId), eq(partnerApplicationDocuments.applicationId, id), isNull(partnerApplicationDocuments.deletedAt)))
        .limit(1)
      return found
    })
    if (!doc) throw notFound('Document')
    const stream = await documentStore.read(doc.storageKey)
    const safeName = doc.fileName.replace(/[^\w.\- ]/g, '_')
    return reply
      .header('content-type', doc.contentType)
      .header('content-disposition', `attachment; filename="${safeName}"`)
      .header('x-content-type-options', 'nosniff')
      .send(stream)
  })

  /** Issues the owner's invitation inside `tx` and returns the token to mail. */
  async function issueOwnerInvite(
    tx: Tx,
    input: { homeOrgId: string; partnerOrgId: string; email: string; name: string; byUserId: string },
  ): Promise<string> {
    const token = newBearerToken()
    // An older, still-open owner invitation for the same address is replaced,
    // not stacked: one live link per person.
    await tx
      .update(partnerInvites)
      .set({ revokedAt: new Date(), updatedBy: input.byUserId })
      .where(
        and(
          eq(partnerInvites.partnerOrgId, input.partnerOrgId),
          eq(partnerInvites.email, input.email),
          isNull(partnerInvites.acceptedAt),
          isNull(partnerInvites.revokedAt),
        ),
      )
    await tx.insert(partnerInvites).values({
      id: ulid(),
      orgId: input.homeOrgId,
      partnerOrgId: input.partnerOrgId,
      email: input.email,
      name: input.name,
      partnerRole: PARTNER_PRIMARY_ROLE,
      approvalLimitHalalas: null,
      requestLimitHalalas: null,
      scope: {},
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + PARTNER_INVITE_TTL_DAYS * DAY_MS),
      createdBy: input.byUserId,
      updatedBy: input.byUserId,
    })
    return token
  }

  async function mailOwnerInvite(email: string, token: string): Promise<boolean> {
    try {
      await transport.send({ channel: 'invite', destination: email, code: token, linkPath: '/partner/invite' })
      return true
    } catch (cause) {
      if (cause instanceof TransportUnavailable) return false
      throw cause
    }
  }

  app.post('/platform/partner-applications/:id/decision', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = ulidParam(request.params, 'id', 'Application')
    const input = parse(partnerApplicationDecision, request.body)

    const done = await withTenant(db, principal, async (tx) => {
      const [row] = await tx.select().from(partnerApplications).where(and(eq(partnerApplications.id, id), isNull(partnerApplications.deletedAt))).limit(1)
      if (!row) throw notFound('Application')
      if (row.status !== 'submitted') {
        throw ruleViolated(`Only a submitted application can be decided; this one is ${row.status}.`, 'status')
      }

      if (input.decision !== 'approve') {
        const status = input.decision === 'reject' ? 'rejected' : 'needs_info'
        const [updated] = await tx
          .update(partnerApplications)
          .set({ status, decisionNote: input.note ?? null, decidedAt: new Date(), decidedBy: principal.userId, updatedBy: principal.userId })
          .where(eq(partnerApplications.id, id))
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: input.decision === 'reject' ? 'reject' : 'update',
          entity: 'partner_application',
          entityId: id,
          before: { status: row.status },
          after: { status, note: input.note },
          ...metaOf(request),
        })
        return { application: presentApplication(updated!, []), invite: null as null | { email: string; token: string } }
      }

      const kind = row.kind as PartnerKind
      const homeOrgId = ulid()
      const partnerOrgId = ulid()
      await tx.insert(organizations).values({
        id: homeOrgId,
        name: row.name,
        nameAr: row.nameAr,
        slug: await uniquePartnerSlug(tx, row.name, kind, row.crNumber),
        crNumber: row.crNumber,
        vatNumber: row.vatNumber,
        kind: PARTNER_KIND_META[kind].organizationKind,
        plan: 'starter',
        status: 'active',
      })
      await tx.insert(partnerOrganizations).values({
        id: partnerOrgId,
        orgId: homeOrgId,
        kind,
        name: row.name,
        nameAr: row.nameAr,
        crNumber: row.crNumber,
        vatNumber: row.vatNumber,
        city: row.city,
        address: row.address,
        status: 'active',
        applicationId: row.id,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      const [updated] = await tx
        .update(partnerApplications)
        .set({
          status: 'approved',
          orgId: homeOrgId,
          partnerOrgId,
          decisionNote: input.note ?? null,
          decidedAt: new Date(),
          decidedBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(eq(partnerApplications.id, id))
        .returning()
      await tx.update(partnerApplicationDocuments).set({ orgId: homeOrgId }).where(eq(partnerApplicationDocuments.applicationId, id))
      const token = await issueOwnerInvite(tx, {
        homeOrgId,
        partnerOrgId,
        email: row.contactEmail,
        name: row.contactName,
        byUserId: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'partner_application',
        entityId: id,
        before: { status: row.status },
        after: { status: 'approved', partnerOrgId, homeOrgId, kind },
        orgId: homeOrgId,
        ...metaOf(request),
      })
      return { application: presentApplication(updated!, []), invite: { email: row.contactEmail, token } }
    })

    const inviteDelivered = done.invite ? await mailOwnerInvite(done.invite.email, done.invite.token) : null
    return { application: done.application, inviteDelivered }
  })

  app.post('/platform/partner-applications/:id/owner-invite', async (request) => {
    const principal = principalOf(request)
    requirePlatformOperator(principal, 'e')
    const id = ulidParam(request.params, 'id', 'Application')
    const issued = await withTenant(db, principal, async (tx) => {
      const [row] = await tx.select().from(partnerApplications).where(and(eq(partnerApplications.id, id), isNull(partnerApplications.deletedAt))).limit(1)
      if (!row) throw notFound('Application')
      if (row.status !== 'approved' || !row.orgId || !row.partnerOrgId) {
        throw ruleViolated('Only an approved application has an owner to invite.', 'status')
      }
      const token = await issueOwnerInvite(tx, {
        homeOrgId: row.orgId,
        partnerOrgId: row.partnerOrgId,
        email: row.contactEmail,
        name: row.contactName,
        byUserId: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'partner_application', entityId: id, after: { event: 'owner_invite_sent' }, orgId: row.orgId, ...metaOf(request) })
      return { email: row.contactEmail, token }
    })
    return { inviteDelivered: await mailOwnerInvite(issued.email, issued.token) }
  })
}
