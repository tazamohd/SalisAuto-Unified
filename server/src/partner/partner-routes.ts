/** A partner's own surface - everything a signed-in partner member reaches.
 *
 *    GET    /partner/me                                  org, kind, role, limits, linked workshops
 *    GET    /partner/team                                members and invites
 *    POST   /partner/team/invites                        invite a colleague (7 days)
 *    POST   /partner/team/invites/:id/resend             a fresh link, a fresh 7 days
 *    DELETE /partner/team/invites/:id                    revoke
 *    PATCH  /partner/team/members/:id                    role, limits, scope, suspend
 *    GET    /partner/links                               the workshops linked to this partner
 *    GET    /partner/workshops                           the directory to invite from
 *    POST   /partner/links                               invite a workshop (by slug)
 *    POST   /partner/links/:id/respond                   accept / decline a workshop's invite
 *    POST   /partner/links/:id/revoke                    end a link, or withdraw an invite
 *
 *  Every route is `requirePermission` (may this USER ROLE reach the module?)
 *  then `withPartner` (is the user an active member of an active partner, and
 *  has the second factor been enrolled?) then `requirePartnerGrant` (may this
 *  MEMBER'S partner role do it?). The three answer different questions and none
 *  stands in for another.
 *
 *  Cross-tenant: the only workshop rows these routes touch are
 *  `partner_workshop_links` (policy `p_partner`) and the directory view of
 *  garage `organizations` (policy `p_partner_directory`). Neither reaches any
 *  workshop data; that is what a LINK, once active, opens on the portal
 *  tables the portal agents add.
 */
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ulid } from 'ulid'
import {
  PARTNER_INVITE_TTL_DAYS,
  PARTNER_ROLE_META,
  partnerInviteCreate,
  partnerLinkInviteByPartner,
  partnerLinkRespond,
  partnerMemberUpdate,
  partnerRolesFor,
  type PartnerLinkStatus,
  type PartnerMe,
  type PartnerRole,
  ulid as ulidSchema,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { hashSecret } from '../auth/tokens'
import { TransportUnavailable, type OtpTransport } from '../auth/otp'
import { newBearerToken } from '../auth/partner-onboarding'
import type { Database } from '../db/client'
import {
  organizations,
  partnerInvites,
  partnerMembers,
  partnerOrganizations,
  partnerWorkshopLinks,
  userMfa,
  users,
} from '../db/schema'
import type { Tx } from '../db/tenant'
import { badRequest, conflict, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { grantsOf, requirePartnerGrant, withPartner, type PartnerContext } from './context'
import { inviteStatus, presentInvite, presentOrganization, scopeOf } from './present'

export interface PartnerRouteDeps {
  db: Database
  transport: OtpTransport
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

function idOf(params: unknown, what: string): string {
  const parsed = ulidSchema.safeParse((params as { id?: string }).id ?? '')
  if (!parsed.success) throw notFound(what)
  return parsed.data
}

/** Sends an invite link. The role-and-kind-specific wording is the template's;
 *  the link path is a constant of ours, never a request value. */
async function deliverInvite(transport: OtpTransport, email: string, token: string): Promise<void> {
  await transport.send({ channel: 'invite', destination: email, code: token, linkPath: '/partner/invite' })
}

export function registerPartnerRoutes(app: FastifyInstance, deps: PartnerRouteDeps): void {
  const { db, transport } = deps

  /* ------------------------------------------------------------------ me */

  app.get('/partner/me', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerportal', 'v')
    return withPartner(
      db,
      principal,
      async (tx, ctx): Promise<{ me: PartnerMe }> => {
        const [org] = await tx.select().from(partnerOrganizations).where(eq(partnerOrganizations.id, ctx.partnerOrgId)).limit(1)
        const [home] = await tx.select({ slug: organizations.slug }).from(organizations).where(eq(organizations.id, org!.orgId)).limit(1)
        const [self] = await tx.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, ctx.userId)).limit(1)

        const linked = await tx
          .select({ linkId: partnerWorkshopLinks.id, orgId: partnerWorkshopLinks.orgId, name: organizations.name, slug: organizations.slug })
          .from(partnerWorkshopLinks)
          .innerJoin(organizations, eq(organizations.id, partnerWorkshopLinks.orgId))
          .where(
            and(
              eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
              eq(partnerWorkshopLinks.status, 'active'),
              isNull(partnerWorkshopLinks.deletedAt),
            ),
          )
          .orderBy(asc(organizations.name))
        const [pending] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(partnerWorkshopLinks)
          .where(
            and(
              eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
              eq(partnerWorkshopLinks.status, 'pending_partner'),
              isNull(partnerWorkshopLinks.deletedAt),
            ),
          )

        return {
          me: {
            organization: presentOrganization(org!, home?.slug ?? ''),
            member: {
              id: ctx.memberId,
              userId: ctx.userId,
              name: self?.name ?? '',
              email: self?.email ?? '',
              role: ctx.role,
              approvalLimitHalalas: ctx.approvalLimitHalalas,
              requestLimitHalalas: ctx.requestLimitHalalas,
              scope: ctx.scope,
              grants: grantsOf(ctx.role),
            },
            mfaRequired: ctx.mfaRequired,
            mfaEnrolled: ctx.mfaEnrolled,
            linkedWorkshops: linked,
            pendingLinks: pending?.n ?? 0,
          },
        }
      },
      { allowUnenrolled: true },
    )
  })

  /* ---------------------------------------------------------------- team */

  app.get('/partner/team', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerteam', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerteam', 'v')
      const members = await tx
        .select({ member: partnerMembers, name: users.name, email: users.email })
        .from(partnerMembers)
        .innerJoin(users, eq(users.id, partnerMembers.userId))
        .where(and(eq(partnerMembers.partnerOrgId, ctx.partnerOrgId), isNull(partnerMembers.deletedAt)))
        .orderBy(asc(users.name))
      const enrolled = members.length
        ? await tx
            .select({ userId: userMfa.userId })
            .from(userMfa)
            .where(
              and(
                inArray(userMfa.userId, members.map((m) => m.member.userId)),
                sql`${userMfa.totpConfirmedAt} is not null`,
                isNull(userMfa.deletedAt),
              ),
            )
        : []
      const enrolledIds = new Set(enrolled.map((e) => e.userId))
      const invites = await tx
        .select()
        .from(partnerInvites)
        .where(and(eq(partnerInvites.partnerOrgId, ctx.partnerOrgId), isNull(partnerInvites.deletedAt)))
        .orderBy(desc(partnerInvites.createdAt))
        .limit(100)
      return {
        members: members.map(({ member, name, email }) => ({
          id: member.id,
          userId: member.userId,
          name,
          email,
          role: member.partnerRole as PartnerRole,
          status: member.status as 'active' | 'suspended',
          approvalLimitHalalas: member.approvalLimitHalalas,
          requestLimitHalalas: member.requestLimitHalalas,
          scope: scopeOf(member.scope),
          mfaEnrolled: enrolledIds.has(member.userId),
          createdAt: member.createdAt.toISOString(),
        })),
        invites: invites.map(presentInvite),
      }
    })
  })

  /** What the inviter is allowed to hand out. An owner may give anything the
   *  kind allows; anyone else may not make an owner and may not give a limit
   *  above their own. */
  function assertMayGrant(
    ctx: PartnerContext,
    role: PartnerRole,
    limits: { approvalLimitHalalas?: number | null; requestLimitHalalas?: number | null },
  ): void {
    if (!partnerRolesFor(ctx.partnerKind).includes(role)) {
      throw ruleViolated(`The ${role} role does not exist for a ${ctx.partnerKind} partner.`, 'role')
    }
    if (ctx.role === 'partner_owner') return
    if (role === 'partner_owner') throw forbidden('Only an account owner can make another account owner.')
    const wants = limits.approvalLimitHalalas
    if (wants !== undefined && wants !== null && (ctx.approvalLimitHalalas === null || wants > ctx.approvalLimitHalalas)) {
      throw forbidden('You cannot give a colleague a higher approval limit than your own.')
    }
  }

  app.post('/partner/team/invites', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerteam', 'c')
    const input = parse(partnerInviteCreate, request.body)

    const token = newBearerToken()
    const created = await withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerteam', 'c')
      // The limit actually stored: the one asked for, else the role's default
      // (the boards: reviewer 15,000, claims manager 60,000, fleet manager
      // 10,000), else none. Checked against the inviter's own BEFORE it is stored.
      const defaultSar = PARTNER_ROLE_META[input.role].defaultApprovalLimitSar
      const approvalLimit =
        input.approvalLimitHalalas !== undefined ? input.approvalLimitHalalas : defaultSar === null ? null : defaultSar * 100
      assertMayGrant(ctx, input.role, { approvalLimitHalalas: approvalLimit })

      const [org] = await tx.select({ orgId: partnerOrganizations.orgId }).from(partnerOrganizations).where(eq(partnerOrganizations.id, ctx.partnerOrgId)).limit(1)
      const [member] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.orgId, org!.orgId), eq(users.email, input.email), isNull(users.deletedAt)))
        .limit(1)
      if (member) throw conflict('That address is already a member of this organisation.')
      const [open] = await tx
        .select()
        .from(partnerInvites)
        .where(
          and(
            eq(partnerInvites.partnerOrgId, ctx.partnerOrgId),
            eq(partnerInvites.email, input.email),
            isNull(partnerInvites.acceptedAt),
            isNull(partnerInvites.revokedAt),
            sql`${partnerInvites.expiresAt} > now()`,
          ),
        )
        .limit(1)
      if (open) throw conflict('That address already has a pending invitation. Resend or revoke it.')

      const [row] = await tx
        .insert(partnerInvites)
        .values({
          id: ulid(),
          orgId: org!.orgId,
          partnerOrgId: ctx.partnerOrgId,
          email: input.email,
          name: input.name ?? null,
          partnerRole: input.role,
          approvalLimitHalalas: approvalLimit,
          requestLimitHalalas: input.requestLimitHalalas ?? null,
          scope: input.scope ?? {},
          tokenHash: hashSecret(token),
          expiresAt: new Date(Date.now() + PARTNER_INVITE_TTL_DAYS * DAY_MS),
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'partner_invite',
        entityId: row!.id,
        after: { email: input.email, role: input.role, approvalLimitHalalas: row!.approvalLimitHalalas, requestLimitHalalas: row!.requestLimitHalalas },
        ...metaOf(request),
      })
      return row!
    })

    try {
      await deliverInvite(transport, created.email, token)
    } catch (cause) {
      if (!(cause instanceof TransportUnavailable)) throw cause
      // An invite nobody can open is not an invite: withdraw it, so the
      // address is not stuck behind "already has a pending invitation".
      await withPartner(db, principal, (tx) =>
        tx.update(partnerInvites).set({ revokedAt: new Date(), updatedBy: principal.userId }).where(eq(partnerInvites.id, created.id)),
      )
      throw externalDependencyUnavailable('The invitation could not be delivered: this deployment has no e-mail provider configured.', {
        en: 'The invitation could not be delivered: this deployment has no e-mail provider configured.',
        ar: 'تعذّر إرسال الدعوة: لم يُضبط مزوّد البريد الإلكتروني في هذا النشر.',
      })
    }
    return reply.code(201).send({ invite: presentInvite(created) })
  })

  app.post('/partner/team/invites/:id/resend', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerteam', 'c')
    const id = idOf(request.params, 'Invitation')
    const token = newBearerToken()
    const row = await withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerteam', 'c')
      const [found] = await tx
        .select()
        .from(partnerInvites)
        .where(and(eq(partnerInvites.id, id), eq(partnerInvites.partnerOrgId, ctx.partnerOrgId), isNull(partnerInvites.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Invitation')
      if (found.acceptedAt || found.revokedAt) throw ruleViolated('This invitation has already been used or revoked.', 'status')
      assertMayGrant(ctx, found.partnerRole as PartnerRole, { approvalLimitHalalas: found.approvalLimitHalalas })
      const [updated] = await tx
        .update(partnerInvites)
        .set({ tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + PARTNER_INVITE_TTL_DAYS * DAY_MS), updatedBy: principal.userId })
        .where(eq(partnerInvites.id, id))
        .returning()
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'partner_invite', entityId: id, after: { event: 'resent' }, ...metaOf(request) })
      return updated!
    })
    try {
      await deliverInvite(transport, row.email, token)
    } catch (cause) {
      if (!(cause instanceof TransportUnavailable)) throw cause
      throw externalDependencyUnavailable('The invitation could not be delivered: this deployment has no e-mail provider configured.', {
        en: 'The invitation could not be delivered: this deployment has no e-mail provider configured.',
        ar: 'تعذّر إرسال الدعوة: لم يُضبط مزوّد البريد الإلكتروني في هذا النشر.',
      })
    }
    return { invite: presentInvite(row) }
  })

  app.delete('/partner/team/invites/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerteam', 'd')
    const id = idOf(request.params, 'Invitation')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerteam', 'd')
      const [found] = await tx
        .select()
        .from(partnerInvites)
        .where(and(eq(partnerInvites.id, id), eq(partnerInvites.partnerOrgId, ctx.partnerOrgId), isNull(partnerInvites.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Invitation')
      if (inviteStatus(found) === 'accepted') throw ruleViolated('This invitation was already accepted.', 'status')
      const [updated] = await tx
        .update(partnerInvites)
        .set({ revokedAt: found.revokedAt ?? new Date(), updatedBy: principal.userId })
        .where(eq(partnerInvites.id, id))
        .returning()
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'partner_invite', entityId: id, after: { event: 'revoked' }, ...metaOf(request) })
      return { invite: presentInvite(updated!) }
    })
  })

  app.patch('/partner/team/members/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerteam', 'e')
    const id = idOf(request.params, 'Member')
    const input = parse(partnerMemberUpdate, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerteam', 'e')
      const [found] = await tx
        .select()
        .from(partnerMembers)
        .where(and(eq(partnerMembers.id, id), eq(partnerMembers.partnerOrgId, ctx.partnerOrgId), isNull(partnerMembers.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Member')
      const isSelf = found.userId === ctx.userId
      if (isSelf && (input.role !== undefined || input.status !== undefined || input.approvalLimitHalalas !== undefined)) {
        throw forbidden('You cannot change your own role, status or approval limit.')
      }
      if (ctx.role !== 'partner_owner' && found.partnerRole === 'partner_owner') {
        throw forbidden('Only an account owner can change another account owner.')
      }
      if (input.role) assertMayGrant(ctx, input.role, input)
      else if (input.approvalLimitHalalas !== undefined) assertMayGrant(ctx, found.partnerRole as PartnerRole, input)

      const losesOwner = found.partnerRole === 'partner_owner' && ((input.role && input.role !== 'partner_owner') || input.status === 'suspended')
      if (losesOwner) {
        const [others] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(partnerMembers)
          .where(
            and(
              eq(partnerMembers.partnerOrgId, ctx.partnerOrgId),
              eq(partnerMembers.partnerRole, 'partner_owner'),
              eq(partnerMembers.status, 'active'),
              isNull(partnerMembers.deletedAt),
              sql`${partnerMembers.id} <> ${id}`,
            ),
          )
        if ((others?.n ?? 0) === 0) throw ruleViolated('A partner must keep at least one active account owner.', 'role')
      }

      const [updated] = await tx
        .update(partnerMembers)
        .set({
          ...(input.role ? { partnerRole: input.role } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(input.approvalLimitHalalas !== undefined ? { approvalLimitHalalas: input.approvalLimitHalalas } : {}),
          ...(input.requestLimitHalalas !== undefined ? { requestLimitHalalas: input.requestLimitHalalas } : {}),
          ...(input.scope ? { scope: input.scope } : {}),
          updatedBy: principal.userId,
        })
        .where(eq(partnerMembers.id, id))
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'partner_member',
        entityId: id,
        before: { role: found.partnerRole, status: found.status, approvalLimitHalalas: found.approvalLimitHalalas, requestLimitHalalas: found.requestLimitHalalas },
        after: { role: updated!.partnerRole, status: updated!.status, approvalLimitHalalas: updated!.approvalLimitHalalas, requestLimitHalalas: updated!.requestLimitHalalas },
        ...metaOf(request),
      })
      return { ok: true as const }
    })
  })

  /* --------------------------------------------------------------- links */

  async function listLinks(tx: Tx, partnerOrgId: string) {
    const rows = await tx
      .select({
        link: partnerWorkshopLinks,
        workshopName: organizations.name,
        workshopSlug: organizations.slug,
      })
      .from(partnerWorkshopLinks)
      .leftJoin(organizations, eq(organizations.id, partnerWorkshopLinks.orgId))
      .where(and(eq(partnerWorkshopLinks.partnerOrgId, partnerOrgId), isNull(partnerWorkshopLinks.deletedAt)))
      .orderBy(desc(partnerWorkshopLinks.createdAt))
    return rows
  }

  app.get('/partner/links', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerlinks', 'v')
      const rows = await listLinks(tx, ctx.partnerOrgId)
      return {
        links: rows.map(({ link, workshopName, workshopSlug }) => ({
          id: link.id,
          partnerOrgId: link.partnerOrgId,
          partnerName: ctx.partnerName,
          partnerKind: ctx.partnerKind,
          workshopOrgId: link.orgId,
          workshopName: workshopName ?? '',
          workshopSlug: workshopSlug ?? '',
          status: link.status as PartnerLinkStatus,
          initiatedBy: link.initiatedBy as 'partner' | 'workshop',
          invitedByName: link.invitedByName,
          respondedAt: link.respondedAt ? link.respondedAt.toISOString() : null,
          createdAt: link.createdAt.toISOString(),
        })),
      }
    })
  })

  app.get('/partner/workshops', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'v')
    const q = parse(z.object({ q: z.string().trim().max(80).optional() }), request.query).q
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerlinks', 'v')
      const rows = await tx
        .select({ id: organizations.id, name: organizations.name, nameAr: organizations.nameAr, slug: organizations.slug })
        .from(organizations)
        .where(
          and(
            eq(organizations.kind, 'garage'),
            eq(organizations.status, 'active'),
            isNull(organizations.deletedAt),
            q ? or(ilike(organizations.name, `%${q.replace(/[%_\\]/g, '\\$&')}%`), ilike(organizations.slug, `%${q.replace(/[%_\\]/g, '\\$&')}%`)) : undefined,
          ),
        )
        .orderBy(asc(organizations.name))
        .limit(25)
      return { workshops: rows }
    })
  })

  app.post('/partner/links', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'c')
    const input = parse(partnerLinkInviteByPartner, request.body)
    const result = await withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerlinks', 'c')
      const [workshop] = await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(and(eq(organizations.slug, input.workshopSlug.toLowerCase()), eq(organizations.kind, 'garage'), eq(organizations.status, 'active'), isNull(organizations.deletedAt)))
        .limit(1)
      if (!workshop) throw notFound('Workshop')
      const [self] = await tx.select({ name: users.name }).from(users).where(eq(users.id, ctx.userId)).limit(1)

      const [existing] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.orgId, workshop.id), eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId)))
        .limit(1)
      let linkId: string
      if (existing) {
        if (existing.status === 'active') throw conflict('This workshop is already linked.')
        if (existing.status === 'pending_workshop') throw conflict('An invitation to this workshop is already waiting for its reply.')
        if (existing.status === 'pending_partner') {
          throw conflict('This workshop has already invited you. Accept its invitation instead.')
        }
        // declined or revoked: invite again, as the partner.
        await tx
          .update(partnerWorkshopLinks)
          .set({ status: 'pending_workshop', initiatedBy: 'partner', invitedByName: self?.name ?? null, respondedAt: null, respondedBy: null, deletedAt: null, updatedBy: principal.userId })
          .where(eq(partnerWorkshopLinks.id, existing.id))
        linkId = existing.id
      } else {
        linkId = ulid()
        await tx.insert(partnerWorkshopLinks).values({
          id: linkId,
          orgId: workshop.id,
          partnerOrgId: ctx.partnerOrgId,
          status: 'pending_workshop',
          initiatedBy: 'partner',
          invitedByName: self?.name ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'partner_workshop_link',
        entityId: linkId,
        after: { event: 'invited_workshop', workshopOrgId: workshop.id },
        ...metaOf(request),
      })
      return { id: linkId, status: 'pending_workshop' as const }
    })
    return reply.code(201).send(result)
  })

  app.post('/partner/links/:id/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'e')
    const id = idOf(request.params, 'Link')
    const { decision } = parse(partnerLinkRespond, request.body)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerlinks', 'e')
      const [found] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.id, id), eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId), isNull(partnerWorkshopLinks.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Link')
      if (found.status !== 'pending_partner') throw ruleViolated('Only an invitation from a workshop can be answered here.', 'status')
      const status: PartnerLinkStatus = decision === 'accept' ? 'active' : 'declined'
      await tx
        .update(partnerWorkshopLinks)
        .set({ status, respondedAt: new Date(), respondedBy: principal.userId, updatedBy: principal.userId })
        .where(eq(partnerWorkshopLinks.id, id))
      await writeAudit(tx, { actor: principal, action: decision === 'accept' ? 'approve' : 'decline', entity: 'partner_workshop_link', entityId: id, after: { status }, ...metaOf(request) })
      return { id, status }
    })
  })

  app.post('/partner/links/:id/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerlinks', 'd')
    const id = idOf(request.params, 'Link')
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerGrant(ctx, 'partnerlinks', 'd')
      const [found] = await tx
        .select()
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.id, id), eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId), isNull(partnerWorkshopLinks.deletedAt)))
        .limit(1)
      if (!found) throw notFound('Link')
      if (!['active', 'pending_partner', 'pending_workshop'].includes(found.status)) {
        throw ruleViolated('This link is already closed.', 'status')
      }
      await tx.update(partnerWorkshopLinks).set({ status: 'revoked', updatedBy: principal.userId }).where(eq(partnerWorkshopLinks.id, id))
      await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'partner_workshop_link', entityId: id, before: { status: found.status }, after: { status: 'revoked' }, ...metaOf(request) })
      return { id, status: 'revoked' as const }
    })
  })
}
