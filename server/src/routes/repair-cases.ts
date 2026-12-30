/** The repair-authorization workspace — an insurer-funded repair, stage by
 *  stage (contract: `entities/repair-case.ts`). This file is the HTTP layer:
 *  it parses, checks the permission, runs the OTP exchange with the auth
 *  plane, and presents rows. The stage rules live in
 *  `modules/repair-cases/repair-cases.service.ts`, the queries in
 *  `repair-cases.repository.ts`.
 *
 *  The four tables are read-only through the generic router; every write is a
 *  named action here, because every stage boundary carries a control a PATCH
 *  could not:
 *
 *   - POST /repair-cases                                open a file (intake)
 *   - POST /repair-cases/:id/confirm-references         intake → verify
 *   - POST /repair-cases/:id/verify-holder              ID last-4 against the policy
 *   - POST /repair-cases/:id/consent-otp/request        OTP to the policyholder
 *   - POST /repair-cases/:id/consent-otp/verify         …and its verification
 *   - POST /repair-cases/:id/consent                    record a PDPL consent
 *   - POST /repair-cases/:id/consent/withdraw           …or withdraw it
 *   - POST /repair-cases/:id/verification-complete      verify → evidence
 *   - POST /repair-cases/:id/lines                      replace the estimate lines
 *   - POST /repair-cases/:id/photos?phase=…             multipart evidence photo
 *   - POST /repair-cases/:id/photos/:photoId/remove     retract a photo
 *   - GET  /repair-case-photos/:id/file                 the bytes, gated like the row
 *   - POST /repair-cases/:id/submit                     evidence → review
 *   - POST /repair-cases/:id/decision                   approve / amend / reject
 *   - POST /repair-cases/:id/start-repair               work begins
 *   - POST /repair-cases/:id/supplement                 hidden damage → evidence, rev+1
 *   - POST /repair-cases/:id/finish                     repair → completion
 *   - POST /repair-cases/:id/signoff                    customer sign-off
 *   - POST /repair-cases/:id/parts-invoice              parts invoice reference
 *   - POST /repair-cases/:id/complete                   completion → settlement
 *   - POST /repair-cases/:id/link-invoices              name the live e-invoices
 *   - POST /repair-cases/:id/payments                   record a payment fact
 *   - POST /repair-cases/:id/void                       intake/verify → closed (void)
 *   - POST /repair-cases/:id/close                      settlement → closed, or 409
 *   - GET  /repair-cases/:id/workspace                  the whole screen in one read
 *
 *  **Identity and consent (PDPL).** Consent is recorded only after two facts
 *  are on the row: the ID last-4 matched the policy record, and the
 *  policyholder confirmed an OTP sent to the phone we hold — the same bound-
 *  challenge machinery as the estimate signature (0034/DEF-004), under its own
 *  purpose (`repair_case_consent`) so neither code can be spent as the other.
 *  The SMS transport is the auth module's: unconfigured, it answers 503 and
 *  nothing pretends a message was sent. Withdrawing consent blocks submission
 *  to the insurer until it is recorded again.
 *
 *  **Segregation of duties.** Whoever submitted the estimate may not record
 *  the insurer's decision on it, and an approval is checked against the
 *  decider's SAR ceiling on the `insurance` module — the same pair of controls
 *  the claim and estimate approvals use.
 *
 *  **Money.** Lines are `qty numeric(12,3) × unit halalas`, summed by the
 *  exact integer rules (`rules/money.ts`); the approval must exceed the
 *  deductible and cannot exceed the submitted subtotal, which the server
 *  recomputes — no client figure is trusted.
 *
 *  **Settlement and ZATCA.** The case issues and signs nothing. The accountant
 *  raises the insurer's tax invoice and the customer's simplified invoice in
 *  the invoicing module (which owns clearance/reporting, `src/zatca`), then
 *  links them here. Closing reads those rows' live `zatcaStatus` and the two
 *  payment facts; anything missing is a blocker **code** the screen translates,
 *  and a blocked close attempt is itself audited — so "who tried to close a
 *  paid job without a cleared invoice" is answerable from the log.
 *
 *  Government boundary: the Najm report number is typed from the printed
 *  accident report (docs/gov-access/najm-accident-reports.md); no insurer,
 *  Najm or ZATCA endpoint is called from this file.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  repairCaseConsentBody,
  repairCaseConsentOtpVerifyBody,
  repairCaseCreate,
  repairCaseDecisionBody,
  repairCaseLinesReplaceBody,
  repairCaseLinkInvoicesBody,
  repairCasePartsInvoiceBody,
  repairCasePaymentBody,
  repairCaseReferencesBody,
  repairCaseSupplementBody,
  repairCaseVerifyHolderBody,
  repairCaseVoidBody,
  repairCasePhotoPhase,
} from '@salis/contract'
import {
  assertCanDeliver,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  reportCodeUsed,
  ResendTooSoon,
  TransportUnavailable,
} from '../auth/otp'
import type { z } from 'zod'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, conflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requireInsuranceFile } from '../security/insurance-file'
import { requireApproval, requirePermission } from '../security/permissions'
import { acceptWorkshopPhoto } from '../storage/workshop-photos'
import type { MediaStore } from '../storage/media'
import * as cases from '../modules/repair-cases/repair-cases.service'
import type { OtpPurpose } from '../modules/repair-cases/repair-cases.service'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'insurance'

export interface RepairCaseRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** A row as the API shows it (masking and labels from the registry). */
const present = (key: string, principal: Principal, row: object) =>
  presentRow(def(key), principal, row as Record<string, unknown>)
