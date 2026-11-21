/* The supplier partner portal's demo store: the parts, orders, workshops and
 * amounts the SUP* artboards draw. Amounts are integer halalas. The live
 * server has no supplier-portal routes yet (`apis-supplier-partner.ts` says so
 * rather than showing these as if they were its answer). */
import type {
  SupAutoReplyKey,
  SupCatalog,
  SupDelivery,
  SupFinance,
  SupHome,
  SupName,
  SupOrders,
  SupQueueRow,
  SupRequests,
} from './rows-supplier-partner'

const n = (name: string, nameAr: string): SupName => ({ name, nameAr })

const WISAM = n('Al-Wisam Workshop', 'ورشة الوسام')
const NUKHBA = n('Al-Nukhba Centre', 'مركز النخبة')
const FAHD = n('Al-Fahd Workshop', 'ورشة الفهد')
const RAYYAN = n('Al-Rayyan Workshop', 'ورشة الريان')
const WISAM_RAWDA = n('Al-Wisam Workshop, Al-Rawda', 'ورشة الوسام الروضة')
const ITQAN = n('Al-Itqan Group', 'مجموعة الإتقان')
const WISAM_AUTO = n('Al-Wisam Auto Workshop', 'ورشة الوسام للسيارات')
const YASER = n('Yaser', 'ياسر')

const PADS = n('Camry rear brake pads 2022', 'فحمات خلفية كامري 2022')
const COMPRESSOR = n('Elantra A/C compressor 2019', 'ضاغط تكييف إلنترا 2019')
const COMPRESSOR_SHORT = n('Elantra A/C compressor', 'ضاغط تكييف إلنترا')
const SHOCKS = n('Yaris front shock absorbers', 'مساعدات أمامية يارس')
const O2 = n('Accent oxygen sensor', 'حساس أكسجين أكسنت')
const LEXUS_FILTER = n('Lexus ES cabin filter', 'فلتر مكيف لكزس ES')

const row = (r: Partial<SupQueueRow> & Pick<SupQueueRow, 'id' | 'titleKind' | 'subtitle'>): SupQueueRow => ({
  workshop: null,
  part: null,
  code: null,
  amountHalalas: null,
  chip: null,
  action: null,
  outcome: null,
  filter: null,
  done: false,
  ...r,
})

export interface SupplierDemoData {
  home: SupHome
  requests: SupRequests
  orders: SupOrders
  catalog: SupCatalog
  finance: SupFinance
  delivery: SupDelivery
}

