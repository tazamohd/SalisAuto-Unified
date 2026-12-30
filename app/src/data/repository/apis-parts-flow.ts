/** The spare parts flow's client — the app half of
 *  `server/src/routes/parts-flow.ts` (screens P1–P3, HANDOFF §7).
 *
 *  Live only. A parts request, a supplier quote, a customer's approval and a
 *  goods receipt are server-side records under stage gates, the price-validity
 *  rule and the markup decision; a fixture that answered for them would be a
 *  made-up approval. With no API configured the screens say so and show
 *  nothing.
 *
 *  A refusal a person acts on (markup unset, price expired, unpriced lines,
 *  SKU not in the catalogue) arrives as 422 `rule_violated` with the reason in
 *  both languages in `error.messages`; `partsRefusal` names which one it was
 *  from the field the server set, so a screen can block on it rather than
 *  show a toast that disappears. */
import type {
  GoodsReceipt,
  PartsCustomerDecisionBody,
  PartsCustomerOffer,
  PartsIssueBody,
  PartsLineReturnBody,
  PartsRequest,
  PartsRequestCreate,
  PurchaseOrderReceiveBody,
  RfqCreate,
  SupplierQuoteInput,
  SupplierReturn,
  SupplierReturnCreate,
  ThreeWayMatch,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

/** What a refusal the parts desk or the customer acts on was about. */
export type PartsRefusalKind = 'markupUnset' | 'priceExpired' | 'unpricedLines' | 'notInCatalog'

const REFUSAL_BY_FIELD: Readonly<Record<string, PartsRefusalKind>> = {
  markupBps: 'markupUnset',
  priceValidUntil: 'priceExpired',
  lines: 'unpricedLines',
  'lines.partSku': 'notInCatalog',
}

/** The refusal's kind and its two-language message, or null for any other
 *  error. Only a 422 `rule_violated` that carries both languages counts: the
 *  server's own wording is shown, never a copy kept in step here. */
export function partsRefusal(cause: unknown): { kind: PartsRefusalKind; messages: { en: string; ar: string } } | null {
  if (!(cause instanceof RepositoryError)) return null
  if (cause.code !== 'rule_violated' || !cause.messages || !cause.field) return null
  const kind = REFUSAL_BY_FIELD[cause.field]
  return kind ? { kind, messages: cause.messages } : null
}

export interface PartsFlowApi {
  createRequest(input: PartsRequestCreate): Promise<PartsRequest>
  requestsForJob(jobCardId: string): Promise<{ rows: PartsRequest[] }>
  getRequest(id: string): Promise<PartsRequest>
  createRfq(lineId: string, input: RfqCreate): Promise<PartsRequest>
  recordQuote(rfqId: string, input: SupplierQuoteInput): Promise<unknown>
  pickQuote(lineId: string, quoteId: string): Promise<PartsRequest>
  sendToCustomer(requestId: string): Promise<PartsRequest>
  offer(requestId: string): Promise<PartsCustomerOffer>
  decide(requestId: string, body: PartsCustomerDecisionBody): Promise<{ offer: PartsCustomerOffer }>
  match(purchaseOrderId: string): Promise<ThreeWayMatch>
  receive(
    purchaseOrderId: string,
    body: PurchaseOrderReceiveBody,
    idempotencyKey: string,
  ): Promise<{ goodsReceipt: GoodsReceipt }>
  issue(body: PartsIssueBody): Promise<unknown>
  returnDamaged(goodsReceiptLineId: string, body: SupplierReturnCreate): Promise<SupplierReturn>
  returnLine(lineId: string, body: PartsLineReturnBody): Promise<unknown>
}

/** A key per attempt, kept by the caller across retries of the same receipt. */
export function partsReceiptIdempotencyKey(): string {
  const globalCrypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (globalCrypto?.randomUUID) return `grn-${globalCrypto.randomUUID()}`
  return `grn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

export function createPartsFlowApi(baseUrl: string): PartsFlowApi {
  const root = baseUrl.replace(/\/$/, '')
  const enc = encodeURIComponent
  const post = (path: string, body: unknown, idempotencyKey?: string) => ({
    url: `${root}${path}`,
    init: { method: 'POST', body: JSON.stringify(body ?? {}), idempotencyKey },
  })
  const send = <T>(path: string, body: unknown, idempotencyKey?: string) => {
    const { url, init } = post(path, body, idempotencyKey)
    return request<T>(url, init)
  }
  return {
    createRequest: (input) => send('/parts/requests', input),
    requestsForJob: (jobCardId) => request(`${root}/parts/requests?jobCardId=${enc(jobCardId)}`),
    getRequest: (id) => request(`${root}/parts/requests/${enc(id)}`),
    createRfq: (lineId, input) => send(`/parts/lines/${enc(lineId)}/rfq`, input),
    recordQuote: (rfqId, input) => send(`/parts/rfqs/${enc(rfqId)}/quotes`, input),
    pickQuote: (lineId, quoteId) => send(`/parts/lines/${enc(lineId)}/pick`, { quoteId }),
    sendToCustomer: (requestId) => send(`/parts/requests/${enc(requestId)}/send`, {}),
    offer: (requestId) => request(`${root}/parts/requests/${enc(requestId)}/offer`),
    decide: (requestId, body) => send(`/parts/requests/${enc(requestId)}/decision`, body),
    match: (purchaseOrderId) => request(`${root}/parts/purchase-orders/${enc(purchaseOrderId)}/match`),
    receive: (purchaseOrderId, body, idempotencyKey) =>
      send(`/procurement/purchase-orders/${enc(purchaseOrderId)}/receive`, body, idempotencyKey),
    issue: (body) => send('/parts/issue', body),
    returnDamaged: (goodsReceiptLineId, body) => send(`/parts/goods-receipt-lines/${enc(goodsReceiptLineId)}/return`, body),
    returnLine: (lineId, body) => send(`/parts/lines/${enc(lineId)}/return`, body),
  }
}

export const partsFlowApi: PartsFlowApi | null = API_URL ? /* @__PURE__ */ createPartsFlowApi(API_URL) : null