const presentCase = (principal: Principal, row: object) => present('repairCases', principal, row)

/** The first zod issue as a 400. */
function parse<S extends z.ZodTypeAny>(schema: S, body: unknown, fallback: string): z.infer<S> {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

function unavailable(reply: FastifyReply, request: FastifyRequest, error: TransportUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

function tooSoon(reply: FastifyReply, request: FastifyRequest, error: ResendTooSoon) {
  reply.header('retry-after', String(error.retryAfterSeconds))
  return reply.code(429).send({
    error: {
      code: 'rate_limited',
      message: error.message,
      requestId: request.id,
    },
  })
}

export function registerRepairCaseRoutes(app: FastifyInstance, deps: RepairCaseRouteDeps): void {
  /* ------------------------------------------------------------- intake */
  app.post('/repair-cases', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(repairCaseCreate, request.body, 'Invalid repair case.')
    const row = await withTenant(deps.db, principal, (tx) => cases.openCase(tx, principal, input, metaOf(request)))
    reply.code(201)
    return presentCase(principal, row)
  })

  /* ------------------------------------------- references: intake → verify */
  app.post('/repair-cases/:id/confirm-references', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const input = parse(repairCaseReferencesBody, request.body, 'Invalid references.')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.confirmReferences(tx, principal, id, input, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  /* ------------------------------------------------ identity: ID last four */
  app.post('/repair-cases/:id/verify-holder', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const parsed = repairCaseVerifyHolderBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Expected { idLast4 }: four digits.', 'idLast4')
    const { id } = request.params as { id: string }
    /* The miss is audited inside the transaction and refused only after it
     * commits, so the record of the failed check survives. */
    const outcome = await withTenant(deps.db, principal, (tx) =>
      cases.verifyHolder(tx, principal, id, parsed.data.idLast4, metaOf(request)),
    )
    if (!outcome.matched) throw badRequest('Does not match the policy record. Ask for the original ID.', 'idLast4')
    return presentCase(principal, outcome.next)
  })

  /* ---------------------------------------------- OTP to the policyholder */
  /** Checks under the caller's scope first, then the challenge on the auth
   *  plane (`otp_challenges` is platform-confined, 0166) — issued and
   *  committed on its own before the SMS goes out, so a delivered code always
   *  leaves its cooldown behind. Bound to this case (DEF-004); the code goes
   *  to the phone on record, never a number the caller types. */
  async function sendOtp(
    request: FastifyRequest,
    reply: FastifyReply,
    stage: 'verify' | 'completion',
    purpose: OtpPurpose,
    smsPurpose: 'repair_consent' | 'repair_signoff',
  ) {
    const principal = principalOf(request)
    const { id } = request.params as { id: string }
    try {
      const found = await withTenant(deps.db, principal, async (tx) => {
        const row = await cases.caseAwaitingOtp(tx, id, stage)
        return { id: row.id, holderPhone: row.holderPhone }
      })
      /* Refuse before the row exists: a committed challenge starts the
       * resend cooldown, so a refusal known in advance must not leave one. */
      assertCanDeliver(app.auth.transport, 'sms', found.holderPhone)
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        {
          destination: found.holderPhone,
          binding: { purpose, subjectId: found.id },
        },
        app.auth.config,
      )
      await app.auth.transport.send({
        channel: 'sms',
        destination: found.holderPhone,
        code: challenge.code,
        purpose: smsPurpose,
      })
      const result = await withTenant(deps.db, principal, (tx) =>
        cases.recordOtpSent(tx, principal, found, purpose, challenge, metaOf(request)),
      )
      reply.code(202)
      return result
    } catch (error) {
      if (error instanceof TransportUnavailable) return unavailable(reply, request, error)
      if (error instanceof ResendTooSoon) return tooSoon(reply, request, error)
      throw error
    }
  }

  /** Checks under the caller's scope, the bound challenge on the auth plane
   *  (its own committed transaction — a code that verified once stays
   *  consumed whatever happens to the case write), then the case write back
   *  under the tenant scope. */
  async function checkOtp(
    request: FastifyRequest,
    reply: FastifyReply,
    stage: 'verify' | 'completion',
    purpose: OtpPurpose,
    record: typeof cases.recordConsentOtpVerified,
  ) {
    const principal = principalOf(request)
    const parsed = repairCaseConsentOtpVerifyBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { challengeId, code }.', String(parsed.error.issues[0]?.path[0] ?? 'code'))
    }
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.caseAwaitingOtp(tx, id, stage))
    const verdict = await verifyBoundChallengeOnAuthPlane(
      deps.db,
      {
        challengeId: parsed.data.challengeId,
        code: parsed.data.code,
        destination: row.holderPhone,
        purpose,
        subjectId: row.id,
      },
      app.auth.config,
    )
    reportCodeUsed(app.auth.transport, verdict)
    if (verdict.kind !== 'verified') {
      await withTenant(deps.db, principal, (tx) =>
        cases.recordOtpRefused(tx, principal, row.id, purpose, verdict.kind, metaOf(request)),
      )
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }
    const next = await withTenant(deps.db, principal, (tx) =>
      record(tx, principal, row, verdict.challengeId, metaOf(request)),
    )
    return { verified: true, case: presentCase(principal, next) }
  }

  app.post('/repair-cases/:id/consent-otp/request', async (request, reply) => {
    requirePermission(principalOf(request), MODULE, 'e')
    requireInsuranceFile(principalOf(request), 'e')
    return sendOtp(request, reply, 'verify', 'repair_case_consent', 'repair_consent')
  })

  app.post('/repair-cases/:id/consent-otp/verify', async (request, reply) => {
    requirePermission(principalOf(request), MODULE, 'e')
    requireInsuranceFile(principalOf(request), 'e')
    return checkOtp(request, reply, 'verify', 'repair_case_consent', cases.recordConsentOtpVerified)
  })

  /* -------------------------------------------------------- consent */
  app.post('/repair-cases/:id/consent', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCaseConsentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'share' | 'use' }.", 'kind')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.recordConsent(tx, principal, id, parsed.data.kind, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/consent/withdraw', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCaseConsentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'share' | 'use' }.", 'kind')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.withdrawConsent(tx, principal, id, parsed.data.kind, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  /* --------------------------------------------- verification: verify → evidence */
  app.post('/repair-cases/:id/verification-complete', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.completeVerification(tx, principal, id, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  /* ------------------------------------------------- estimate lines (replace) */
  app.post('/repair-cases/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const input = parse(repairCaseLinesReplaceBody, request.body, 'Invalid lines.')
    const { id } = request.params as { id: string }
    const lines = await withTenant(deps.db, principal, (tx) =>
      cases.replaceLines(tx, principal, id, input, metaOf(request)),
    )
    return lines.map((line) => present('repairCaseLines', principal, line))
  })

  /* ------------------------------------------------------- photos: upload */
  app.post('/repair-cases/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const query = request.query as { phase?: unknown; caption?: unknown }
    const phase = repairCasePhotoPhase.safeParse(query.phase)
    if (!phase.success) throw badRequest('Expected ?phase=damage or ?phase=after.', 'phase')
    const caption = String(query.caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())
    const created = await withTenant(deps.db, principal, (tx) =>
      cases.addPhoto(tx, principal, id, { phase: phase.data, caption, photo }, deps.mediaStore, metaOf(request)),
    )
    reply.code(201)
    return present('repairCasePhotos', principal, created)
  })

  /* ------------------------------------------------------- photos: remove */
  app.post('/repair-cases/:id/photos/:photoId/remove', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id, photoId } = request.params as { id: string; photoId: string }
    return withTenant(deps.db, principal, (tx) => cases.removePhoto(tx, principal, id, photoId, metaOf(request)))
  })

  /* ---------------------------------------------------------- photo bytes */
  app.get('/repair-case-photos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    requireInsuranceFile(principal, 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.loadPhotoRecord(tx, id))
    const stream = await deps.mediaStore.read(String(row.storageKey), principal.orgId)
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    /* `no-store`, like the document files: claim evidence from a customer's
     * car must not survive sign-out in a shared browser's cache. */
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })

  /* ------------------------------------------------ submit: evidence → review */
  app.post('/repair-cases/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.submitEstimate(tx, principal, id, metaOf(request)))
    return presentCase(principal, row)
  })

  /* --------------------------------------- the insurer's decision on a revision */
  app.post('/repair-cases/:id/decision', async (request) => {
    const principal = principalOf(request)
    const input = parse(repairCaseDecisionBody, request.body, 'Invalid decision.')
    /* The uniform route gate first, then the ceiling: approving spends the
     * insurer's money against this workshop's file, so it runs under the
     * approval ceiling; amendment and rejection need the same authority (`a`)
     * without an amount. */
    requirePermission(principal, MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    requireApproval(principal, input.decision === 'approve' ? input.approvedHalalas : undefined, MODULE)
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.recordDecision(tx, principal, id, input, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  /* ----------------------------------------------- void: intake/verify → closed */
  app.post('/repair-cases/:id/void', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCaseVoidBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Voiding needs a reason of at least ten characters.', 'note')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.voidCase(tx, principal, id, parsed.data.note, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  /* ------------------------------------------------------------- the work */
  app.post('/repair-cases/:id/start-repair', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.startRepair(tx, principal, id, metaOf(request)))
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/supplement', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCaseSupplementBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('A supplement needs a note describing the hidden damage.', 'note')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.recordSupplement(tx, principal, id, parsed.data.note, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/finish', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.finishRepair(tx, principal, id, metaOf(request)))
    return presentCase(principal, row)
  })

  /* ------------------------------------------------- completion evidence */
  /* The sign-off is the customer saying "the repair is done to my
   * satisfaction", so — like consent — it is the policyholder's OTP, not a
   * staff click: a bodyless endpoint here would let an employee fabricate the
   * settlement prerequisite. Same bound-challenge machinery, its own purpose
   * (`repair_case_signoff`), so a consent code cannot be spent as a sign-off. */
  app.post('/repair-cases/:id/signoff-otp/request', async (request, reply) => {
    requirePermission(principalOf(request), MODULE, 'e')
    requireInsuranceFile(principalOf(request), 'e')
    return sendOtp(request, reply, 'completion', 'repair_case_signoff', 'repair_signoff')
  })

  app.post('/repair-cases/:id/signoff', async (request, reply) => {
    requirePermission(principalOf(request), MODULE, 'e')
    requireInsuranceFile(principalOf(request), 'e')
    return checkOtp(request, reply, 'completion', 'repair_case_signoff', cases.recordSignoff)
  })

  app.post('/repair-cases/:id/parts-invoice', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCasePartsInvoiceBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Expected { reference }.', 'reference')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.attachPartsInvoice(tx, principal, id, parsed.data.reference, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/complete', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => cases.submitCompletion(tx, principal, id, metaOf(request)))
    return presentCase(principal, row)
  })

  /* --------------------------------------------------------- settlement */
  app.post('/repair-cases/:id/link-invoices', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    const { id } = request.params as { id: string }
    const input = parse(repairCaseLinkInvoicesBody, request.body, 'Invalid invoice link.')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.linkInvoices(tx, principal, id, input, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    /* Recording money is a payments edit, not a claim edit: advisor holds
     * insurance:e and payments:vc, so payments:e is what keeps it out. */
    requirePermission(principal, 'payments', 'e')
    const { id } = request.params as { id: string }
    const parsed = repairCasePaymentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'insurer' | 'deductible' }.", 'kind')
    const row = await withTenant(deps.db, principal, (tx) =>
      cases.recordPayment(tx, principal, id, parsed.data.kind, metaOf(request)),
    )
    return presentCase(principal, row)
  })

  app.post('/repair-cases/:id/close', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    requireApproval(principal, undefined, MODULE)
    const { id } = request.params as { id: string }
    /* A blocked attempt is audited and committed before the 409 is thrown —
     * thrown inside the transaction, the record would roll back with it. */
    const outcome = await withTenant(deps.db, principal, (tx) => cases.closeCase(tx, principal, id, metaOf(request)))
    if (!outcome.closed) throw conflict(`Closing is blocked: ${outcome.blockers.join(', ')}.`)
    return presentCase(principal, outcome.next)
  })

  /* ------------------------------------------------- the screen in one read */
  app.get('/repair-cases/:id/workspace', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    requireInsuranceFile(principal, 'v')
    const { id } = request.params as { id: string }
    const view = await withTenant(deps.db, principal, (tx) => cases.workspace(tx, id))
    return {
      ...view,
      case: presentCase(principal, view.case),
      lines: view.lines.map((l) => present('repairCaseLines', principal, l)),
      photos: view.photos.map((p) => present('repairCasePhotos', principal, p)),
      decisions: view.decisions.map((d) => present('repairCaseDecisions', principal, d)),
    }
  })
}