export function seedSupplierPartner(): SupplierDemoData {
  const home: SupHome = {
    supplier: n('Al-Faisal Parts Est.', 'مؤسسة قطع الفيصل'),
    workshopsBuying: 38,
    counts: { quotes: 7, toConfirm: 3, toDeliverToday: 5, dueHalalas: 4260000 },
    suggestion: { workshops: 3, stock: 8, orderQty: 40, done: false },
    awaitingPrice: 7,
    month: { salesHalalas: 18640000, rfqWinPct: 62, responseMinutes: 11, onTimePct: 96 },
    queue: [
      row({
        id: 'h-1', titleKind: 'workshop_part', workshop: WISAM, part: PADS,
        subtitle: { k: 'vin_due_today', vin: 'JTN...' }, chip: { k: 'rfq' }, action: 'quote',
        outcome: { k: 'price_sent_oem', amountHalalas: 31000 }, filter: 'all',
      }),
      row({
        id: 'h-2', titleKind: 'workshop_part', workshop: NUKHBA, part: COMPRESSOR_SHORT,
        subtitle: { k: 'oem_or_commercial' }, chip: { k: 'rfq' }, action: 'quote',
        outcome: { k: 'two_prices_sent' }, filter: 'all',
      }),
      row({
        id: 'h-3', titleKind: 'code_workshop', code: 'PO-26-0331', workshop: FAHD,
        subtitle: { k: 'oils_5w30_filters' }, amountHalalas: 214000, chip: { k: 'to_confirm' }, action: 'confirm',
        outcome: { k: 'confirmed_delivery_3pm' }, filter: 'po',
      }),
      row({
        id: 'h-4', titleKind: 'code_workshop', code: 'PO-26-0321', workshop: WISAM,
        subtitle: { k: 'abs_before_11' }, amountHalalas: 178000, chip: { k: 'to_deliver' }, action: 'assign_driver',
        outcome: { k: 'driver_assigned', driver: YASER }, filter: 'ship',
      }),
      row({
        id: 'h-5', titleKind: 'return_code_workshop', code: 'RT-26-044', workshop: WISAM,
        subtitle: { k: 'wrong_pads_photo_attached' }, amountHalalas: 42000, chip: { k: 'return' }, action: 'accept',
        outcome: { k: 'accepted_credit_note' },
      }),
    ],
  }

  const requests: SupRequests = {
    counts: { open: 7, urgent: 2, wonToday: 9 },
    autoReply: [
      { key: 'auto_quote_catalog', on: true },
      { key: 'auto_decline_unavailable', on: false },
      { key: 'always_show_commercial', on: true },
    ] satisfies { key: SupAutoReplyKey; on: boolean }[],
    quoteDraft: { requestRowId: 'r-1', part: PADS, oemHalalas: 31000, commercialHalalas: 19000, warrantyMonths: 6 },
    rows: [
      row({
        id: 'r-1', titleKind: 'workshop_part', workshop: WISAM, part: PADS,
        subtitle: { k: 'vin_urgent_others', vin: 'JTNB11HK...', others: 3 }, chip: { k: 'urgent' }, action: 'quote',
        outcome: { k: 'sent_oem_commercial', oemHalalas: 31000, commercialHalalas: 19000 }, filter: 'urg',
      }),
      row({
        id: 'r-2', titleKind: 'workshop_part', workshop: NUKHBA, part: COMPRESSOR,
        subtitle: { k: 'vin_jeddah', vin: 'KMHD...' }, action: 'quote',
        outcome: { k: 'sent_oem', amountHalalas: 238000 },
      }),
      row({
        id: 'r-3', titleKind: 'workshop_part', workshop: RAYYAN, part: SHOCKS,
        subtitle: { k: 'full_set' }, action: 'quote', outcome: { k: 'sent', amountHalalas: 89000 },
      }),
      row({
        id: 'r-4', titleKind: 'workshop_part', workshop: FAHD, part: O2,
        subtitle: { k: 'not_in_stock' }, chip: { k: 'unavailable' }, action: 'decline', outcome: { k: 'workshop_told' },
      }),
      row({
        id: 'r-5', titleKind: 'workshop_part', workshop: WISAM, part: LEXUS_FILTER,
        subtitle: { k: 'won_code', code: 'PO-26-0334' }, amountHalalas: 8500, chip: { k: 'won' }, filter: 'won',
      }),
    ],
  }

  const orders: SupOrders = {
    today: { toDeliver: 5, drivers: [YASER, n('Mansour', 'منصور')], avgDeliveryMinutes: 48 },
    rows: [
      row({
        id: 'o-1', titleKind: 'code_workshop', code: 'PO-26-0331', workshop: FAHD,
        subtitle: { k: 'oils_40_filters_20' }, amountHalalas: 214000, chip: { k: 'new' }, action: 'confirm',
        outcome: { k: 'confirmed' }, filter: 't0',
      }),
      row({
        id: 'o-2', titleKind: 'code_workshop', code: 'PO-26-0334', workshop: WISAM,
        subtitle: { k: 'part', part: LEXUS_FILTER }, amountHalalas: 8500, chip: { k: 'new' }, action: 'confirm',
        outcome: { k: 'confirmed' }, filter: 't0',
      }),
      row({
        id: 'o-3', titleKind: 'code_workshop', code: 'PO-26-0321', workshop: WISAM,
        subtitle: { k: 'abs_driver', driver: YASER }, amountHalalas: 178000, chip: { k: 'in_transit' }, action: 'track',
        outcome: { k: 'arriving', minutes: 12 }, filter: 't1',
      }),
      row({
        id: 'o-4', titleKind: 'code_workshop', code: 'PO-26-0322', workshop: WISAM_RAWDA,
        subtitle: { k: 'oils_60' }, amountHalalas: 168000, chip: { k: 'to_prepare' }, action: 'assign_driver',
        outcome: { k: 'driver_assigned', driver: YASER }, filter: 't1',
      }),
      row({
        id: 'o-5', titleKind: 'code_workshop', code: 'PO-26-0310', workshop: NUKHBA,
        subtitle: { k: 'delivered_oct26' }, amountHalalas: 342000, chip: { k: 'delivered' }, filter: 't2',
      }),
    ],
  }

  const catalog: SupCatalog = {
    counts: { items: 4820, low: 36, out: 12 },
    priceLists: [
      { key: 'general', party: null, discountPct: null, branches: null },
      { key: 'contract', party: WISAM, discountPct: 8, branches: null },
      { key: 'group', party: ITQAN, discountPct: 12, branches: 6 },
    ],
    rows: [
      row({
        id: 'c-1', titleKind: 'part_only', part: n('Camry rear brake pads 2018–2023', 'فحمات خلفية كامري 2018–2023'),
        subtitle: { k: 'sku_oem_count', sku: '04466-06090', count: 24 }, amountHalalas: 31000,
      }),
      row({
        id: 'c-2', titleKind: 'part_only', part: n('Camry rear brake pads · commercial', 'فحمات خلفية كامري · تجاري'),
        subtitle: { k: 'brembo_count', count: 40 }, amountHalalas: 19000,
      }),
      row({
        id: 'c-3', titleKind: 'part_only', part: n('Camry air filter', 'فلتر هواء كامري'),
        subtitle: { k: 'sku_count', sku: '17801-0V020', count: 8 }, amountHalalas: 6500, chip: { k: 'low' },
        action: 'order_distributor', outcome: { k: 'order_sent' }, filter: 'low',
      }),
      row({
        id: 'c-4', titleKind: 'part_only', part: n('5W-30 oil · 4 litres', 'زيت 5W-30 · 4 لتر'),
        subtitle: { k: 'commercial_cans', count: 120 }, amountHalalas: 9800,
      }),
      row({
        id: 'c-5', titleKind: 'part_only', part: O2,
        subtitle: { k: 'out_days', days: 3 }, chip: { k: 'out' }, action: 'notify_available',
        outcome: { k: 'workshops_notified' }, filter: 'out',
      }),
    ],
  }

  const finance: SupFinance = {
    totals: { dueHalalas: 4260000, overdueHalalas: 786000 },
    rows: [
      row({
        id: 'f-1', titleKind: 'workshop_only', workshop: WISAM_AUTO, subtitle: { k: 'invoices_terms', count: 12 },
        amountHalalas: 1842000, chip: { k: 'due_nov1' }, filter: 't0',
      }),
      row({
        id: 'f-2', titleKind: 'workshop_only', workshop: FAHD, subtitle: { k: 'invoices', count: 5 },
        amountHalalas: 786000, chip: { k: 'overdue_days', days: 4 }, action: 'remind',
        outcome: { k: 'reminder_sent' }, filter: 't0',
      }),
      row({
        id: 'f-3', titleKind: 'workshop_only', workshop: ITQAN, subtitle: { k: 'invoices', count: 9 },
        amountHalalas: 1632000, chip: { k: 'due' }, filter: 't0',
      }),
      row({
        id: 'f-4', titleKind: 'code_workshop', code: 'RT-26-044', workshop: WISAM, subtitle: { k: 'wrong_pads_photo' },
        amountHalalas: 42000, chip: { k: 'awaiting_you' }, action: 'accept_credit',
        outcome: { k: 'accepted_credit_issued' }, filter: 't1',
      }),
      row({
        id: 'f-5', titleKind: 'code_workshop', code: 'RT-26-041', workshop: NUKHBA, subtitle: { k: 'damaged_shipping' },
        amountHalalas: 18000, chip: { k: 'accepted' }, filter: 't1',
      }),
      row({
        id: 'f-6', titleKind: 'payment_workshop', workshop: WISAM, subtitle: { k: 'transfer_oct1' },
        amountHalalas: 2130000, chip: { k: 'received' }, filter: 't2',
      }),
    ],
  }

  const delivery: SupDelivery = {
    driver: n('Faisal', 'فيصل'),
    stops: [
      { id: 's-1', code: 'PO-26-0336', place: n('Al-Wisam Workshop · Al-Olaya', 'ورشة الوسام · العليا'), detail: 'pads_before_1pm', distanceKm: '2.1', delivered: false },
      { id: 's-2', code: 'PO-26-0331', place: n('Al-Khaleej Centre · Al-Malaz', 'مركز الخليج · الملز'), detail: 'oil_filter_12', distanceKm: '6.4', delivered: false },
      { id: 's-3', code: 'PO-26-0329', place: n('Al-Amana Workshop · Al-Sulay', 'ورشة الأمانة · السلي'), detail: 'battery_cod', distanceKm: '11', delivered: false },
    ],
  }

  return { home, requests, orders, catalog, finance, delivery }
}
