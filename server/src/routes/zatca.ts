/** ZATCA Phase 2 administration: EGS-unit onboarding, the submission queue,
 *  the chain verifier, and the signed document itself.
 *
 *  ONBOARDING is admin-only (`admin:e` — owner, superadmin, the QA role) and
 *  every step is audited without its secrets:
 *
 *    POST /zatca/onboarding/csr                a secp256k1 key (sealed at rest)
 *                                              and a CSR with ZATCA's subject
 *    POST /zatca/onboarding/compliance-csid    CSR + portal OTP → compliance CSID
 *    POST /zatca/onboarding/compliance-checks  signed samples → Fatoora checks
 *    POST /zatca/onboarding/production-csid    → production CSID; unit active
 *    POST /zatca/onboarding/revoke             retire the unit (reason required)
 *
 *  Each step refuses unless the previous one has completed, so the unit's
 *  `status` is the onboarding's progress and cannot skip a step. The OTP is
 *  used once and stored nowhere (the request logger already redacts
 *  `body.otp`, and the audit scrubber redacts `otp`, `token` and `secret`).
 *
 *  Every route answers 503 `external_dependency_unavailable` when this
 *  deployment has no ZATCA configuration, naming the missing keys.
 *
 *  The rules live in `modules/zatca/zatca.service.ts` and the queries in
 *  `zatca.repository.ts`; this file is the HTTP layer. It still opens every
 *  transaction itself, so a call to Fatoora never runs inside one. */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { withTenant, type Principal } from '../db/tenant'
import { ApiError, badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { FatooraError } from '../zatca/fatoora'
import { ZatcaUnavailable, type ZatcaService } from '../zatca/service'
import * as service from '../modules/zatca/zatca.service'
import type { RouteDeps } from './collections'

export interface ZatcaRouteDeps extends RouteDeps {
  zatca: ZatcaService
}

const address = z.object({
  street: z.string().trim().min(1).max(200),
  buildingNumber: z.string().regex(/^\d{4}$/, 'a building number is four digits'),
  district: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
  postalCode: z.string().regex(/^\d{5}$/, 'a postal code is five digits'),
  additionalNumber: z.string().regex(/^\d{4}$/).nullable().optional(),
})

const csrBody = z.object({
  commonName: z.string().trim().min(1).max(200),
  organizationalUnit: z.string().trim().min(1).max(200),
  egsSerialNumber: z.string().regex(/^1-[^|]+\|2-[^|]+\|3-[^|]+$/, 'expected "1-<solution>|2-<model>|3-<serial>"').max(200),
  location: z.string().trim().min(1).max(200),
  industry: z.string().trim().min(1).max(200).default('Automotive'),
  invoiceType: z.string().regex(/^[01]{4}$/).default('1100'),
  seller: z.object({
    name: z.string().trim().min(1).max(200),
    vatNumber: z.string().regex(/^3\d{13}3$/, 'a VAT number is 15 digits beginning and ending with 3'),
    crNumber: z.string().trim().min(1).max(20),
    address,
  }),
})

const otpBody = z.object({ otp: z.string().regex(/^\d{6}$/, 'the Fatoora OTP is six digits') })
const reasonBody = z.object({ reason: z.string().trim().min(1).max(1000) })

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function unavailable(error: ZatcaUnavailable | FatooraError): ApiError {
  if (error instanceof ZatcaUnavailable) {
    return new ApiError('external_dependency_unavailable', error.message, { detail: { requires: error.requires } })
  }
  const detail = error.errors.length > 0 ? ` ${error.errors.join('; ')}` : ''
  return new ApiError('external_dependency_unavailable', `${error.message}.${detail}`, {
    detail: { httpStatus: error.httpStatus },
  })
}

/** Runs `fn`, turning a missing configuration or a Fatoora refusal into 503. */
async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof ZatcaUnavailable || err instanceof FatooraError) throw unavailable(err)
    throw err
  }
}

function requireOrgWide(
  principal: Principal,
  message = 'The chain is the organization’s; verifying it needs an organization-wide role.',
): void {
  if (principal.scope !== 'all' && principal.scope !== 'org' && principal.scope !== 'platform') {
    throw forbidden(message)
  }
}

