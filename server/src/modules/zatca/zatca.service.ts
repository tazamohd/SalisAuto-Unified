/** ZATCA administration rules: the onboarding steps of an EGS unit, the
 *  queue's view, the signed-document download and cancelling a rejected
 *  invoice.
 *
 *  Each database use case takes the caller's `tx` (opened by `withTenant()` in
 *  the route) and returns records. The calls to Fatoora take no `tx` at all:
 *  the route runs them between its transactions, so nothing is held across
 *  the network. Queries live in `zatca.repository.ts`; the signing, sealing,
 *  the live-unit read and the queue worker stay in `src/zatca/`. The route has
 *  already checked the grant (and the organization-wide scope) before any of
 *  this runs.
 */
import { ulid } from 'ulid'
import { zatcaBlockingSellerProblems, zatcaSellerProblems, type ZatcaSellerProblem } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import { verifyChain } from '../../zatca/chain'
import type { CsidResponse, FatooraClient } from '../../zatca/fatoora'
import {
  buildCsr,
  certificateFacts,
  certificateFromToken,
  generateEgsKeyPair,
  privateKeyFrom,
  seal,
  validateCsrSubject,
  type CertificateFacts,
  type CsrSubject,
} from '../../zatca/keys'
import { complianceSamples } from '../../zatca/samples'
import { liveUnit, sellerOf, type EgsUnitRow, type ZatcaService } from '../../zatca/service'
import { zatcaShareable } from '../../zatca/share'
import * as repo from './zatca.repository'
import type { SignedDocumentType } from './zatca.repository'

export type { SignedDocumentType } from './zatca.repository'

/** Request facts for the audit trail; empty when no request is behind the call.
 *  
 *  `source` is here because not every call comes from a request: the sandbox
 *  onboarding script (`scripts/zatca-sandbox.ts`) walks the same steps with no
 *  HTTP behind them, and an audit row that said `api` for a run that had no
 *  API would be a small lie in the one log support staff read. */
export type AuditMeta = Partial<RequestMeta> & { source?: 'api' | 'seed' | 'job' | 'import' }

/** The onboarding request, as the route has parsed it. */
export interface CsrInput {
  commonName: string
  organizationalUnit: string
  egsSerialNumber: string
  location: string
  industry: string
  invoiceType: string
  seller: {
    /** Optional: the organization's own name is used when it is not sent. */
    name?: string
    /** Optional, and refused unless it matches the organization's record: the
     *  VAT and CR numbers a CSR certifies come from Settings, never a body. */
    vatNumber?: string
    crNumber?: string
    address: {
      street: string
      buildingNumber: string
      district: string
      city: string
      postalCode: string
      additionalNumber?: string | null
    }
  }
}

export interface ComplianceCheckResult {
  sample: string
  outcome: string
  status: string
  warnings: string[]
  errors: string[]
}

/** A unit as the API shows it: never a sealed secret, a token or the key. */
export function presentUnit(unit: EgsUnitRow) {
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

/* ─────────────────────────────────────────────────────────────── status */

/** What each seller problem asks the administrator to do, in one sentence. */
const SELLER_PROBLEM_MESSAGE: Record<ZatcaSellerProblem, string> = {
  vat_missing: 'Record the organization’s VAT registration number in Settings → Organization before onboarding.',
  vat_invalid: 'The organization’s VAT registration number is not 15 digits beginning and ending with 3. Correct it in Settings → Organization.',
  vat_test_number:
    'The organization’s VAT registration number is a published sample or demo number, not a real registration. Record the real one in Settings → Organization.',
  cr_missing: 'Record the organization’s commercial registration (CR) number in Settings → Organization before onboarding.',
  cr_invalid: 'The organization’s commercial registration number is not 10 digits. Correct it in Settings → Organization.',
  cr_test_number:
    'The organization’s commercial registration number is a placeholder (0000000000), not a real registration. Record the real one in Settings → Organization.',
}

/** The organization's own seller identity, read from its row: the VAT and CR
 *  numbers a CSR certifies come from Settings, never from a typed body. */
async function orgSellerIdentity(tx: Tx, orgId: string) {
  const org = await repo.findOrgSeller(tx, orgId)
  const name = org?.name ?? ''
  const vatNumber = org?.vatNumber ?? null
  const crNumber = org?.crNumber ?? null
  return { name, vatNumber, crNumber, problems: zatcaSellerProblems({ vatNumber, crNumber }) }
}

export async function status(tx: Tx, zatca: ZatcaService, orgId: string) {
  const unit = await liveUnit(tx)
  const queue = await repo.countSubmissionsByStatus(tx)
  return {
    mode: zatca.config.ZATCA_MODE,
    configured: zatca.configured,
    missing: zatca.config.zatcaMissing,
    unit: unit ? presentUnit(unit) : null,
    seller: await orgSellerIdentity(tx, orgId),
    queue: Object.fromEntries(queue.map((q) => [q.status, q.count])),
    deadlines: await repo.countDeadlines(tx, orgId, new Date()),
  }
}

/* ──────────────────────────────────────────────────── 1. key and CSR */

export async function generateKeyAndCsr(
  tx: Tx,
  principal: Principal,
  input: CsrInput,
  kek: Buffer,
  environment: ZatcaService['environment'],
  meta: AuditMeta = {},
) {
  const existing = await liveUnit(tx)
  if (existing?.status === 'active') {
    throw conflict('This organization already has an active EGS unit. Revoke it before onboarding a new one.')
  }
  /* The CSID certifies a VAT registration; it must be the one this
   * organization issues invoices under, so the VAT and CR numbers are
   * read from the organization's record (Settings → Organization) and a
   * body that names others is refused. A published sample or demo VAT
   * number, or the placeholder CR number, is accepted only against the mock and
   * the developer sandbox, whose certificates certify nothing. */
  const org = await orgSellerIdentity(tx, principal.orgId)
  const blocking = zatcaBlockingSellerProblems(org.problems, environment)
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
    assertTransition('zatcaUnit', existing.status, 'revoked')
    await repo.retireUnit(tx, existing.id, principal.userId)
  }

  const { privateKeyPem } = generateEgsKeyPair()
  const csr = buildCsr(subject, privateKeyFrom(privateKeyPem))
  const id = ulid()
  const unit = await repo.insertUnit(tx, {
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
  if (!unit) throw notFound('EGS unit')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'zatca_egs_unit',
    entityId: id,
    before: existing ? { revokedUnitId: existing.id, status: existing.status } : null,
    after: presentUnit(unit),
    reason: 'ZATCA onboarding: key and CSR generated',
    ...meta,
  })
  return { unit: presentUnit(unit), csr: csr.pem }
}

