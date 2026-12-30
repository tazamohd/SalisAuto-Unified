/** The insurance payer flow (C6, HANDOFF §6). Route list: the frozen
 *  INSURANCE contract, plus the desk's deductible payment (repair cannot
 *  start until the deductible is paid, and no online rail is contracted).
 *
 *  The insurer portal (`portalinsurer`) is bound by `app_payer_partner()`
 *  under the assessor's own context; the work after it runs under the
 *  system's, filtered to that insurer, so another insurer's claim is 404. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { ZodType } from 'zod'
import {
  billingPaymentCreate,
  deductiblePayBody,
  INSURANCE_FLOW_MESSAGES,
  insuranceClaimSubmit,
  insuranceJobClaimUpsert,
  insurerDecision,
  insurerQueueFilter,
  remittanceCreate,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireInsuranceFile } from '../security/insurance-file'
import { requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import { asSystem } from '../services/fleet/common'
import * as claims from '../services/insurance/claims'
import type { RouteDeps } from './collections'
import type { MediaStore } from '../storage/media'
import { govRefusal } from './fleet-flow'
import { CUSTOMER, requirePersona } from './portal'

const REFINEMENTS: Array<{ match: RegExp; key: keyof typeof INSURANCE_FLOW_MESSAGES }> = [
  { match: /^Decide every line/, key: 'decideEveryLine' },
  { match: /^Say why/, key: 'reasonRequired' },
]

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (parsed.success) return parsed.data
  const issue = parsed.error.issues[0]
  const field = issue?.path.join('.')
  const known = issue ? REFINEMENTS.find((r) => r.match.test(issue.message)) : undefined
  if (known) throw claims.insuranceError('rule_violated', known.key, field)
  throw badRequest(issue?.message ?? 'Invalid request.', field)
}

const idOf = (request: FastifyRequest) => (request.params as { id: string }).id

/** The desk's deductible payment: billing's payment body without the payer
 *  and the amount, which are the claim's. */
const deductiblePaymentBody = billingPaymentCreate.omit({ partnerId: true, amountHalalas: true }).strict()

export function registerInsuranceFlowRoutes(app: FastifyInstance, deps: RouteDeps & { mediaStore?: MediaStore }): void {
  /* ── I1: the garage ── */

  app.get('/jobs/:id/insurance-claim', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'insurance', 'v')
    return withTenant(deps.db, principal, (tx) => claims.jobClaimView(tx, idOf(request)))
  })

  app.put('/jobs/:id/insurance-claim', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'insurance', 'e')
    const body = parse(insuranceJobClaimUpsert, request.body)
    return withTenant(deps.db, principal, (tx) => claims.upsertClaim(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/jobs/:id/insurance-claim/submit', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'insurance', 'c')
    const body = parse(insuranceClaimSubmit, request.body)
    return withTenant(deps.db, principal, (tx) => claims.submitClaim(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/jobs/:id/insurance-claim/deductible-payment', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'payments', 'c')
    const body = parse(deductiblePaymentBody, request.body)
    return withTenant(deps.db, principal, (tx) => claims.recordDeductiblePayment(tx, principal, idOf(request), body, metaOf(request)))
  })

  /* ── I2: the insurer assessor ── */

  const asInsurer = <T>(request: FastifyRequest, action: 'v' | 'a', fn: (tx: Parameters<Parameters<typeof withTenant>[2]>[0], insurerPartnerId: string) => Promise<T>) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalinsurer', action)
    return withTenant(deps.db, principal, async (tx) => {
      const insurer = await claims.callerInsurer(tx, principal)
      return asSystem(tx, principal, () => fn(tx, insurer))
    })
  }

  app.get('/portal/insurer/claims', (request) => {
    const raw = (request.query as { filter?: string }).filter ?? 'all'
    const filter = insurerQueueFilter.safeParse(raw)
    if (!filter.success) throw badRequest('Unknown filter.', 'filter')
    return asInsurer(request, 'v', (tx, insurer) => claims.insurerQueue(tx, insurer, filter.data))
  })

  app.get('/portal/insurer/claims/:id', (request) => asInsurer(request, 'v', (tx, insurer) => claims.insurerReview(tx, insurer, idOf(request))))

  /* The claim's damage photos for its own insurer (Gap C): the inspection
   *  bytes route needs `jobcards:v`, which an assessor never holds. */
  app.get('/portal/insurer/claims/:id/photos/:mediaId', async (request, reply) => {
    const { mediaId } = request.params as { mediaId: string }
    const photo = await asInsurer(request, 'v', (tx, insurer) => claims.insurerClaimPhoto(tx, insurer, idOf(request), mediaId))
    if (!deps.mediaStore) throw claims.insuranceError('not_found', 'claimPhotoNotFound', 'mediaId')
    const stream = await deps.mediaStore.read(photo.storageKey, photo.orgId)
    reply.header('content-type', photo.mimeType)
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  app.post('/portal/insurer/claims/:id/decision', (request) => {
    const body = parse(insurerDecision, request.body)
    const principal = principalOf(request)
    return asInsurer(request, 'a', (tx, insurer) => claims.insurerDecide(tx, principal, insurer, idOf(request), body, metaOf(request)))
  })

  /* ── I3: settlement, the garage's finance only (`requireInsuranceFile`) ── */

  app.get('/insurance/settlement', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'invoices', 'v')
    requireInsuranceFile(principal, 'v')
    const raw = (request.query as { insurerPartnerId?: string }).insurerPartnerId
    return withTenant(deps.db, principal, (tx) => claims.settlementView(tx, raw && raw.length > 0 ? raw : null))
  })

  app.post('/insurance/remittances', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'payments', 'c')
    requireInsuranceFile(principal, 'v') // recording still needs payments:c above; owner and manager keep it
    const body = parse(remittanceCreate, request.body)
    const view = await withTenant(deps.db, principal, (tx) => claims.recordRemittance(tx, principal, body, metaOf(request)))
    reply.code(201)
    return view
  })

  /* ── I4: the policyholder ── */

  app.get('/portal/customer/claims/:id', (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => asSystem(tx, principal, () => claims.customerTracker(tx, principal.customerId, idOf(request))))
  })

  app.post('/portal/customer/claims/:id/pay-deductible', (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'x')
    const body = parse(deductiblePayBody, request.body)
    return withTenant(deps.db, principal, (tx) =>
      asSystem(tx, principal, () => claims.payDeductible(tx, principal.customerId, idOf(request), body.rail)),
    ).catch(govRefusal)
  })
}
