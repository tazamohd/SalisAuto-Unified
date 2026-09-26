/** The Fatoora API client: CSID onboarding, compliance checks, clearance and
 *  reporting.
 *
 *  Every answer is classified into one of three outcomes, because the three
 *  demand different things of the caller:
 *
 *   - `accepted` — CLEARED or REPORTED (with or without warnings). Final.
 *   - `rejected` — the authority examined the document and refused it
 *     (NOT_CLEARED / NOT_REPORTED, HTTP 400). Final: resubmitting the same
 *     signed document cannot succeed.
 *   - `retry` — nothing was decided: a network failure, a timeout, 429, a
 *     5xx, or an authentication failure (a CSID problem is the deployment's,
 *     not the document's). The document stays pending and the durable queue
 *     tries again.
 *
 *  Plus `clearance_off`: HTTP 303 from the clearance endpoint means the
 *  authority has switched clearance off and the document is to be reported
 *  instead.
 *
 *  Credentials arrive as `Sealed` values and are revealed only into the
 *  Authorization header. Nothing here logs. */
import { Sealed } from './keys'

export interface CsidCredentials {
  /** The binarySecurityToken (base64 of the base64 certificate). */
  token: string
  secret: Sealed
}

export interface CsidResponse {
  requestId: string
  token: string
  secret: Sealed
  dispositionMessage: string | null
}

export interface DocumentPayload {
  invoiceHash: string
  uuid: string
  /** The signed XML. */
  xml: string
}

export type FatooraOutcome = 'accepted' | 'rejected' | 'retry' | 'clearance_off'

export interface FatooraResult {
  outcome: FatooraOutcome
  httpStatus: number | null
  /** CLEARED, REPORTED, NOT_CLEARED, NOT_REPORTED, or a transport label. */
  status: string
  warnings: string[]
  errors: string[]
  /** Clearance only: the authority's cleared document, decoded. */
  clearedXml: string | null
}

export class FatooraError extends Error {
  constructor(message: string, readonly httpStatus: number | null, readonly errors: string[] = []) {
    super(message)
    this.name = 'FatooraError'
  }
}

export interface FatooraClient {
  readonly baseUrl: string
  /** POST /compliance — CSR + portal OTP → compliance CSID. */
  complianceCsid(csrBase64: string, otp: string): Promise<CsidResponse>
  /** POST /compliance/invoices — one compliance-check sample. */
  complianceCheck(creds: CsidCredentials, doc: DocumentPayload): Promise<FatooraResult>
  /** POST /production/csids — compliance request id → production CSID. */
  productionCsid(creds: CsidCredentials, complianceRequestId: string): Promise<CsidResponse>
  clearance(creds: CsidCredentials, doc: DocumentPayload): Promise<FatooraResult>
  reporting(creds: CsidCredentials, doc: DocumentPayload): Promise<FatooraResult>
}

interface ValidationResults {
  status?: string
  warningMessages?: { message?: string; code?: string }[]
  errorMessages?: { message?: string; code?: string }[]
}

function messages(list: { message?: string; code?: string }[] | undefined): string[] {
  return (list ?? []).map((m) => [m.code, m.message].filter(Boolean).join(': ')).filter(Boolean)
}

function basic(creds: CsidCredentials): string {
  return `Basic ${Buffer.from(`${creds.token}:${creds.secret.reveal()}`, 'utf8').toString('base64')}`
}

