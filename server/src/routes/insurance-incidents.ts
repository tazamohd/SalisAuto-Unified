/** NS7 insurance cases — the connected layer over policies, claims, repairs
 *  and the provider register.
 *
 *  A claim already had a lifecycle (submit → approve → reject → pay) in
 *  `routes/insurance-claims.ts`. What it lacked was the case: the incident that
 *  started it, the people and vehicles involved, the timeline an insurer and a
 *  garage both argue from, the repair permit that lets work start, and the
 *  supplements that follow a first estimate. None of that forks a parallel
 *  insurance application — it hangs off the same claim rows, the same
 *  `insurance` RBAC module (F-034), and the same integer-halalas money.
 *
 *  Named actions only; the new tables are read-only through the generic router:
 *
 *   - POST /insurance-incidents                         record what happened
 *   - POST /insurance-incidents/:id/parties             add a vehicle/person
 *   - POST /insurance-incidents/:id/claims              raise a claim on it
 *   - POST /insurance-incidents/:id/events              timeline entry
 *   - GET  /insurance-claims/:id/case                   the seven case answers
 *   - POST /insurance-claims/:id/events                 claim-side timeline
 *   - POST /insurance-claims/:id/authorize              repair permit (ceiling)
 *   - POST /insurance-claims/:id/supplements            request more cover
 *   - POST /insurance-supplements/:id/respond           insurer decision
 *
 *  `delivery_mode` and `readiness` on the provider register stay separate:
 *  MANUAL/HANDOFF/API is how the org meets the provider today; UNVERIFIED/
 *  BLOCKED/SANDBOX/LIVE is what has actually been proven. No route here claims
 *  a live external integration the org does not hold — LIVE is set only after
 *  authorised evidence is recorded (see `writers.ts`).
 *
 *  Money is never client-summed: an authorization carries its own
 *  `authorizedHalalas`, a supplement its own `amountHalalas`, and the ceiling
 *  check on authorize uses the authorization figure alone.
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  insuranceCaseEventCreate,
  insuranceClaimCreate,
  insuranceIncidentCreate,
  insuranceIncidentPartyCreate,
  insuranceRepairAuthorizationCreate,
  insuranceSupplementCreate,
  insuranceSupplementRespondBody,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import {
  insuranceCaseEvents,
  insuranceClaimSupplements,
  insuranceClaims,
  insuranceIncidentParties,
  insuranceIncidents,
  insurancePolicies,
  insuranceRepairAuthorizations,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requireApproval, requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'

const CLAIM_MODULE = 'insurance'

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

export function registerInsuranceCaseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------------- create an incident */
  app.post('/insurance-incidents', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceIncidentCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid incident.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const [row] = await tx
        .insert(insuranceIncidents)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          incidentNumber: await nextDocumentCode(tx, 'INS-INC', { yearly: false }),
          occurredAt: new Date(input.occurredAt),
          location: input.location ?? null,
          city: input.city ?? null,
          description: input.description,
          incidentType: input.incidentType,
          faultStatus: input.faultStatus,
          reportSource: input.reportSource,
          reportReference: input.reportReference ?? null,
          reportDate: input.reportDate ?? null,
          customerId: input.customerId ?? null,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance incident')

      await appendEvent(tx, principal, {
        incidentId: id,
        eventType: 'incident_recorded',
        summary: `Incident ${row.incidentNumber} recorded (${row.incidentType}).`,
        source: 'staff',
        actorRole: principal.role,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_incident',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('insuranceIncidents'), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /* ------------------------------------------------ add a party to an incident */
  app.post('/insurance-incidents/:id/parties', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceIncidentPartyCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid party.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const incident = await loadIncident(tx, id)
      if (input.incidentId && input.incidentId !== incident.id) {
        throw badRequest('The party must name the incident being edited.', 'incidentId')
      }
      const rowId = ulid()
      const [row] = await tx
        .insert(insuranceIncidentParties)
        .values({
          id: rowId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          incidentId: incident.id,
          partyRole: input.partyRole,
          vehicleId: input.vehicleId ?? null,
          vehicleLabel: input.vehicleLabel ?? null,
          driverName: input.driverName ?? null,
          driverLicense: input.driverLicense ?? null,
          claimantName: input.claimantName ?? null,
          customerId: input.customerId ?? null,
          insurerName: input.insurerName ?? null,
          policyNumber: input.policyNumber ?? null,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance incident party')

      await appendEvent(tx, principal, {
        incidentId: incident.id,
        eventType: 'party_added',
        summary: `Party ${row.partyRole} added to ${incident.incidentNumber}.`,
        source: 'staff',
        actorRole: principal.role,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_incident_party',
        entityId: rowId,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('insuranceIncidentParties'), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /* -------------------------------------------- raise a claim on an incident */
  app.post('/insurance-incidents/:id/claims', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceClaimCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid claim.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data
    /* The path is the authority on which incident the claim joins; a body
     * that disagrees is a 400 rather than a silent fork. */
    if (input.incidentId && input.incidentId !== id) {
      throw badRequest('The claim must join the incident on the path.', 'incidentId')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const incident = await loadIncident(tx, id)
      const policy = await loadPolicy(tx, input.policyId)

      const claimId = ulid()
      const [row] = await tx
        .insert(insuranceClaims)
        .values({
          id: claimId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          claimNumber: await nextDocumentCode(tx, 'INS-CLM', { yearly: false }),
          policyId: policy.id,
          policyNumber: policy.policyNumber,
          vehicleId: input.vehicleId ?? policy.vehicleId ?? null,
          vehicleLabel: input.vehicleLabel ?? policy.vehicleLabel,
          jobCardId: input.jobCardId ?? null,
          amountClaimedHalalas: input.amountClaimedHalalas,
          amountApprovedHalalas: null,
          status: 'submitted',
          incidentDate: input.incidentDate,
          description: input.description,
          submittedBy: principal.userId,
          incidentId: incident.id,
          incidentType: input.incidentType ?? incident.incidentType,
          faultStatus: input.faultStatus ?? incident.faultStatus,
          claimantType: input.claimantType ?? 'policyholder',
          reportSource: input.reportSource ?? incident.reportSource,
          reportReference: input.reportReference ?? incident.reportReference,
          liabilityStatus: input.liabilityStatus ?? 'pending',
          coverageStatus: input.coverageStatus ?? 'pending',
          totalLossFlag: input.totalLossFlag ?? false,
          customerContributionHalalas: input.customerContributionHalalas ?? 0,
          nextAction: input.nextAction ?? 'Awaiting insurer coverage decision',
          closureNotes: input.closureNotes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance claim')

      await appendEvent(tx, principal, {
        claimId,
        incidentId: incident.id,
        eventType: 'claim_submitted',
        summary: `Claim ${row.claimNumber} submitted against ${policy.policyNumber}.`,
        source: 'staff',
        actorRole: principal.role,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_claim',
        entityId: claimId,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('insuranceClaims'), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /* -------------------------------------------------- incident timeline entry */
  app.post('/insurance-incidents/:id/events', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceCaseEventCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid event.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data
    if (input.claimId) {
      throw badRequest('Use the claim timeline for claim-linked events.', 'claimId')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const incident = await loadIncident(tx, id)
      const row = await appendEvent(tx, principal, {
        incidentId: incident.id,
        eventType: input.eventType,
        summary: input.summary,
        source: input.source,
        externalRef: input.externalRef ?? null,
        data: input.data ?? null,
        actorRole: principal.role,
      })
      return presentRow(def('insuranceCaseEvents'), principal, row)
    })

    reply.code(201)
    return created
  })

  /* ------------------------------------------------------ claim timeline entry */
  app.post('/insurance-claims/:id/events', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceCaseEventCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid event.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data
    if (input.incidentId) {
      throw badRequest('Use the incident timeline for incident-linked events.', 'incidentId')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const claim = await loadClaim(tx, id)
      const row = await appendEvent(tx, principal, {
        claimId: claim.id,
        incidentId: claim.incidentId,
        eventType: input.eventType,
        summary: input.summary,
        source: input.source,
        externalRef: input.externalRef ?? null,
        data: input.data ?? null,
        actorRole: principal.role,
      })
      return presentRow(def('insuranceCaseEvents'), principal, row)
    })

    reply.code(201)
    return created
  })

  /* ---------------------------------------------------------- case summary */
  app.get('/insurance-claims/:id/case', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const claim = await loadClaim(tx, id)
      const incident = claim.incidentId ? await tryIncident(tx, claim.incidentId) : null
      const parties = await tx
        .select()
        .from(insuranceIncidentParties)
        .where(
          incident
            ? and(
                isNull(insuranceIncidentParties.deletedAt),
                eq(insuranceIncidentParties.incidentId, incident.id),
              )
            : sql`false`,
        )
        .orderBy(insuranceIncidentParties.partyRole)
      const authorizations = await tx
        .select()
        .from(insuranceRepairAuthorizations)
        .where(
          and(
            isNull(insuranceRepairAuthorizations.deletedAt),
            eq(insuranceRepairAuthorizations.claimId, claim.id),
          ),
        )
        .orderBy(desc(insuranceRepairAuthorizations.authorizedAt))
      const supplements = await tx
        .select()
        .from(insuranceClaimSupplements)
        .where(
          and(
            isNull(insuranceClaimSupplements.deletedAt),
            eq(insuranceClaimSupplements.claimId, claim.id),
          ),
        )
        .orderBy(insuranceClaimSupplements.createdAt)
      const timeline = await tx
        .select()
        .from(insuranceCaseEvents)
        .where(
          and(
            isNull(insuranceCaseEvents.deletedAt),
            eq(insuranceCaseEvents.claimId, claim.id),
          ),
        )
        .orderBy(insuranceCaseEvents.createdAt)

      const pendingSupplements = supplements.filter((s) => s.status === 'submitted')
      const missing: string[] = []
      if (claim.liabilityStatus === 'pending' || claim.liabilityStatus === 'disputed') {
        missing.push('Liability determination from the insurer or Najm/Moroor report.')
      }
      if (claim.coverageStatus === 'pending' || claim.coverageStatus === 'review_required') {
        missing.push('Coverage decision on the claim.')
      }
      if (!incident && !claim.incidentDate) missing.push('Incident facts.')
      if (!incident?.reportReference && !claim.reportReference) {
        missing.push('Official report reference (Najm/Moroor/insurer).')
      }
      if (pendingSupplements.length > 0) {
        missing.push(`${pendingSupplements.length} supplement(s) awaiting an insurer response.`)
      }
      if (claim.status === 'approved' && authorizations.length === 0) {
        missing.push('Repair authorization before workshop work starts.')
      }

      const whoActsNext =
        claim.status === 'submitted'
          ? 'Insurer — coverage and liability review.'
          : claim.status === 'under_review'
            ? 'Insurer — finish the review and decide coverage.'
            : claim.status === 'approved'
              ? pendingSupplements.length > 0
                ? 'Insurer — respond to the pending supplement(s).'
                : 'Workshop — obtain the repair authorization and proceed.'
              : claim.status === 'rejected'
                ? 'Customer or broker — appeal or close the case.'
                : 'Closed — settlement recorded.'

      const coverageSummary = [
        `Claim status: ${claim.status}.`,
        `Coverage: ${claim.coverageStatus}.`,
        `Liability: ${claim.liabilityStatus}.`,
        `Fault: ${claim.faultStatus}.`,
        claim.totalLossFlag ? 'Flagged total loss.' : null,
        claim.amountApprovedHalalas != null
          ? `Approved ${(claim.amountApprovedHalalas / 100).toFixed(2)} SAR.`
          : 'No approved amount yet — estimate ≠ confirmed.',
      ]
        .filter(Boolean)
        .join(' ')

      const claimView = presentRow(
        def('insuranceClaims'),
        principal,
        claim as unknown as Record<string, unknown>,
      ) as Record<string, unknown>
      return {
        ...claimView,
        incident: incident
          ? (presentRow(
              def('insuranceIncidents'),
              principal,
              incident as unknown as Record<string, unknown>,
            ) as Record<string, unknown>)
          : null,
        parties: parties.map((p) =>
          presentRow(
            def('insuranceIncidentParties'),
            principal,
            p as unknown as Record<string, unknown>,
          ) as Record<string, unknown>,
        ),
        repairAuthorizations: authorizations.map((a) =>
          presentRow(
            def('insuranceRepairAuthorizations'),
            principal,
            a as unknown as Record<string, unknown>,
          ) as Record<string, unknown>,
        ),
        supplements: supplements.map((s) =>
          presentRow(
            def('insuranceClaimSupplements'),
            principal,
            s as unknown as Record<string, unknown>,
          ) as Record<string, unknown>,
        ),
        timeline: timeline.map((e) =>
          presentRow(
            def('insuranceCaseEvents'),
            principal,
            e as unknown as Record<string, unknown>,
          ) as Record<string, unknown>,
        ),
        whatHappened: incident
          ? `${incident.description} (${incident.incidentType}, ${incident.faultStatus} fault).`
          : claim.description,
        coverageSummary,
        whoActsNext,
        missingItems: missing,
        nextUpdateDue: claim.nextUpdateDue ? new Date(claim.nextUpdateDue).toISOString() : null,
        verifiedContributionHalalas: claim.customerContributionHalalas,
        closureRequirements:
          claim.status === 'paid'
            ? ['Settlement recorded.']
            : claim.status === 'rejected'
              ? ['Reason recorded.']
              : [
                  'Insurer coverage decision.',
                  'Repair authorization and workshop completion.',
                  'Settlement applied to the customer invoice.',
                ],
      }
    })
  })

  /* ------------------------------------------------ authorize a repair permit */
  app.post('/insurance-claims/:id/authorize', async (request, reply) => {
    const principal = principalOf(request)
    /* The permit commits the insurer's money up to the authorized figure — an
     * approval-class decision, same ceiling discipline as claim approve. */
    requirePermission(principal, CLAIM_MODULE, 'a')
    const parsed = insuranceRepairAuthorizationCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid authorization.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const claim = await loadClaim(tx, id, { forUpdate: true })
      if (input.claimId !== claim.id) {
        throw badRequest('The authorization must name the claim on the path.', 'claimId')
      }
      /* Only an approved claim can carry a permit: nothing has been decided
       * to spend against while the claim is still submitted or under review. */
      if (claim.status !== 'approved') {
        throw conflict('A repair authorization needs an approved claim first.')
      }
      if (input.jobCardId && claim.jobCardId && input.jobCardId !== claim.jobCardId) {
        throw badRequest(
          'This claim is already linked to a different job card.',
          'jobCardId',
        )
      }

      requireApproval(principal, input.authorizedHalalas, CLAIM_MODULE)

      /* A second authorization supersedes the live one rather than stacking
       * two open permits on the same claim. */
      await tx
        .update(insuranceRepairAuthorizations)
        .set({ status: 'superseded', updatedBy: principal.userId })
        .where(
          and(
            eq(insuranceRepairAuthorizations.claimId, claim.id),
            eq(insuranceRepairAuthorizations.status, 'authorized'),
          ),
        )

      const authId = ulid()
      const [row] = await tx
        .insert(insuranceRepairAuthorizations)
        .values({
          id: authId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          authorizationNumber: await nextDocumentCode(tx, 'INS-RAA', { yearly: false }),
          claimId: claim.id,
          jobCardId: input.jobCardId ?? claim.jobCardId,
          authorizedRepairer: input.authorizedRepairer ?? null,
          scopeSummary: input.scopeSummary,
          authorizedHalalas: input.authorizedHalalas,
          customerContributionHalalas: input.customerContributionHalalas,
          status: 'authorized',
          authorizedAt: sql`now()`,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          source: 'insurer',
          externalRef: input.externalRef ?? null,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance repair authorization')

      await tx
        .update(insuranceClaims)
        .set({
          nextAction: 'Workshop — proceed under the repair authorization.',
          updatedBy: principal.userId,
        })
        .where(eq(insuranceClaims.id, claim.id))

      await appendEvent(tx, principal, {
        claimId: claim.id,
        incidentId: claim.incidentId,
        eventType: 'repair_authorized',
        summary: `Repair authorized to ${(input.authorizedHalalas / 100).toFixed(2)} SAR.`,
        source: 'insurer',
        actorRole: principal.role,
        externalRef: input.externalRef ?? null,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_repair_authorization',
        entityId: authId,
        after: row,
        ...metaOf(request),
      })
      return presentRow(
        def('insuranceRepairAuthorizations'),
        principal,
        row as Record<string, unknown>,
      )
    })

    reply.code(201)
    return created
  })

  /* ------------------------------------------------------ submit a supplement */
  app.post('/insurance-claims/:id/supplements', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceSupplementCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid supplement.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const claim = await loadClaim(tx, id, { forUpdate: true })
      if (input.claimId !== claim.id) {
        throw badRequest('The supplement must name the claim on the path.', 'claimId')
      }
      if (claim.status === 'rejected' || claim.status === 'paid') {
        throw conflict(`A ${claim.status} claim cannot take supplements.`)
      }
      if (input.authorizationId) {
        const [auth] = await tx
          .select({ id: insuranceRepairAuthorizations.id })
          .from(insuranceRepairAuthorizations)
          .where(
            and(
              eq(insuranceRepairAuthorizations.id, input.authorizationId),
              eq(insuranceRepairAuthorizations.claimId, claim.id),
              isNull(insuranceRepairAuthorizations.deletedAt),
            ),
          )
          .limit(1)
        if (!auth) throw notFound('Insurance repair authorization')
      }

      const suppId = ulid()
      const [row] = await tx
        .insert(insuranceClaimSupplements)
        .values({
          id: suppId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          supplementNumber: await nextDocumentCode(tx, 'INS-SUP', { yearly: false }),
          claimId: claim.id,
          authorizationId: input.authorizationId ?? null,
          description: input.description,
          amountHalalas: input.amountHalalas,
          status: 'submitted',
          insurerResponse: null,
          respondedAt: null,
          respondedBy: null,
          responseNotes: null,
          evidenceRefs: input.evidenceRefs ? JSON.stringify(input.evidenceRefs) : null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Insurance claim supplement')

      await tx
        .update(insuranceClaims)
        .set({
          nextAction: 'Insurer — respond to the supplement.',
          updatedBy: principal.userId,
        })
        .where(eq(insuranceClaims.id, claim.id))

      await appendEvent(tx, principal, {
        claimId: claim.id,
        incidentId: claim.incidentId,
        eventType: 'supplement_submitted',
        summary: `Supplement ${row.supplementNumber} submitted for ${(input.amountHalalas / 100).toFixed(2)} SAR.`,
        source: 'staff',
        actorRole: principal.role,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'insurance_claim_supplement',
        entityId: suppId,
        after: row,
        ...metaOf(request),
      })
      return presentRow(
        def('insuranceClaimSupplements'),
        principal,
        row as Record<string, unknown>,
      )
    })

    reply.code(201)
    return created
  })

  /* --------------------------------------------------- insurer responds */
  app.post('/insurance-supplements/:id/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    const parsed = insuranceSupplementRespondBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid response.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const input = parsed.data
    if (input.insurerResponse === 'partial' && input.approvedAmountHalalas == null) {
      throw badRequest('A partial response needs an approved amount.', 'approvedAmountHalalas')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(insuranceClaimSupplements)
        .where(
          and(
            isNull(insuranceClaimSupplements.deletedAt),
            eq(insuranceClaimSupplements.id, id),
          ),
        )
        .limit(1)
      if (!before) throw notFound('Insurance claim supplement')
      if (before.status !== 'submitted') {
        throw conflict('This supplement has already been responded to.')
      }

      const claim = await loadClaim(tx, before.claimId, { forUpdate: true })
      if (
        input.insurerResponse === 'partial' &&
        input.approvedAmountHalalas! > before.amountHalalas
      ) {
        throw badRequest(
          'The approved amount cannot exceed the supplement amount.',
          'approvedAmountHalalas',
        )
      }

      const status =
        input.insurerResponse === 'approved'
          ? 'approved'
          : input.insurerResponse === 'rejected'
            ? 'rejected'
            : 'approved' /* partial approves a reduced figure — still approved */
      assertTransition('insuranceSupplement', before.status, status)

      const [after] = await tx
        .update(insuranceClaimSupplements)
        .set({
          status,
          insurerResponse: input.insurerResponse,
          respondedAt: sql`now()`,
          respondedBy: principal.userId,
          responseNotes: input.responseNotes ?? null,
          amountHalalas:
            input.insurerResponse === 'partial'
              ? (input.approvedAmountHalalas ?? before.amountHalalas)
              : before.amountHalalas,
          updatedBy: principal.userId,
        })
        .where(
          and(
            eq(insuranceClaimSupplements.id, before.id),
            eq(insuranceClaimSupplements.version, before.version),
          ),
        )
        .returning()
      if (!after) throw conflict('This supplement changed since you loaded it.')

      /* An approved supplement is not a new ledger posting by itself — the
       * settlement path already owns money movement. It does clear the
       * "next action" the case summary reads. */
      const stillPending =
        (await tx
          .select({ id: insuranceClaimSupplements.id })
          .from(insuranceClaimSupplements)
          .where(
            and(
              eq(insuranceClaimSupplements.claimId, claim.id),
              eq(insuranceClaimSupplements.status, 'submitted'),
              isNull(insuranceClaimSupplements.deletedAt),
            ),
          )
          .limit(1)).length > 0
      await tx
        .update(insuranceClaims)
        .set({
          nextAction: stillPending
            ? 'Insurer — respond to the remaining supplement(s).'
            : status === 'approved'
              ? 'Workshop — proceed; supplement approved.'
              : 'Workshop or customer — review the rejected supplement.',
          updatedBy: principal.userId,
        })
        .where(eq(insuranceClaims.id, claim.id))

      await appendEvent(tx, principal, {
        claimId: claim.id,
        incidentId: claim.incidentId,
        eventType: 'supplement_responded',
        summary: `Supplement ${after.supplementNumber} ${status} (${input.insurerResponse}).`,
        source: 'insurer',
        actorRole: principal.role,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'insurance_claim_supplement',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, insurerResponse: after.insurerResponse },
        reason: input.responseNotes ?? null,
        ...metaOf(request),
      })
      return presentRow(
        def('insuranceClaimSupplements'),
        principal,
        after as Record<string, unknown>,
      )
    })
  })
}

/* ------------------------------------------------------------------ helpers */

async function appendEvent(
  tx: Tx,
  principal: Principal,
  fields: {
    claimId?: string | null
    incidentId?: string | null
    eventType: string
    summary: string
    source: string
    externalRef?: string | null
    data?: string | null
    actorRole?: string
  },
): Promise<Record<string, unknown>> {
  const id = ulid()
  const [row] = await tx
    .insert(insuranceCaseEvents)
    .values({
      id,
      orgId: principal.orgId,
      branchId: principal.branchId,
      claimId: fields.claimId ?? null,
      incidentId: fields.incidentId ?? null,
      eventType: fields.eventType,
      summary: fields.summary,
      actorRole: fields.actorRole ?? null,
      actorLabel: principal.userId,
      source: fields.source,
      externalRef: fields.externalRef ?? null,
      data: fields.data ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Insurance case event')
  return row as unknown as Record<string, unknown>
}

async function loadIncident(tx: Tx, ref: string): Promise<typeof insuranceIncidents.$inferSelect> {
  const [row] = await tx
    .select()
    .from(insuranceIncidents)
    .where(
      and(
        isNull(insuranceIncidents.deletedAt),
        sql`(${insuranceIncidents.id} = ${ref} or ${insuranceIncidents.incidentNumber} = ${ref})`,
      ),
    )
    .limit(1)
  if (!row) throw notFound('Insurance incident')
  return row
}

async function tryIncident(
  tx: Tx,
  id: string,
): Promise<typeof insuranceIncidents.$inferSelect | null> {
  const [row] = await tx
    .select()
    .from(insuranceIncidents)
    .where(and(isNull(insuranceIncidents.deletedAt), eq(insuranceIncidents.id, id)))
    .limit(1)
  return row ?? null
}

async function loadClaim(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<typeof insuranceClaims.$inferSelect> {
  const base = tx
    .select()
    .from(insuranceClaims)
    .where(
      and(
        isNull(insuranceClaims.deletedAt),
        sql`(${insuranceClaims.id} = ${ref} or ${insuranceClaims.claimNumber} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Insurance claim')
  return row
}

async function loadPolicy(
  tx: Tx,
  ref: string,
): Promise<typeof insurancePolicies.$inferSelect> {
  const [row] = await tx
    .select()
    .from(insurancePolicies)
    .where(
      and(
        isNull(insurancePolicies.deletedAt),
        sql`(${insurancePolicies.id} = ${ref} or ${insurancePolicies.policyNumber} = ${ref})`,
      ),
    )
    .limit(1)
  if (!row) throw notFound('Insurance policy')
  return row
}
