/** The insurer's network of workshops, its settings and what it cannot reach yet.
 *
 *    GET   /partner/insurer/network                       linked workshops with what the insurer has seen of them
 *    POST  /partner/insurer/network/:workshopOrgId/watch  put a workshop under observation, or release it
 *    GET   /partner/insurer/settings                      the decision windows
 *    PATCH /partner/insurer/settings                      change them (manager or owner)
 *    GET   /partner/insurer/integrations                  Najm, the licence authority, the payout rail
 *    POST  /partner/insurer/licence-check                 check a licence number - port, 503 today
 *
 *  Linking itself is the foundation's (`/partner/links…`), unchanged. The team
 *  and approval limits are the foundation's too (`/partner/team…`).
 *
 *  The network figures are counted from this insurer's own reviews and the
 *  workshop's repair dates. There is no rating: nothing in the system records
 *  one, and a number that is not measured is not shown. */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ulid } from 'ulid'
import {
  insurerSettingsUpdate,
  insurerWatchBody,
  ulid as ulidSchema,
  type InsurerIntegration,
  type InsurerNetwork,
  type InsurerNetworkWorkshop,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  insurerClaimReviews,
  insurerSettings,
  insurerWorkshopWatch,
  organizations,
  partnerWorkshopLinks,
  repairCases,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { accidentReportAvailability } from '../../gov/ports/accident-reports'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { insurerLicenceAvailability, insurerLicenceVerifierFor } from '../../gov/ports/insurer-licence'
import { payoutRailAvailability } from '../../gov/ports/payout-rail'
import { externalDependencyUnavailable, notFound } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '../context'
import { DAY_MS, MODULE, parse, settingsOf } from './shared'

export interface InsurerNetworkDeps {
  db: Database
}

export function registerInsurerNetworkRoutes(app: FastifyInstance, deps: InsurerNetworkDeps): void {
  const { db } = deps

  async function inPartner<T>(
    request: Parameters<typeof principalOf>[0],
    action: 'v' | 'e' | 'd',
    run: (tx: Tx, ctx: PartnerContext, principal: ReturnType<typeof principalOf>) => Promise<T>,
  ): Promise<T> {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, action)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'insurer')
      requirePartnerGrant(ctx, MODULE, action)
      return run(tx, ctx, principal)
    })
  }

  app.get('/partner/insurer/network', async (request): Promise<InsurerNetwork> => {
    return inPartner(request, 'v', async (tx, ctx) => {
      const links = await tx
        .select({ link: partnerWorkshopLinks, name: organizations.name })
        .from(partnerWorkshopLinks)
        .leftJoin(organizations, eq(organizations.id, partnerWorkshopLinks.orgId))
        .where(
          and(
            eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
            inArray(partnerWorkshopLinks.status, ['active', 'pending_partner', 'pending_workshop']),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
      const reviews = await tx
        .select({
          orgId: insurerClaimReviews.orgId,
          estimate: insurerClaimReviews.estimateHalalas,
          startedAt: repairCases.repairStartedAt,
          signoffAt: repairCases.signoffAt,
        })
        .from(insurerClaimReviews)
        .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
        .where(and(eq(insurerClaimReviews.insurerPartnerId, ctx.partnerOrgId), isNull(insurerClaimReviews.deletedAt)))
      const watch = await tx
        .select()
        .from(insurerWorkshopWatch)
        .where(and(eq(insurerWorkshopWatch.partnerOrgId, ctx.partnerOrgId), isNull(insurerWorkshopWatch.deletedAt)))

      const workshops = links.map(({ link, name }): InsurerNetworkWorkshop => {
        const mine = reviews.filter((r) => r.orgId === link.orgId)
        const days = mine
          .filter((r) => r.startedAt && r.signoffAt && r.signoffAt >= r.startedAt)
          .map((r) => (r.signoffAt!.getTime() - r.startedAt!.getTime()) / DAY_MS)
        const w = watch.find((x) => x.workshopOrgId === link.orgId)
        return {
          linkId: link.id,
          workshopOrgId: link.orgId,
          workshopName: name ?? '',
          linkStatus: link.status as InsurerNetworkWorkshop['linkStatus'],
          claimCount: mine.length,
          averageEstimateHalalas: mine.length ? Math.round(mine.reduce((a, r) => a + r.estimate, 0) / mine.length) : null,
          averageRepairDays: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
          watched: Boolean(w),
          watchNote: w?.note ?? null,
          reviewScheduledFor: w?.reviewScheduledFor ? w.reviewScheduledFor.toISOString() : null,
          since: link.createdAt.toISOString(),
        }
      })
      return {
        workshops,
        counts: {
          active: workshops.filter((w) => w.linkStatus === 'active').length,
          invited: workshops.filter((w) => w.linkStatus !== 'active').length,
          watched: workshops.filter((w) => w.watched && w.linkStatus === 'active').length,
        },
      }
    })
  })

  app.post('/partner/insurer/network/:workshopOrgId/watch', async (request) => {
    const workshopOrgId = ulidSchema.safeParse((request.params as { workshopOrgId?: unknown }).workshopOrgId)
    if (!workshopOrgId.success) throw notFound('Workshop')
    const body = parse(insurerWatchBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const [link] = await tx
        .select({ id: partnerWorkshopLinks.id })
        .from(partnerWorkshopLinks)
        .where(
          and(
            eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId),
            eq(partnerWorkshopLinks.orgId, workshopOrgId.data),
            eq(partnerWorkshopLinks.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
        .limit(1)
      if (!link) throw notFound('Workshop')
      const [existing] = await tx
        .select()
        .from(insurerWorkshopWatch)
        .where(
          and(
            eq(insurerWorkshopWatch.partnerOrgId, ctx.partnerOrgId),
            eq(insurerWorkshopWatch.workshopOrgId, workshopOrgId.data),
            isNull(insurerWorkshopWatch.deletedAt),
          ),
        )
        .limit(1)
      if (!body.watched) {
        if (existing) {
          await tx.update(insurerWorkshopWatch).set({ deletedAt: new Date(), updatedBy: ctx.userId }).where(eq(insurerWorkshopWatch.id, existing.id))
        }
      } else if (existing) {
        await tx
          .update(insurerWorkshopWatch)
          .set({
            note: body.note ?? existing.note,
            reviewScheduledFor: body.reviewScheduledFor ? new Date(body.reviewScheduledFor) : existing.reviewScheduledFor,
            updatedBy: ctx.userId,
          })
          .where(eq(insurerWorkshopWatch.id, existing.id))
      } else {
        await tx.insert(insurerWorkshopWatch).values({
          id: ulid(),
          orgId: principal.orgId,
          partnerOrgId: ctx.partnerOrgId,
          workshopOrgId: workshopOrgId.data,
          note: body.note ?? null,
          reviewScheduledFor: body.reviewScheduledFor ? new Date(body.reviewScheduledFor) : null,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })
      }
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_workshop_watch', entityId: workshopOrgId.data, after: { command: body.watched ? 'watch' : 'unwatch' }, ...metaOf(request) })
      return { workshopOrgId: workshopOrgId.data, watched: body.watched }
    })
  })

  app.get('/partner/insurer/settings', async (request) => {
    return inPartner(request, 'v', async (tx, ctx) => settingsOf(tx, ctx))
  })

  app.patch('/partner/insurer/settings', async (request) => {
    const body = parse(insurerSettingsUpdate, request.body)
    return inPartner(request, 'd', async (tx, ctx, principal) => {
      const current = await settingsOf(tx, ctx)
      const next = { ...current, ...body }
      const [row] = await tx
        .select({ id: insurerSettings.id })
        .from(insurerSettings)
        .where(and(eq(insurerSettings.partnerOrgId, ctx.partnerOrgId), isNull(insurerSettings.deletedAt)))
        .limit(1)
      if (row) {
        await tx
          .update(insurerSettings)
          .set({
            estimateDecisionHours: next.estimateDecisionHours,
            surveyHours: next.surveyHours,
            paymentTermsDays: next.paymentTermsDays,
            updatedBy: ctx.userId,
          })
          .where(eq(insurerSettings.id, row.id))
      } else {
        await tx.insert(insurerSettings).values({
          id: ulid(),
          orgId: principal.orgId,
          partnerOrgId: ctx.partnerOrgId,
          estimateDecisionHours: next.estimateDecisionHours,
          surveyHours: next.surveyHours,
          paymentTermsDays: next.paymentTermsDays,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })
      }
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'insurer_settings', entityId: ctx.partnerOrgId, before: current, after: next, ...metaOf(request) })
      return next
    })
  })

  app.get('/partner/insurer/integrations', async (request): Promise<{ integrations: InsurerIntegration[] }> => {
    return inPartner(request, 'v', async () => {
      const najm = accidentReportAvailability()
      const licence = insurerLicenceAvailability()
      const rail = payoutRailAvailability()
      return {
        integrations: [
          { key: 'najm', ...najm },
          { key: 'insurer_licence', ...licence },
          { key: 'payout_rail', ...rail },
        ],
      }
    })
  })

  app.post('/partner/insurer/licence-check', async (request) => {
    const body = parse(z.object({ licenceNumber: z.string().trim().min(3).max(60) }).strict(), request.body)
    return inPartner(request, 'd', async (_tx, ctx, principal) => {
      try {
        return await insurerLicenceVerifierFor('regulator_api').check({
          licenceNumber: body.licenceNumber,
          legalName: ctx.partnerName,
          orgId: principal.orgId,
        })
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })
}
