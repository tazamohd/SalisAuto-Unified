/** A local stand-in for ZATCA's Fatoora API — the endpoints this system
 *  calls, over real HTTP, with the same request and response shapes.
 *
 *  It is what `ZATCA_MODE=mock` talks to (`npm run zatca:mock`) and what the
 *  end-to-end suite drives. It does real work, so a passing run means
 *  something:
 *
 *   - `/compliance` verifies the CSR's self-signature, requires a 6-digit OTP
 *     and issues an X.509 compliance certificate from the mock CA for the
 *     CSR's key;
 *   - `/production/csids` requires the compliance CSID and its request id and
 *     issues the production certificate;
 *   - every submitted document is schema-validated against the UBL 2.1 XSDs,
 *     its signature and QR are verified, its declared hash and UUID must match
 *     the document, and it must be signed by the certificate of the CSID that
 *     authenticates the call; a standard document is refused on the reporting
 *     endpoint and a simplified one on the clearance endpoint, as Fatoora
 *     does.
 *
 *  It is not ZATCA: it applies no BR-KSA business rules and its CA is trusted
 *  by nothing. Faults can be injected (`failNext`, `clearanceOff`) so the
 *  retry queue can be exercised. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { certificateFacts, certificateFromToken } from '../keys'
import { verifySignedXml } from '../xades'
import { validateUblInvoice } from '../xsd'
import { MockCa, parseCsr, type ParsedCsr } from './ca'

interface Csid {
  kind: 'compliance' | 'production'
  secret: string
  requestId: string
  certificate: string
  csr: ParsedCsr
}

export interface MockSubmission {
  path: string
  uuid: string
  invoiceHash: string
  httpStatus: number
}

type Fault = { status: number; body?: unknown } | 'drop'

export class MockFatoora {
  readonly ca = new MockCa()
  readonly #csids = new Map<string, Csid>()
  readonly #faults = new Map<string, Fault[]>()
  readonly submissions: MockSubmission[] = []
  /** When true, the clearance endpoint answers 303 (clearance switched off). */
  clearanceOff = false
  /** Warnings every accepted document is answered with; it stays accepted. */
  warnings: string[] = []
  #server: Server | null = null

  /** The next `times` calls to `path` answer `fault` instead (`'drop'`
   *  destroys the connection with no answer). */
  failNext(path: string, fault: Fault, times = 1): void {
    const list = this.#faults.get(path) ?? []
    for (let i = 0; i < times; i++) list.push(fault)
    this.#faults.set(path, list)
  }

  async start(port = 0, host = '127.0.0.1'): Promise<string> {
    this.#server = createServer((req, res) => {
      this.#handle(req, res).catch((err: unknown) => {
        this.#send(res, 500, { message: err instanceof Error ? err.message : String(err) })
      })
    })
    await new Promise<void>((resolve) => this.#server?.listen(port, host, resolve))
    const address = this.#server.address() as AddressInfo
    return `http://${host}:${address.port}/e-invoicing/mock`
  }

  async stop(): Promise<void> {
    const server = this.#server
    this.#server = null
    if (server) {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  }

  #send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
    res.writeHead(status, { 'content-type': 'application/json', ...headers })
    res.end(JSON.stringify(body))
  }

  async #body(req: IncomingMessage): Promise<Record<string, unknown>> {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const text = Buffer.concat(chunks).toString('utf8')
    try {
      return text ? (JSON.parse(text) as Record<string, unknown>) : {}
    } catch {
      return {}
    }
  }

  #auth(req: IncomingMessage, kind: Csid['kind']): Csid | null {
    const header = req.headers.authorization ?? ''
    if (!header.startsWith('Basic ')) return null
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8')
    const at = decoded.lastIndexOf(':')
    const csid = this.#csids.get(decoded.slice(0, at))
    if (!csid || csid.kind !== kind || csid.secret !== decoded.slice(at + 1)) return null
    return csid
  }

  #issue(kind: Csid['kind'], csr: ParsedCsr, requestId: string) {
    const certificate = this.ca.issue(csr)
    const token = Buffer.from(certificate, 'utf8').toString('base64')
    const secret = randomBytes(24).toString('base64')
    this.#csids.set(token, { kind, secret, requestId, certificate, csr })
    return { requestID: requestId, dispositionMessage: 'ISSUED', binarySecurityToken: token, secret, errors: null }
  }

  async #handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = (req.url ?? '').replace(/^\/e-invoicing\/mock/, '')
    const fault = this.#faults.get(path)?.shift()
    if (fault === 'drop') {
      req.socket.destroy()
      return
    }
    if (fault) {
      this.#send(res, fault.status, fault.body ?? { message: `injected ${fault.status}` })
      return
    }
    if (req.method !== 'POST') return this.#send(res, 405, { message: 'method not allowed' })
    if (req.headers['accept-version'] !== 'V2') return this.#send(res, 400, { message: 'Accept-Version must be V2' })
    const body = await this.#body(req)

    if (path === '/compliance') {
      const otp = String(req.headers.otp ?? '')
      if (!/^\d{6}$/.test(otp) || otp === '000000') {
        return this.#send(res, 400, { errors: ['Invalid OTP'] })
      }
      let csr: ParsedCsr
      try {
        csr = parseCsr(String(body.csr ?? ''))
      } catch (err) {
        return this.#send(res, 400, { errors: [`Invalid CSR: ${(err as Error).message}`] })
      }
      if (!csr.san['0.9.2342.19200300.100.1.1'] || !csr.templateName) {
        return this.#send(res, 400, { errors: ['CSR lacks the ZATCA template or the VAT number'] })
      }
      return this.#send(res, 200, this.#issue('compliance', csr, String(Date.now()) + randomBytes(3).readUIntBE(0, 3)))
    }

    if (path === '/production/csids') {
      const compliance = this.#auth(req, 'compliance')
      if (!compliance) return this.#send(res, 401, { message: 'Unauthorized' })
      if (String(body.compliance_request_id ?? '') !== compliance.requestId) {
        return this.#send(res, 400, { errors: ['Unknown compliance request id'] })
      }
      return this.#send(res, 200, this.#issue('production', compliance.csr, randomBytes(6).toString('hex')))
    }

    const kind =
      path === '/compliance/invoices' ? 'compliance' : path.startsWith('/invoices/') ? 'production' : null
    if (!kind) return this.#send(res, 404, { message: 'not found' })
    const csid = this.#auth(req, kind)
    if (!csid) return this.#send(res, 401, { message: 'Unauthorized' })

    if (path === '/invoices/clearance/single' && this.clearanceOff) {
      return this.#send(res, 303, { message: 'Clearance is deactivated; report the invoice instead.' })
    }

    const xml = Buffer.from(String(body.invoice ?? ''), 'base64').toString('utf8')
    const errors: string[] = []
    const xsd = await validateUblInvoice(xml)
    errors.push(...xsd.errors.map((e) => `XSD: ${e}`))
    let standard = false
    if (xsd.valid) {
      const verified = verifySignedXml(xml)
      errors.push(...verified.problems)
      standard = verified.profileName?.startsWith('01') ?? false
      if (verified.invoiceHash !== body.invoiceHash) errors.push('invoiceHash does not match the document')
      if (verified.uuid !== body.uuid) errors.push('uuid does not match the document')
      if (verified.certificate && verified.certificate.base64 !== certificateFacts(csid.certificate).base64) {
        errors.push('the document is not signed with the authenticating CSID’s certificate')
      }
      if (path === '/invoices/clearance/single' && !standard) errors.push('only a standard document is cleared')
      /* With clearance switched off, Fatoora takes standard documents on the
       * reporting endpoint instead. */
      if (path === '/invoices/reporting/single' && standard && !this.clearanceOff) {
        errors.push('a standard document must be cleared')
      }
      const expectedHeader =
        path === '/invoices/clearance/single' ? '1' : path === '/invoices/reporting/single' ? '0' : null
      if (expectedHeader && req.headers['clearance-status'] !== expectedHeader) {
        errors.push('Clearance-Status header does not match the endpoint')
      }
    }

    const ok = errors.length === 0
    const validationResults = {
      status: !ok ? 'ERROR' : this.warnings.length > 0 ? 'WARNING' : 'PASS',
      infoMessages: [],
      warningMessages: this.warnings.map((message) => ({ type: 'WARNING', code: 'MOCK', category: 'MOCK', message, status: 'WARNING' })),
      errorMessages: errors.map((message) => ({ type: 'ERROR', code: 'MOCK', category: 'MOCK', message, status: 'ERROR' })),
    }
    const status = ok ? 200 : 400
    this.submissions.push({ path, uuid: String(body.uuid ?? ''), invoiceHash: String(body.invoiceHash ?? ''), httpStatus: status })

    if (path === '/invoices/clearance/single') {
      return this.#send(res, status, {
        validationResults,
        clearanceStatus: ok ? 'CLEARED' : 'NOT_CLEARED',
        /* Fatoora returns its own stamped copy; the mock returns the
         * document as submitted, which is still a valid signed invoice. */
        clearedInvoice: ok ? Buffer.from(xml, 'utf8').toString('base64') : null,
      })
    }
    if (path === '/invoices/reporting/single') {
      return this.#send(res, status, { validationResults, reportingStatus: ok ? 'REPORTED' : 'NOT_REPORTED' })
    }
    return this.#send(res, status, {
      validationResults,
      ...(standard ? { clearanceStatus: ok ? 'CLEARED' : 'NOT_CLEARED' } : { reportingStatus: ok ? 'REPORTED' : 'NOT_REPORTED' }),
    })
  }

  /** The certificate a production token carries — for assertions. */
  static certificateOf(token: string): string {
    return certificateFromToken(token)
  }
}
