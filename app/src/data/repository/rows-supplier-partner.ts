/* The supplier partner portal's row shapes — «لوحة المورد» and its five
 * boards (SUPHome · SUPRequests · SUPOrders · SUPCatalog · SUPFinance ·
 * SUPDelivery). The same split the Control Room uses: rows carry codes and
 * structured facts, `screens/partner/supplier/text-supplier.ts` turns each
 * code into the reader's language, and money is integer halalas throughout. */

/** A record's own name in both languages; the text module picks by `rtl`. */
export interface SupName {
  name: string
  nameAr: string | null
}

/** The chip a queue line carries. Codes, not words: the words live in the
 *  text module so the Arabic gate sees every literal. */
export type SupChip =
  | { k: 'rfq' }
  | { k: 'to_confirm' }
  | { k: 'to_deliver' }
  | { k: 'return' }
  | { k: 'urgent' }
  | { k: 'unavailable' }
  | { k: 'won' }
  | { k: 'new' }
  | { k: 'in_transit' }
  | { k: 'to_prepare' }
  | { k: 'delivered' }
  | { k: 'low' }
  | { k: 'out' }
  | { k: 'due' }
  | { k: 'due_nov1' }
  | { k: 'overdue_days'; days: number }
  | { k: 'awaiting_you' }
  | { k: 'accepted' }
  | { k: 'received' }

/** The one action a line offers. */
export type SupActionKey =
  | 'quote'
  | 'confirm'
  | 'assign_driver'
  | 'accept'
  | 'decline'
  | 'track'
  | 'order_distributor'
  | 'notify_available'
  | 'remind'
  | 'accept_credit'

/** The muted line under a row's title, as a code plus its facts. One case per
 *  design line, so every sentence is a literal in the text module. */
export type SupSubtitle =
  | { k: 'vin_due_today'; vin: string }
  | { k: 'oem_or_commercial' }
  | { k: 'oils_5w30_filters' }
  | { k: 'abs_before_11' }
  | { k: 'wrong_pads_photo_attached' }
  | { k: 'vin_urgent_others'; vin: string; others: number }
  | { k: 'vin_jeddah'; vin: string }
  | { k: 'full_set' }
  | { k: 'not_in_stock' }
  | { k: 'won_code'; code: string }
  | { k: 'oils_40_filters_20' }
  | { k: 'part'; part: SupName }
  | { k: 'abs_driver'; driver: SupName }
  | { k: 'oils_60' }
  | { k: 'delivered_oct26' }
  | { k: 'sku_oem_count'; sku: string; count: number }
  | { k: 'brembo_count'; count: number }
  | { k: 'sku_count'; sku: string; count: number }
  | { k: 'commercial_cans'; count: number }
  | { k: 'out_days'; days: number }
  | { k: 'invoices_terms'; count: number }
  | { k: 'invoices'; count: number }
  | { k: 'wrong_pads_photo' }
  | { k: 'damaged_shipping' }
  | { k: 'transfer_oct1' }

/** What the line turns into once its action is taken. */
export type SupOutcome =
  | { k: 'price_sent_oem'; amountHalalas: number }
  | { k: 'two_prices_sent' }
  | { k: 'confirmed_delivery_3pm' }
  | { k: 'driver_assigned'; driver: SupName }
  | { k: 'accepted_credit_note' }
  | { k: 'sent_oem_commercial'; oemHalalas: number; commercialHalalas: number }
  | { k: 'sent_oem'; amountHalalas: number }
  | { k: 'sent'; amountHalalas: number }
  | { k: 'workshop_told' }
  | { k: 'confirmed' }
  | { k: 'arriving'; minutes: number }
  | { k: 'order_sent' }
  | { k: 'workshops_notified' }
  | { k: 'reminder_sent' }
  | { k: 'accepted_credit_issued' }

/** How a row's title is assembled from its facts. */
export type SupTitleKind =
  | 'workshop_part'
  | 'code_workshop'
  | 'return_code_workshop'
  | 'payment_workshop'
  | 'workshop_only'
  | 'part_only'

/** One line of a supplier board: title facts, a chip, an optional figure, and
 *  its one action — which becomes `outcome` in place once taken. */
export interface SupQueueRow {
  id: string
  titleKind: SupTitleKind
  workshop: SupName | null
  part: SupName | null
  /** A PO or RT number, pinned LTR by the screen. */
  code: string | null
  subtitle: SupSubtitle
  amountHalalas: number | null
  chip: SupChip | null
  action: SupActionKey | null
  /** What the line shows once `done`. */
  outcome: SupOutcome | null
  /** The board's filter or tab the row answers to; null shows under
   *  «all» only. */
  filter: string | null
  /** Set by the client once the action is taken; Undo clears it. */
  done: boolean
}

/* ── SUPHome ── */

export type SupHomeFilterKey = 'all' | 'po' | 'ship' | 'due'

export interface SupHome {
  supplier: SupName
  workshopsBuying: number
  counts: { quotes: number; toConfirm: number; toDeliverToday: number; dueHalalas: number }
  suggestion: { workshops: number; stock: number; orderQty: number; done: boolean }
  queue: SupQueueRow[]
  month: { salesHalalas: number; rfqWinPct: number; responseMinutes: number; onTimePct: number }
  /** Requests awaiting a price, for the shortcut's caption. */
  awaitingPrice: number
}

/* ── SUPRequests ── */

export type SupAutoReplyKey = 'auto_quote_catalog' | 'auto_decline_unavailable' | 'always_show_commercial'

export interface SupRequests {
  counts: { open: number; urgent: number; wonToday: number }
  rows: SupQueueRow[]
  autoReply: { key: SupAutoReplyKey; on: boolean }[]
  /** What the manual-quote drawer opens prefilled with, and the request row
   *  that sending it answers. */
  quoteDraft: {
    requestRowId: string
    part: SupName
    oemHalalas: number
    commercialHalalas: number
    warrantyMonths: number
  }
}

export type SupDeliveryWindow = 'two_hours' | 'today' | 'tomorrow'

export interface SupQuoteDraft {
  /** As typed, e.g. "310.00". */
  oem: string
  commercial: string
  delivery: SupDeliveryWindow
  warranty: string
}

/* ── SUPOrders ── */

export interface SupOrders {
  rows: SupQueueRow[]
  today: { toDeliver: number; drivers: SupName[]; avgDeliveryMinutes: number }
}

/* ── SUPCatalog ── */

export interface SupPriceListRow {
  key: 'general' | 'contract' | 'group'
  /** The workshop or group the list is for; null for the general list. */
  party: SupName | null
  discountPct: number | null
  branches: number | null
}

export interface SupCatalog {
  counts: { items: number; low: number; out: number }
  rows: SupQueueRow[]
  priceLists: SupPriceListRow[]
}

/* ── SUPFinance ── */

export interface SupFinance {
  rows: SupQueueRow[]
  totals: { dueHalalas: number; overdueHalalas: number }
}

/* ── SUPDelivery ── */

export type SupStopDetail = 'pads_before_1pm' | 'oil_filter_12' | 'battery_cod'

export interface SupDeliveryStop {
  id: string
  code: string
  place: SupName
  detail: SupStopDetail
  /** Already formatted distance figure, e.g. "2.1". */
  distanceKm: string
  delivered: boolean
}

export interface SupDelivery {
  driver: SupName
  stops: SupDeliveryStop[]
}

/* ── writes ── */

export interface SupUndoable {
  undo: () => Promise<void>
}
