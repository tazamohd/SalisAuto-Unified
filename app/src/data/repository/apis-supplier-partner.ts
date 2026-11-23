/* The supplier partner portal's data seam.
 *
 * The server has no supplier-portal routes yet, so there is one working
 * implementation — the demo store (`fixtures-supplier-partner.ts`) — and a live
 * client that answers every call "not served", which the screens render as a
 * plain statement rather than as invented figures. Chosen by `VITE_API_URL`
 * exactly as the Control Room's client is. */
import { API_URL } from './active'
import { seedSupplierPartner, type SupplierDemoData } from './fixtures-supplier-partner'
import type {
  SupCatalog,
  SupDelivery,
  SupFinance,
  SupHome,
  SupOrders,
  SupQueueRow,
  SupQuoteDraft,
  SupRequests,
  SupAutoReplyKey,
  SupUndoable,
} from './rows-supplier-partner'
import { RepositoryError } from './types'

export interface SupplierPartnerApi {
  readonly mode: 'live' | 'demo'
  home(): Promise<SupHome>
  requests(): Promise<SupRequests>
  orders(): Promise<SupOrders>
  catalog(): Promise<SupCatalog>
  finance(): Promise<SupFinance>
  delivery(): Promise<SupDelivery>
  /** The one action of a queue line on any board. */
  act(rowId: string): Promise<SupUndoable>
  /** The manual-quote drawer's send; answers the request it was opened on. */
  sendQuote(draft: SupQuoteDraft): Promise<SupUndoable>
  /** The home suggestion: order the short part from the distributor. */
  orderFromDistributor(): Promise<SupUndoable>
  setAutoReply(key: SupAutoReplyKey, on: boolean): Promise<SupUndoable>
  /** Proof of delivery for one stop. */
  deliverStop(stopId: string, proof: { photo: boolean; receiver: string; code: string }): Promise<SupUndoable>
  /** The Excel bulk update: reads the file and reports what changed. */
  readPriceFile(): Promise<{ changed: number }>
}

const invalid = (message: string, field: string) =>
  new RepositoryError('validation_failed', message, { field, status: 422 })

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** Whole-number halalas from a typed riyal amount like "310.00"; null when it
 *  is not a non-negative amount with at most two decimals. */
export function parseHalalas(text: string): number | null {
  const match = /^\s*(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text.replace(/,/g, ''))
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0') || 0)
}

function createDemoSupplierPartnerApi(): SupplierPartnerApi {
  const data: SupplierDemoData = seedSupplierPartner()
  const allRows = (): SupQueueRow[] => [
    ...data.home.queue,
    ...data.requests.rows,
    ...data.orders.rows,
    ...data.catalog.rows,
    ...data.finance.rows,
  ]

  const toggle = (rows: SupQueueRow[]): SupUndoable => {
    for (const r of rows) r.done = true
    return {
      async undo() {
        for (const r of rows) r.done = false
      },
    }
  }

  return {
    mode: 'demo',
    home: async () => clone(data.home),
    requests: async () => clone(data.requests),
    orders: async () => clone(data.orders),
    catalog: async () => clone(data.catalog),
    finance: async () => clone(data.finance),
    delivery: async () => clone(data.delivery),

    async act(rowId) {
      const target = allRows().find((r) => r.id === rowId)
      if (!target) throw new RepositoryError('not_found', `Line ${rowId} was not found.`, { status: 404 })
      if (!target.action) throw new RepositoryError('conflict', 'Nothing is waiting on this line.', { status: 409 })
      if (target.done) throw new RepositoryError('conflict', 'This line has already been actioned.', { status: 409 })
      return toggle([target])
    },

    async sendQuote(draft) {
      const oem = parseHalalas(draft.oem)
      const commercial = parseHalalas(draft.commercial)
      if (oem === null || oem === 0) throw invalid('Write the OEM price as an amount, e.g. 310.00.', 'oem')
      if (commercial === null) throw invalid('Write the commercial price as an amount, e.g. 190.00.', 'commercial')
      if (!draft.warranty.trim()) throw invalid('Write the warranty.', 'warranty')
      const target = data.requests.rows.find((r) => r.id === data.requests.quoteDraft.requestRowId)
      if (!target) throw new RepositoryError('not_found', 'The request was not found.', { status: 404 })
      if (target.done) throw new RepositoryError('conflict', 'This request has already been priced.', { status: 409 })
      const before = target.outcome
      target.outcome = { k: 'sent_oem_commercial', oemHalalas: oem, commercialHalalas: commercial }
      const undo = toggle([target])
      return {
        async undo() {
          await undo.undo()
          target.outcome = before
        },
      }
    },

    async orderFromDistributor() {
      if (data.home.suggestion.done) throw new RepositoryError('conflict', 'The order has already gone to the distributor.', { status: 409 })
      data.home.suggestion.done = true
      return {
        async undo() {
          data.home.suggestion.done = false
        },
      }
    },

    async setAutoReply(key, on) {
      const line = data.requests.autoReply.find((a) => a.key === key)
      if (!line) throw new RepositoryError('not_found', `Auto-reply ${key} was not found.`, { status: 404 })
      const before = line.on
      line.on = on
      return {
        async undo() {
          line.on = before
        },
      }
    },

    async deliverStop(stopId, proof) {
      const stop = data.delivery.stops.find((s) => s.id === stopId)
      if (!stop) throw new RepositoryError('not_found', `Stop ${stopId} was not found.`, { status: 404 })
      if (stop.delivered) throw new RepositoryError('conflict', 'This stop is already delivered.', { status: 409 })
      if (!proof.photo) throw invalid('Take the delivery photo first.', 'photo')
      if (!proof.receiver.trim()) throw invalid('Write the receiver’s name.', 'receiver')
      if (!/^\d{4}$/.test(proof.code.replace(/\s+/g, ''))) throw invalid('Enter the 4-digit receiving code.', 'code')
      stop.delivered = true
      return {
        async undo() {
          stop.delivered = false
        },
      }
    },

    async readPriceFile() {
      return { changed: 212 }
    },
  }
}

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the supplier portal yet.`, { status: 501 })

function createLiveSupplierPartnerApi(): SupplierPartnerApi {
  const refuse = (what: string) => async (): Promise<never> => {
    throw NOT_SERVED(what)
  }
  return {
    mode: 'live',
    home: refuse('the dashboard'),
    requests: refuse('part requests'),
    orders: refuse('orders'),
    catalog: refuse('the catalogue'),
    finance: refuse('invoices and returns'),
    delivery: refuse('the delivery round'),
    act: refuse('line actions'),
    sendQuote: refuse('quotes'),
    orderFromDistributor: refuse('distributor orders'),
    setAutoReply: refuse('auto-reply rules'),
    deliverStop: refuse('proof of delivery'),
    readPriceFile: refuse('price-file import'),
  }
}

export const supplierPartnerApi: SupplierPartnerApi = API_URL ? createLiveSupplierPartnerApi() : createDemoSupplierPartnerApi()