export function createFatooraClient(options: { baseUrl: string; timeoutMs: number; fetch?: typeof fetch }): FatooraClient {
  const base = options.baseUrl.replace(/\/+$/, '')
  const doFetch = options.fetch ?? fetch

  async function call(
    path: string,
    init: { headers: Record<string, string>; body: unknown },
  ): Promise<{ status: number; body: Record<string, unknown> } | { status: null; error: string }> {
    try {
      const response = await doFetch(`${base}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Version': 'V2',
          'Accept-Language': 'en',
          ...init.headers,
        },
        body: JSON.stringify(init.body),
        redirect: 'manual',
        signal: AbortSignal.timeout(options.timeoutMs),
      })
      const text = await response.text()
      let body: Record<string, unknown> = {}
      try {
        body = text ? (JSON.parse(text) as Record<string, unknown>) : {}
      } catch {
        body = { raw: text.slice(0, 500) }
      }
      return { status: response.status, body }
    } catch (err) {
      const name = (err as Error).name
      return { status: null, error: name === 'TimeoutError' ? 'timeout' : `network: ${(err as Error).message}` }
    }
  }

  function classify(
    result: Awaited<ReturnType<typeof call>>,
    kind: 'clearance' | 'reporting' | 'compliance',
  ): FatooraResult {
    if (result.status === null) {
      return { outcome: 'retry', httpStatus: null, status: result.error, warnings: [], errors: [result.error], clearedXml: null }
    }
    const body = result.body
    const validation = (body.validationResults ?? {}) as ValidationResults
    const warnings = messages(validation.warningMessages)
    const errors = messages(validation.errorMessages)
    const clearance = typeof body.clearanceStatus === 'string' ? body.clearanceStatus : null
    const reporting = typeof body.reportingStatus === 'string' ? body.reportingStatus : null
    const status = clearance ?? reporting ?? `HTTP ${result.status}`
    const clearedXml =
      typeof body.clearedInvoice === 'string' ? Buffer.from(body.clearedInvoice, 'base64').toString('utf8') : null

    if (kind === 'clearance' && result.status === 303) {
      return { outcome: 'clearance_off', httpStatus: 303, status: 'CLEARANCE_OFF', warnings, errors, clearedXml: null }
    }
    const acceptedStatus =
      clearance === 'CLEARED' || reporting === 'REPORTED' || (kind === 'compliance' && validation.status === 'PASS')
    if ((result.status === 200 || result.status === 202 || result.status === 409) && acceptedStatus) {
      return { outcome: 'accepted', httpStatus: result.status, status, warnings, errors, clearedXml }
    }
    if (result.status === 400 || (result.status === 200 && validation.status === 'ERROR')) {
      return { outcome: 'rejected', httpStatus: result.status, status, warnings, errors, clearedXml: null }
    }
    return {
      outcome: 'retry',
      httpStatus: result.status,
      status,
      warnings,
      errors: errors.length > 0 ? errors : [`HTTP ${result.status}`],
      clearedXml: null,
    }
  }

  function payload(doc: DocumentPayload) {
    return { invoiceHash: doc.invoiceHash, uuid: doc.uuid, invoice: Buffer.from(doc.xml, 'utf8').toString('base64') }
  }

  function csid(result: Awaited<ReturnType<typeof call>>, what: string): CsidResponse {
    if (result.status === null) throw new FatooraError(`${what}: ${result.error}`, null)
    const body = result.body
    if (result.status !== 200 || typeof body.binarySecurityToken !== 'string' || typeof body.secret !== 'string') {
      const errors = Array.isArray(body.errors) ? (body.errors as unknown[]).map(String) : []
      throw new FatooraError(`${what} refused (HTTP ${result.status})`, result.status, errors)
    }
    return {
      requestId: String(body.requestID ?? ''),
      token: body.binarySecurityToken,
      secret: new Sealed(body.secret),
      dispositionMessage: typeof body.dispositionMessage === 'string' ? body.dispositionMessage : null,
    }
  }

  return {
    baseUrl: base,
    async complianceCsid(csrBase64, otp) {
      const result = await call('/compliance', { headers: { OTP: otp }, body: { csr: csrBase64 } })
      return csid(result, 'Compliance CSID request')
    },
    async complianceCheck(creds, doc) {
      const result = await call('/compliance/invoices', { headers: { Authorization: basic(creds) }, body: payload(doc) })
      return classify(result, 'compliance')
    },
    async productionCsid(creds, complianceRequestId) {
      const result = await call('/production/csids', {
        headers: { Authorization: basic(creds) },
        body: { compliance_request_id: complianceRequestId },
      })
      return csid(result, 'Production CSID request')
    },
    async clearance(creds, doc) {
      const result = await call('/invoices/clearance/single', {
        headers: { Authorization: basic(creds), 'Clearance-Status': '1' },
        body: payload(doc),
      })
      return classify(result, 'clearance')
    },
    async reporting(creds, doc) {
      const result = await call('/invoices/reporting/single', {
        headers: { Authorization: basic(creds), 'Clearance-Status': '0' },
        body: payload(doc),
      })
      return classify(result, 'reporting')
    },
  }
}