/* ───────────────────────────────────────────── 2. compliance CSID
 *
 * Steps 2 to 4 each come in three parts that the route runs in order: read
 * the unit in one transaction, call Fatoora with none open, write the result
 * in a second transaction only if the unit is still at the version read. */

export async function unitForComplianceCsid(tx: Tx): Promise<EgsUnitRow> {
  return requireUnitStatus(await liveUnit(tx), 'csr_generated', 'requesting a compliance CSID')
}

/** The network call; no transaction is open. */
export async function requestComplianceCsid(client: FatooraClient, unit: EgsUnitRow, otp: string): Promise<CsidResponse> {
  const csid = await client.complianceCsid(unit.csr, otp)
  certificateFacts(certificateFromToken(csid.token))
  return csid
}

export async function recordComplianceCsid(
  tx: Tx,
  principal: Principal,
  unit: EgsUnitRow,
  csid: CsidResponse,
  kek: Buffer,
  meta: AuditMeta = {},
) {
  const after = await repo.updateUnitAtVersion(tx, unit.id, unit.version, {
    status: 'compliance_issued',
    complianceRequestId: csid.requestId,
    complianceToken: csid.token,
    complianceSecretSealed: seal(kek, principal.orgId, 'compliance-secret', csid.secret.reveal()),
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('The EGS unit changed while its compliance CSID was being issued. Reload.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'zatca_egs_unit',
    entityId: unit.id,
    before: { status: unit.status },
    after: { status: after.status, complianceRequestId: csid.requestId },
    reason: 'ZATCA onboarding: compliance CSID issued',
    ...meta,
  })
  return { unit: presentUnit(after), dispositionMessage: csid.dispositionMessage }
}

/* ───────────────────────────────────────────── 3. compliance checks */

export async function unitForComplianceChecks(tx: Tx): Promise<EgsUnitRow> {
  return requireUnitStatus(await liveUnit(tx), 'compliance_issued', 'running the compliance checks')
}

/** The network calls, one per sample, in order; no transaction is open. */
export async function runComplianceChecks(
  zatca: ZatcaService,
  client: FatooraClient,
  unit: EgsUnitRow,
): Promise<{ passed: boolean; results: ComplianceCheckResult[] }> {
  const samples = complianceSamples(sellerOf(unit), unit.invoiceType, zatca.signerFor(unit, 'compliance'))
  const creds = zatca.credentialsFor(unit, 'compliance')
  const results: ComplianceCheckResult[] = []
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
  return { passed, results }
}

export async function recordComplianceChecks(
  tx: Tx,
  principal: Principal,
  unit: EgsUnitRow,
  passed: boolean,
  results: ComplianceCheckResult[],
  meta: AuditMeta = {},
) {
  const after = await repo.updateUnitAtVersion(tx, unit.id, unit.version, {
    status: passed ? 'compliance_checked' : 'compliance_issued',
    complianceChecks: { passed, at: new Date().toISOString(), results },
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('The EGS unit changed while its compliance checks ran. Reload.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'zatca_egs_unit',
    entityId: unit.id,
    before: { status: unit.status },
    after: { status: after.status, passed, results: results.map((r) => ({ sample: r.sample, outcome: r.outcome })) },
    reason: passed ? 'ZATCA onboarding: compliance checks passed' : 'ZATCA onboarding: compliance checks failed',
    ...meta,
  })
  return { passed, results, unit: presentUnit(after) }
}

/* ───────────────────────────────────────────── 4. production CSID */

export async function unitForProductionCsid(tx: Tx): Promise<EgsUnitRow> {
  return requireUnitStatus(await liveUnit(tx), 'compliance_checked', 'requesting the production CSID')
}

/** The network call; no transaction is open. */
export async function requestProductionCsid(
  zatca: ZatcaService,
  client: FatooraClient,
  unit: EgsUnitRow,
): Promise<{ csid: CsidResponse; facts: CertificateFacts }> {
  if (!unit.complianceRequestId) throw ruleViolated('The compliance CSID carries no request id.')
  const csid = await client.productionCsid(zatca.credentialsFor(unit, 'compliance'), unit.complianceRequestId)
  const certificate = certificateFromToken(csid.token)
  const facts = certificateFacts(certificate)
  return { csid, facts }
}

export async function recordProductionCsid(
  tx: Tx,
  principal: Principal,
  unit: EgsUnitRow,
  csid: CsidResponse,
  facts: CertificateFacts,
  kek: Buffer,
  meta: AuditMeta = {},
) {
  const after = await repo.updateUnitAtVersion(tx, unit.id, unit.version, {
    status: 'active',
    productionToken: csid.token,
    productionSecretSealed: seal(kek, principal.orgId, 'production-secret', csid.secret.reveal()),
    certificate: facts.base64,
    certificateExpiresAt: facts.notAfter,
    certificateWarnedAt: null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('The EGS unit changed while its production CSID was being issued. Reload.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'zatca_egs_unit',
    entityId: unit.id,
    before: { status: unit.status },
    after: { status: after.status, certificateSerial: facts.serialNumber, expiresAt: facts.notAfter.toISOString() },
    reason: 'ZATCA onboarding: production CSID issued; the unit signs from now on',
    ...meta,
  })
  return { unit: presentUnit(after) }
}

/* ─────────────────────────────────────────────────────────── revoke */

export async function revokeUnit(tx: Tx, principal: Principal, reason: string, meta: AuditMeta = {}) {
  const unit = await liveUnit(tx)
  if (!unit) throw notFound('EGS unit')
  assertTransition('zatcaUnit', unit.status, 'revoked')
  const after = await repo.updateUnitAtVersion(tx, unit.id, unit.version, {
    status: 'revoked',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('The EGS unit changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'zatca_egs_unit',
    entityId: unit.id,
    before: { status: unit.status },
    after: { status: 'revoked' },
    reason,
    ...meta,
  })
  return { unit: presentUnit(after) }
}

/* ──────────────────────────────────────────────────────────── chain */

export function verifyOrgChain(tx: Tx, principal: Principal) {
  return verifyChain(tx, principal.orgId)
}

/* ──────────────────────────────────────────────────────────── queue */

export async function submissions(tx: Tx, orgId: string, status: string | undefined) {
  const rows = await repo.listSubmissions(tx, status)
  return {
    deadlines: await repo.countDeadlines(tx, orgId, new Date()),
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
}

/* ─────────────────────────────────────────────────── the document */

/** The path segment as a document type; anything else is a 404 before any read. */
export function signedDocumentType(type: string): SignedDocumentType {
  if (type !== 'invoice' && type !== 'credit-note' && type !== 'debit-note') throw notFound('Document')
  return type
}

export async function findSignedDocument(tx: Tx, type: SignedDocumentType, ref: string) {
  return (await repo.findSignedDocument(tx, type, ref)) ?? null
}

/** The XML to hand out, once the transaction is closed. */
export function shareableXml(doc: Awaited<ReturnType<typeof findSignedDocument>>): { code: string; xml: string } {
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
  return { code: doc.code, xml: doc.clearedXml ?? doc.signedXml }
}

/** A rejected invoice is voided, never edited: it never reached the ledger
 *  (a standard invoice posts on clearance), so cancelling moves no money.
 *  The corrected supply is invoiced anew under the next ICV. */
export async function cancelRejectedInvoice(
  tx: Tx,
  principal: Principal,
  ref: string,
  reason: string,
  meta: AuditMeta = {},
) {
  const invoice = await repo.lockInvoice(tx, ref)
  if (!invoice) throw notFound('Invoice')
  if (invoice.status === 'cancelled') throw conflict(`${invoice.code} is already cancelled.`)
  if (invoice.status !== 'rejected') {
    throw ruleViolated(`Only a ZATCA-rejected invoice is cancelled here; ${invoice.code} is ${invoice.status}.`, 'status')
  }
  assertTransition('invoice', invoice.status, 'cancelled')
  const after = await repo.cancelInvoiceAtVersion(tx, invoice.id, invoice.version, principal.userId)
  if (!after) throw conflict('This invoice changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'invoice',
    entityId: invoice.id,
    before: { status: invoice.status, zatcaStatus: invoice.zatcaStatus },
    after: { status: 'cancelled' },
    reason,
    ...meta,
  })
  return { id: after.code, status: after.status, zatcaStatus: after.zatcaStatus }
}
