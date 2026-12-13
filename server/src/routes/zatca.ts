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
 *  deployment has no ZATCA configuration, naming the missing keys. */
import { and, desc, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { zatcaCsrRequest, zatcaOtpRequest, zatcaSellerProblems, type ZatcaSellerProblem } from '@salis/contract'
import { ulid } from 'ulid'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { creditNotes, debitNotes, invoices, organizations, zatcaEgsUnits, zatcaSubmissions } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { ApiError, badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { assertTransition } from '../writers'
import { verifyChain } from '../zatca/chain'
import { FatooraError } from '../zatca/fatoora'
import {
  buildCsr,
  certificateFacts,
  certificateFromToken,
  generateEgsKeyPair,
  privateKeyFrom,
  seal,
  validateCsrSubject,
  type CsrSubject,
} from '../zatca/keys'
import { complianceSamples } from '../zatca/samples'
import { liveUnit, sellerOf, ZatcaUnavailable, type EgsUnitRow, type ZatcaService } from '../zatca/service'
import { zatcaShareable } from '../zatca/share'
import type { RouteDeps } from './collections'

export interface ZatcaRouteDeps extends RouteDeps {
  zatca: ZatcaService
}

/* The request bodies are the contract's: the settings screen sends the same
 * shapes (`packages/contract/src/entities/zatca-admin.ts`). */
const csrBody = zatcaCsrRequest
const otpBody = zatcaOtpRequest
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

/** A unit as the API shows it: never a sealed secret, a token or the key. */
function presentUnit(unit: EgsUnitRow) {
  let certificate: { issuer: string; serialNumber: string; expiresAt: string } | null = null
  if (unit.certificate) {
    const facts = certificateFacts(unit.certificate)
    certificate = { issuer: facts.issuerName, serialNumber: facts.serialNumber, expiresAt: facts.notAfter.toISOString() }
  }
  return {
    id: unit.id,
    status: unit.status,
    environment: unit.environment,
    commonName: unit.commonName,
    egsSerialNumber: unit.egsSerial,
    invoiceType: unit.invoiceType,
    seller: sellerOf(unit),
    complianceRequestId: unit.complianceRequestId,
    complianceChecks: unit.complianceChecks ?? null,
    hasComplianceCsid: Boolean(unit.complianceToken),
    hasProductionCsid: Boolean(unit.productionToken),
    certificate,
    createdAt: unit.createdAt.toISOString(),
    updatedAt: unit.updatedAt.toISOString(),
    version: unit.version,
  }
}

function requireUnitStatus(unit: EgsUnitRow | null, expected: EgsUnitRow['status'], step: string): EgsUnitRow {
  if (!unit) throw ruleViolated(`No EGS unit is being onboarded. Start with POST /zatca/onboarding/csr before ${step}.`)
  if (unit.status !== expected) {
    throw ruleViolated(`The EGS unit is ${unit.status}; ${step} needs it to be ${expected}.`, 'status')
  }
  return unit
}

function requireOrgWide(
  principal: Principal,
  message = 'The chain is the organization’s; verifying it needs an organization-wide role.',
): void {
  if (principal.scope !== 'all' && principal.scope !== 'org' && principal.scope !== 'platform') {
    throw forbidden(message)
  }
}

/** What each seller problem asks the administrator to do, in one sentence. */
const SELLER_PROBLEM_MESSAGE: Record<ZatcaSellerProblem, string> = {
  vat_missing: 'Record the organization’s VAT registration number in Settings → Organization before onboarding.',
  vat_invalid: 'The organization’s VAT registration number is not 15 digits beginning and ending with 3. Correct it in Settings → Organization.',
  vat_test_number:
    'The organization’s VAT registration number is a published sample or demo number, not a real registration. Record the real one in Settings → Organization.',
  cr_missing: 'Record the organization’s commercial registration (CR) number in Settings → Organization before onboarding.',
  cr_invalid: 'The organization’s commercial registration number is not 10 digits. Correct it in Settings → Organization.',
}

/** The organization's own seller identity, read from its row: the VAT and CR
 *  numbers a CSR certifies come from Settings, never from a typed body. */
async function orgSellerIdentity(tx: Parameters<Parameters<typeof withTenant>[2]>[0], orgId: string) {
  const [org] = await tx
    .select({ name: organizations.name, vatNumber: organizations.vatNumber, crNumber: organizations.crNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
  const name = org?.name ?? ''
  const vatNumber = org?.vatNumber ?? null
  const crNumber = org?.crNumber ?? null
  return { name, vatNumber, crNumber, problems: zatcaSellerProblems({ vatNumber, crNumber }) }
}

export function registerZatcaRoutes(app: FastifyInstance, deps: ZatcaRouteDeps): void {
  const { zatca } = deps

  /* ------------------------------------------------------------- status */
  app.get('/zatca/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const unit = await liveUnit(tx)
      const queue = await tx
        .select({ status: zatcaSubmissions.status, count: sql<number>`count(*)::int` })
        .from(zatcaSubmissions)
        .groupBy(zatcaSubmissions.status)
      return {
        mode: zatca.config.ZATCA_MODE,
        configured: zatca.configured,
        missing: zatca.config.zatcaMissing,
        unit: unit ? presentUnit(unit) : null,
        seller: await orgSellerIdentity(tx, principal.orgId),
        queue: Object.fromEntries(queue.map((q) => [q.status, q.count])),
      }
    })
  })

  /* ---------------------------------------------------- 1. key and CSR */
  app.post('/zatca/onboarding/csr', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const input = parse(csrBody, request.body)
    const created = await guarded(async () => {
      const { kek } = zatca.require()
      const environment = zatca.environment
      return withTenant(deps.db, principal, async (tx) => {
        const existing = await liveUnit(tx)
        if (existing?.status === 'active') {
          throw conflict('This organization already has an active EGS unit. Revoke it before onboarding a new one.')
        }
        /* The CSID certifies a VAT registration; it must be the one this
         * organization issues invoices under, so the VAT and CR numbers are
         * read from the organization's record (Settings → Organization) and a
         * body that names others is refused. A published sample or demo VAT
         * number is accepted only against the mock and the developer sandbox,
         * whose certificates certify nothing. */
        const org = await orgSellerIdentity(tx, principal.orgId)
        const testOnly = environment === 'mock' || environment === 'sandbox'
        const blocking = org.problems.filter((p) => !(testOnly && p === 'vat_test_number'))
        if (blocking.length > 0) {
          throw ruleViolated(blocking.map((p) => SELLER_PROBLEM_MESSAGE[p]).join(' '), blocking[0]!.startsWith('vat') ? 'seller.vatNumber' : 'seller.crNumber')
        }
        if (input.seller.vatNumber !== undefined && input.seller.vatNumber !== org.vatNumber) {
          throw ruleViolated('The seller VAT number must be the organization’s registered VAT number.', 'seller.vatNumber')
        }
        if (input.seller.crNumber !== undefined && input.seller.crNumber !== org.crNumber) {
          throw ruleViolated('The seller CR number must be the organization’s recorded commercial registration.', 'seller.crNumber')
        }
        const seller = {
          name: input.seller.name ?? org.name,
          vatNumber: org.vatNumber as string,
          crNumber: org.crNumber as string,
          address: input.seller.address,
        }
        const subject: CsrSubject = {
          commonName: input.commonName,
          organization: seller.name,
          organizationalUnit: input.organizationalUnit,
          egsSerialNumber: input.egsSerialNumber,
          vatNumber: seller.vatNumber,
          invoiceType: input.invoiceType,
          location: input.location,
          industry: input.industry,
          /* The mock issues against the sandbox template. */
          environment: environment === 'mock' ? 'sandbox' : environment,
        }
        const problems = validateCsrSubject(subject)
        if (problems.length > 0) throw ruleViolated(problems.join('; '))

        /* An unfinished earlier attempt is retired, not reused: a new key
         * means a new CSR and a new unit. */
        if (existing) {
          await tx
            .update(zatcaEgsUnits)
            .set({ status: 'revoked', updatedBy: principal.userId })
            .where(eq(zatcaEgsUnits.id, existing.id))
        }

        const { privateKeyPem } = generateEgsKeyPair()
        const csr = buildCsr(subject, privateKeyFrom(privateKeyPem))
        const id = ulid()
        const [unit] = await tx
          .insert(zatcaEgsUnits)
          .values({
            id,
            orgId: principal.orgId,
            status: 'csr_generated',
            environment,
            commonName: input.commonName,
            egsSerial: input.egsSerialNumber,
            invoiceType: input.invoiceType,
            sellerName: seller.name,
            vatNumber: seller.vatNumber,
            crNumber: seller.crNumber,
            street: seller.address.street,
            buildingNumber: seller.address.buildingNumber,
            district: seller.address.district,
            city: seller.address.city,
            postalCode: seller.address.postalCode,
            additionalNumber: seller.address.additionalNumber ?? null,
            privateKeySealed: seal(kek, principal.orgId, 'egs-private-key', privateKeyPem.reveal()),
            csr: csr.fatoora,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!unit) throw notFound('EGS unit')
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'zatca_egs_unit',
          entityId: id,
          before: existing ? { revokedUnitId: existing.id, status: existing.status } : null,
          after: presentUnit(unit),
          reason: 'ZATCA onboarding: key and CSR generated',
          ...metaOf(request),
        })
        return { unit: presentUnit(unit), csr: csr.pem }
      })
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
      const unit = await withTenant(deps.db, principal, async (tx) =>
        requireUnitStatus(await liveUnit(tx), 'csr_generated', 'requesting a compliance CSID'),
      )
      /* Outside a transaction: nothing is held across the network call, and
       * the result is written only if the unit has not moved meanwhile. */
      const csid = await client.complianceCsid(unit.csr, otp)
      certificateFacts(certificateFromToken(csid.token))
      return withTenant(deps.db, principal, async (tx) => {
        const [after] = await tx
          .update(zatcaEgsUnits)
          .set({
            status: 'compliance_issued',
            complianceRequestId: csid.requestId,
            complianceToken: csid.token,
            complianceSecretSealed: seal(kek, principal.orgId, 'compliance-secret', csid.secret.reveal()),
            updatedBy: principal.userId,
          })
          .where(and(eq(zatcaEgsUnits.id, unit.id), eq(zatcaEgsUnits.version, unit.version)))
          .returning()
        if (!after) throw conflict('The EGS unit changed while its compliance CSID was being issued. Reload.')
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'zatca_egs_unit',
          entityId: unit.id,
          before: { status: unit.status },
          after: { status: after.status, complianceRequestId: csid.requestId },
          reason: 'ZATCA onboarding: compliance CSID issued',
          ...metaOf(request),
        })
        return { unit: presentUnit(after), dispositionMessage: csid.dispositionMessage }
      })
    })
  })

  /* --------------------------------------------- 3. compliance checks */
  app.post('/zatca/onboarding/compliance-checks', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    return guarded(async () => {
      const { client } = zatca.require()
      const unit = await withTenant(deps.db, principal, async (tx) =>
        requireUnitStatus(await liveUnit(tx), 'compliance_issued', 'running the compliance checks'),
      )
      const samples = complianceSamples(sellerOf(unit), unit.invoiceType, zatca.signerFor(unit, 'compliance'))
      const creds = zatca.credentialsFor(unit, 'compliance')
      const results: { sample: string; outcome: string; status: string; warnings: string[]; errors: string[] }[] = []
      for (const sample of samples) {
        const result = await client.complianceCheck(creds, {
          invoiceHash: sample.signed.invoiceHash,
          uuid: sample.uuid,
          xml: sample.signed.xml,
        })
        results.push({
          sample: sample.label,
          outcome: result.outcome,
          status: result.status,
          warnings: result.warnings,
          errors: result.errors,
        })
      }
      const passed = results.length > 0 && results.every((r) => r.outcome === 'accepted')
      return withTenant(deps.db, principal, async (tx) => {
        const [after] = await tx
          .update(zatcaEgsUnits)
          .set({
            status: passed ? 'compliance_checked' : 'compliance_issued',
            complianceChecks: { passed, at: new Date().toISOString(), results },
            updatedBy: principal.userId,
          })
          .where(and(eq(zatcaEgsUnits.id, unit.id), eq(zatcaEgsUnits.version, unit.version)))
          .returning()
        if (!after) throw conflict('The EGS unit changed while its compliance checks ran. Reload.')
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'zatca_egs_unit',
          entityId: unit.id,
          before: { status: unit.status },
          after: { status: after.status, passed, results: results.map((r) => ({ sample: r.sample, outcome: r.outcome })) },
          reason: passed ? 'ZATCA onboarding: compliance checks passed' : 'ZATCA onboarding: compliance checks failed',
          ...metaOf(request),
        })
        return { passed, results, unit: presentUnit(after) }
      })
    })
  })

  /* ----------------------------------------------- 4. production CSID */
  app.post('/zatca/onboarding/production-csid', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    return guarded(async () => {
      const { kek, client } = zatca.require()
      const unit = await withTenant(deps.db, principal, async (tx) =>
        requireUnitStatus(await liveUnit(tx), 'compliance_checked', 'requesting the production CSID'),
      )
      if (!unit.complianceRequestId) throw ruleViolated('The compliance CSID carries no request id.')
      const csid = await client.productionCsid(zatca.credentialsFor(unit, 'compliance'), unit.complianceRequestId)
      const certificate = certificateFromToken(csid.token)
      const facts = certificateFacts(certificate)
      return withTenant(deps.db, principal, async (tx) => {
        const [after] = await tx
          .update(zatcaEgsUnits)
          .set({
            status: 'active',
            productionToken: csid.token,
            productionSecretSealed: seal(kek, principal.orgId, 'production-secret', csid.secret.reveal()),
            certificate: facts.base64,
            certificateExpiresAt: facts.notAfter,
            updatedBy: principal.userId,
          })
          .where(and(eq(zatcaEgsUnits.id, unit.id), eq(zatcaEgsUnits.version, unit.version)))
          .returning()
        if (!after) throw conflict('The EGS unit changed while its production CSID was being issued. Reload.')
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'zatca_egs_unit',
          entityId: unit.id,
          before: { status: unit.status },
          after: { status: after.status, certificateSerial: facts.serialNumber, expiresAt: facts.notAfter.toISOString() },
          reason: 'ZATCA onboarding: production CSID issued; the unit signs from now on',
          ...metaOf(request),
        })
        return { unit: presentUnit(after) }
      })
    })
  })

  /* ----------------------------------------------------------- revoke */
  app.post('/zatca/onboarding/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const { reason } = parse(reasonBody, request.body)
    return withTenant(deps.db, principal, async (tx) => {
      const unit = await liveUnit(tx)
      if (!unit) throw notFound('EGS unit')
      const [after] = await tx
        .update(zatcaEgsUnits)
        .set({ status: 'revoked', updatedBy: principal.userId })
        .where(and(eq(zatcaEgsUnits.id, unit.id), eq(zatcaEgsUnits.version, unit.version)))
        .returning()
      if (!after) throw conflict('The EGS unit changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'zatca_egs_unit',
        entityId: unit.id,
        before: { status: unit.status },
        after: { status: 'revoked' },
        reason,
        ...metaOf(request),
      })
      return { unit: presentUnit(after) }
    })
  })

  /* ------------------------------------------------------------ chain */
  app.get('/zatca/chain/verify', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'audit', 'v')
    requireOrgWide(principal)
    return withTenant(deps.db, principal, (tx) => verifyChain(tx, principal.orgId))
  })

  /* ------------------------------------------------------------ queue */
  app.get('/zatca/submissions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    /* The queue is org-level (like the chain): its rows name documents of
     * every branch, so a branch-scoped role does not read it. */
    requireOrgWide(principal, 'The submission queue is the organization’s; reading it needs an organization-wide role.')
    const status = (request.query as { status?: string }).status
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(zatcaSubmissions)
        .where(status ? eq(zatcaSubmissions.status, status) : undefined)
        .orderBy(desc(zatcaSubmissions.createdAt))
        .limit(200)
      return {
        rows: rows.map((r) => ({
          id: r.id,
          documentType: r.documentType,
          documentId: r.documentId,
          mode: r.mode,
          status: r.status,
          attempts: r.attempts,
          nextAttemptAt: r.nextAttemptAt.toISOString(),
          deadlineAt: r.deadlineAt.toISOString(),
          lastHttpStatus: r.lastHttpStatus,
          lastError: r.lastError,
          response: r.response,
        })),
      }
    })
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
    const { type, id } = request.params as { type: string; id: string }
    if (type !== 'invoice' && type !== 'credit-note' && type !== 'debit-note') throw notFound('Document')
    const table = type === 'invoice' ? invoices : type === 'credit-note' ? creditNotes : debitNotes
    const doc = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select({
          code: table.code,
          signedXml: table.signedXml,
          clearedXml: table.clearedXml,
          zatcaStatus: table.zatcaStatus,
          zatcaProfile: table.zatcaProfile,
        })
        .from(table)
        .where(sql`(${table.id} = ${id} or ${table.code} = ${id})`)
        .limit(1)
      return row ?? null
    })
    if (!doc || !doc.signedXml) throw notFound('Signed document')
    /* A standard document is not shareable until the authority has cleared
     * it — and what is shared then is the authority's cleared document. */
    if (!zatcaShareable(doc)) {
      throw conflict(
        doc.zatcaStatus === 'rejected'
          ? `${doc.code} was rejected by ZATCA and is not a tax document.`
          : `${doc.code} is awaiting ZATCA clearance and cannot be shared until it is cleared.`,
      )
    }
    reply.header('content-type', 'application/xml; charset=utf-8')
    reply.header('content-disposition', `attachment; filename="${doc.code}.xml"`)
    return doc.clearedXml ?? doc.signedXml
  })

  /** A rejected invoice is voided, never edited: it never reached the ledger
   *  (a standard invoice posts on clearance), so cancelling moves no money.
   *  The corrected supply is invoiced anew under the next ICV. */
  app.post('/zatca/invoices/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { reason } = parse(reasonBody, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(sql`(${invoices.id} = ${id} or ${invoices.code} = ${id}) and ${invoices.deletedAt} is null`)
        .limit(1)
        .for('update')
      if (!invoice) throw notFound('Invoice')
      if (invoice.status === 'cancelled') throw conflict(`${invoice.code} is already cancelled.`)
      if (invoice.status !== 'rejected') {
        throw ruleViolated(`Only a ZATCA-rejected invoice is cancelled here; ${invoice.code} is ${invoice.status}.`, 'status')
      }
      assertTransition('invoice', invoice.status, 'cancelled')
      const [after] = await tx
        .update(invoices)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(and(eq(invoices.id, invoice.id), eq(invoices.version, invoice.version)))
        .returning()
      if (!after) throw conflict('This invoice changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'invoice',
        entityId: invoice.id,
        before: { status: invoice.status, zatcaStatus: invoice.zatcaStatus },
        after: { status: 'cancelled' },
        reason,
        ...metaOf(request),
      })
      return { id: after.code, status: after.status, zatcaStatus: after.zatcaStatus }
    })
  })
}
