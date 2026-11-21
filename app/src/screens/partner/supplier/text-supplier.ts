/** Words for the supplier portal's codes.
 *
 *  Rows carry codes (`{ k: 'rfq' }`, `'order_distributor'`); this turns each
 *  into the reader's language. Every label is a literal passed to `t`, one per
 *  case, so the Arabic-completeness gate checks each of them. */
import { useMemo } from 'react'
import { formatHalalas } from '@/components/ui/Money'
import type { StatusTone } from '@/components/ui/StatusChip'
import type {
  SupActionKey,
  SupAutoReplyKey,
  SupChip,
  SupDeliveryWindow,
  SupName,
  SupOutcome,
  SupPriceListRow,
  SupQueueRow,
  SupStopDetail,
  SupSubtitle,
} from '@/data/repository/rows-supplier-partner'
import { fill } from '@/screens/control-room/text'
import { usePreferences } from '@/providers/PreferencesProvider'

const money = (halalas: number) => formatHalalas(halalas, { bare: true })

/** `42,600.00` → `42,600`, for a headline figure the design draws whole. */
export const wholeRiyals = (halalas: number) => money(halalas).replace(/\.00$/, '')

export function useSupText() {
  const { t, rtl } = usePreferences()

  return useMemo(() => {
    const name = (n: SupName | null): string => (n ? (rtl ? n.nameAr || n.name : n.name) : '')

    const chip = (c: SupChip): { label: string; tone: StatusTone } => {
      switch (c.k) {
        case 'rfq':
          return { label: t('Price request'), tone: 'done' }
        case 'to_confirm':
          return { label: t('To confirm'), tone: 'attention' }
        case 'to_deliver':
          return { label: t('To deliver'), tone: 'progress' }
        case 'return':
          return { label: t('Return'), tone: 'neutral' }
        case 'urgent':
          return { label: t('Urgent'), tone: 'hot' }
        case 'unavailable':
          return { label: t('Unavailable'), tone: 'neutral' }
        case 'won':
          return { label: t('Won'), tone: 'progress' }
        case 'new':
          return { label: t('New order'), tone: 'attention' }
        case 'in_transit':
          return { label: t('On the way'), tone: 'done' }
        case 'to_prepare':
          return { label: t('To prepare'), tone: 'progress' }
        case 'delivered':
          return { label: t('Delivered to the workshop'), tone: 'neutral' }
        case 'low':
          return { label: t('Low stock'), tone: 'attention' }
        case 'out':
          return { label: t('Out of stock'), tone: 'hot' }
        case 'due':
          return { label: t('Payment due'), tone: 'attention' }
        case 'due_nov1':
          return { label: t('Due 1 November'), tone: 'attention' }
        case 'overdue_days':
          return { label: fill(t('Overdue {days} days'), { days: c.days }), tone: 'hot' }
        case 'awaiting_you':
          return { label: t('Waiting on you'), tone: 'attention' }
        case 'accepted':
          return { label: t('Return accepted'), tone: 'neutral' }
        case 'received':
          return { label: t('Payment received'), tone: 'neutral' }
      }
    }

    const action = (key: SupActionKey): string => {
      switch (key) {
        case 'quote':
          return t('Price it')
        case 'confirm':
          return t('Confirm the order')
        case 'assign_driver':
          return t('Assign the driver')
        case 'accept':
          return t('Accept the return')
        case 'decline':
          return t('Decline politely')
        case 'track':
          return t('Track the driver')
        case 'order_distributor':
          return t('Order from the distributor')
        case 'notify_available':
          return t('Alert when back in stock')
        case 'remind':
          return t('Send a reminder')
        case 'accept_credit':
          return t('Accept and issue a credit note')
      }
    }

    const subtitle = (s: SupSubtitle): string => {
      switch (s.k) {
        case 'vin_due_today':
          return fill(t('VIN {vin} · needed today before 1 PM'), { vin: s.vin })
        case 'oem_or_commercial':
          return t('OEM or commercial')
        case 'oils_5w30_filters':
          return t('Oil 5W-30 × 40 litres + filters × 20')
        case 'abs_before_11':
          return t('ABS sensor + filters · before 11 AM')
        case 'wrong_pads_photo_attached':
          return t('Wrong brake pads · photo attached')
        case 'vin_urgent_others':
          return fill(t('{vin} · urgent before 1 PM · {count} other suppliers'), { vin: s.vin, count: s.others })
        case 'vin_jeddah':
          return fill(t('{vin} · Jeddah'), { vin: s.vin })
        case 'full_set':
          return t('Full set')
        case 'not_in_stock':
          return t('Not in stock with you')
        case 'won_code':
          return fill(t('Won · {code}'), { code: s.code })
        case 'oils_40_filters_20':
          return t('Oil × 40 litres + filters × 20')
        case 'part':
          return name(s.part)
        case 'abs_driver':
          return fill(t('ABS sensor + filters · driver {driver}'), { driver: name(s.driver) })
        case 'oils_60':
          return t('Oil × 60 litres')
        case 'delivered_oct26':
          return t('Delivered 26 October · receiver signature and photo')
        case 'sku_oem_count':
          return fill(t('{sku} · OEM · {count} pieces'), { sku: s.sku, count: s.count })
        case 'brembo_count':
          return fill(t('Brembo · {count} pieces'), { count: s.count })
        case 'sku_count':
          return fill(t('{sku} · {count} pieces'), { sku: s.sku, count: s.count })
        case 'commercial_cans':
          return fill(t('Commercial · {count} cans'), { count: s.count })
        case 'out_days':
          return fill(t('Out of stock for {days} days'), { days: s.days })
        case 'invoices_terms':
          return fill(t('{count} invoices · 30-day credit'), { count: s.count })
        case 'invoices':
          return fill(t('{count} invoices'), { count: s.count })
        case 'wrong_pads_photo':
          return t('Wrong brake pads · photo')
        case 'damaged_shipping':
          return t('Damaged in shipping')
        case 'transfer_oct1':
          return t('1 October · bank transfer')
      }
    }

    const outcome = (o: SupOutcome): string => {
      switch (o.k) {
        case 'price_sent_oem':
          return fill(t('Price sent {amount} · OEM'), { amount: money(o.amountHalalas) })
        case 'two_prices_sent':
          return t('Two prices sent')
        case 'confirmed_delivery_3pm':
          return t('Confirmed · delivery 3 PM')
        case 'driver_assigned':
          return fill(t('Driver assigned: {driver}'), { driver: name(o.driver) })
        case 'accepted_credit_note':
          return t('Accepted · credit note')
        case 'sent_oem_commercial':
          return fill(t('Sent {oem} OEM · {commercial} commercial'), {
            oem: money(o.oemHalalas),
            commercial: money(o.commercialHalalas),
          })
        case 'sent_oem':
          return fill(t('Sent {amount} OEM'), { amount: money(o.amountHalalas) })
        case 'sent':
          return fill(t('Sent {amount}'), { amount: money(o.amountHalalas) })
        case 'workshop_told':
          return t('Workshop notified')
        case 'confirmed':
          return t('Order confirmed')
        case 'arriving':
          return fill(t('Arriving in {minutes} min'), { minutes: o.minutes })
        case 'order_sent':
          return t('Order sent to the distributor')
        case 'workshops_notified':
          return t('Workshops will be alerted')
        case 'reminder_sent':
          return t('Reminder sent')
        case 'accepted_credit_issued':
          return t('Accepted · credit note issued')
      }
    }

    const title = (row: SupQueueRow): string => {
      const workshop = name(row.workshop)
      const code = row.code ?? ''
      switch (row.titleKind) {
        case 'workshop_part':
          return `${workshop} · ${name(row.part)}`
        case 'code_workshop':
          return `${code} · ${workshop}`
        case 'return_code_workshop':
          return fill(t('Return {code} · {workshop}'), { code, workshop })
        case 'payment_workshop':
          return fill(t('{workshop} payment'), { workshop })
        case 'workshop_only':
          return workshop
        case 'part_only':
          return name(row.part)
      }
    }

    const autoReply = (key: SupAutoReplyKey): { label: string; note: string } => {
      switch (key) {
        case 'auto_quote_catalog':
          return { label: t('Price automatically from the catalogue'), note: t('For parts in stock') }
        case 'auto_decline_unavailable':
          return { label: t('Decline automatically when unavailable'), note: '' }
        case 'always_show_commercial':
          return { label: t('Always show the commercial alternative'), note: '' }
      }
    }

    const deliveryWindow = (w: SupDeliveryWindow): string => {
      switch (w) {
        case 'two_hours':
          return t('Within two hours')
        case 'today':
          return t('Today')
        case 'tomorrow':
          return t('Tomorrow')
      }
    }

    const stopDetail = (code: string, d: SupStopDetail): string => {
      switch (d) {
        case 'pads_before_1pm':
          return `${code} · ${t('Rear brake pads × 1 · needed before 1 PM')}`
        case 'oil_filter_12':
          return `${code} · ${t('Oil filter × 12')}`
        case 'battery_cod':
          return `${code} · ${t('Battery 70A × 2 · collect on delivery')}`
      }
    }

    const priceList = (p: SupPriceListRow): { label: string; value: string } => {
      switch (p.key) {
        case 'general':
          return { label: t('General price'), value: t('All workshops') }
        case 'contract':
          return { label: name(p.party), value: fill(t('−{pct}% · contract'), { pct: p.discountPct ?? 0 }) }
        case 'group':
          return { label: name(p.party), value: fill(t('−{pct}% · {count} branches'), { pct: p.discountPct ?? 0, count: p.branches ?? 0 }) }
      }
    }

    return { name, chip, action, subtitle, outcome, title, autoReply, deliveryWindow, stopDetail, priceList }
  }, [t, rtl])
}