export function registerZatcaRoutes(app: FastifyInstance, deps: ZatcaRouteDeps): void {
  const { zatca } = deps

  /* ------------------------------------------------------------- status */
  app.get('/zatca/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    return withTenant(deps.db, principal, (tx) => service.status(tx, zatca))
  })

  /* ---------------------------------------------------- 1. key and CSR */
  app.post('/zatca/onboarding/csr', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const input = parse(csrBody, request.body)
    const created = await guarded(async () => {
      const { kek } = zatca.require()
      const environment = zatca.environment
      return withTenant(deps.db, principal, (tx) =>
        service.generateKeyAndCsr(tx, principal, input, kek, environment, metaOf(request)),
      )
    })
    reply.code(201)
    return created
  })

  /* ----------------------------------------------- 2. compliance CSID */
  app.post('/zatca/onboarding/compliance-csid', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const { otp } = parse(otpBody, request.body)
    return guarded(async () => {
      const { kek, client } = zatca.require()
      const unit = await withTenant(deps.db, principal, (tx) => service.unitForComplianceCsid(tx))
      /* Outside a transaction: nothing is held across the network call, and
       * the result is written only if the unit has not moved meanwhile. */
      const csid = await service.requestComplianceCsid(client, unit, otp)
      return withTenant(deps.db, principal, (tx) =>
        service.recordComplianceCsid(tx, principal, unit, csid, kek, metaOf(request)),
      )
    })
  })

  /* --------------------------------------------- 3. compliance checks */
  app.post('/zatca/onboarding/compliance-checks', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    return guarded(async () => {
      const { client } = zatca.require()
      const unit = await withTenant(deps.db, principal, (tx) => service.unitForComplianceChecks(tx))
      const { passed, results } = await service.runComplianceChecks(zatca, client, unit)
      return withTenant(deps.db, principal, (tx) =>
        service.recordComplianceChecks(tx, principal, unit, passed, results, metaOf(request)),
      )
    })
  })

  /* ----------------------------------------------- 4. production CSID */
  app.post('/zatca/onboarding/production-csid', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    return guarded(async () => {
      const { kek, client } = zatca.require()
      const unit = await withTenant(deps.db, principal, (tx) => service.unitForProductionCsid(tx))
      const { csid, facts } = await service.requestProductionCsid(zatca, client, unit)
      return withTenant(deps.db, principal, (tx) =>
        service.recordProductionCsid(tx, principal, unit, csid, facts, kek, metaOf(request)),
      )
    })
  })

  /* ----------------------------------------------------------- revoke */
  app.post('/zatca/onboarding/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const { reason } = parse(reasonBody, request.body)
    return withTenant(deps.db, principal, (tx) => service.revokeUnit(tx, principal, reason, metaOf(request)))
  })

  /* ------------------------------------------------------------ chain */
  app.get('/zatca/chain/verify', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'audit', 'v')
    requireOrgWide(principal)
    return withTenant(deps.db, principal, (tx) => service.verifyOrgChain(tx, principal))
  })

  /* ------------------------------------------------------------ queue */
  app.get('/zatca/submissions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    /* The queue is org-level (like the chain): its rows name documents of
     * every branch, so a branch-scoped role does not read it. */
    requireOrgWide(principal, 'The submission queue is the organization’s; reading it needs an organization-wide role.')
    const status = (request.query as { status?: string }).status
    return withTenant(deps.db, principal, (tx) => service.submissions(tx, status))
  })

  /** Submits the org's due documents now, instead of at the next timer or
   *  cron run. */
  app.post('/zatca/submissions/drain', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    requireOrgWide(principal, 'Draining submits documents of every branch; it needs an organization-wide role.')
    return guarded(async () => {
      zatca.require()
      return { results: await zatca.drain(principal.orgId) }
    })
  })

  /* --------------------------------------------------- the document */
  app.get('/zatca/documents/:type/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const params = request.params as { type: string; id: string }
    const type = service.signedDocumentType(params.type)
    const doc = await withTenant(deps.db, principal, (tx) => service.findSignedDocument(tx, type, params.id))
    const { code, xml } = service.shareableXml(doc)
    reply.header('content-type', 'application/xml; charset=utf-8')
    reply.header('content-disposition', `attachment; filename="${code}.xml"`)
    return xml
  })

  /** A rejected invoice is voided, never edited; see
   *  `zatca.service.cancelRejectedInvoice`. */
  app.post('/zatca/invoices/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { reason } = parse(reasonBody, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => service.cancelRejectedInvoice(tx, principal, id, reason, metaOf(request)))
  })
}
