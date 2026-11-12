import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { useOnline } from '@/components/ui/OfflineBanner'
import { EmptyState, PermissionDenied, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import {
  type WorkshopDeliveryView,
  type WorkshopSupplierInvoiceView,
  type WorkshopSupplierOfferView,
} from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The supplier's name as the workshop keeps it, in the session's language. */
export function useSupplierName() {
  const { rtl } = usePreferences()
  return (row: { supplierName: string; supplierNameAr: string | null }) =>
    rtl && row.supplierNameAr ? row.supplierNameAr : row.supplierName
}

export function useWhen() {
  const { language } = usePreferences()
  return (iso: string | null | undefined) => (iso ? formatDate(iso, language, DATE_TIME) : '—')
}

export function useDay() {
  const { language } = usePreferences()
  return (iso: string | null | undefined) => (iso ? formatDate(iso, language) : '—')
}

/* ---------------------------------------------------------------- vocabulary */

/** The portal stores `oem | aftermarket | used`; the workshop's counter says
 *  «original» and «commercial». */
export const CONDITION_LABEL: Record<WorkshopSupplierOfferView['condition'], string> = {
  oem: 'Original',
  aftermarket: 'Commercial',
  used: 'Used',
}

export const WINDOW_LABEL: Record<'2h' | 'today' | 'tomorrow', string> = {
  '2h': 'Within 2 hours',
  today: 'Today',
  tomorrow: 'Tomorrow',
}

/** Hours to compare lead times by: the shorter the window, the lower. */
export const WINDOW_RANK: Record<'2h' | 'today' | 'tomorrow', number> = { '2h': 1, today: 2, tomorrow: 3 }

export const OFFER_STATUS: Record<WorkshopSupplierOfferView['status'], { label: string; tone: StatusTone }> = {
  sent: { label: 'Open', tone: 'progress' },
  accepted: { label: 'Accepted', tone: 'done' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
  declined: { label: 'Declined', tone: 'attention' },
}

export const STAGE: Record<WorkshopDeliveryView['stage'], { label: string; tone: StatusTone }> = {
  awaiting: { label: 'Awaiting supplier', tone: 'neutral' },
  confirmed: { label: 'Confirmed', tone: 'progress' },
  on_the_road: { label: 'On the road', tone: 'progress' },
  delivered: { label: 'Delivered', tone: 'done' },
  declined: { label: 'Declined by supplier', tone: 'attention' },
}

export const MATCH: Record<WorkshopSupplierInvoiceView['match'], { label: string; tone: StatusTone }> = {
  matched: { label: 'Matches receipt', tone: 'done' },
  billed_over_received: { label: 'Billed above received', tone: 'attention' },
  billed_under_received: { label: 'Billed below received', tone: 'attention' },
  not_received: { label: 'Nothing received yet', tone: 'neutral' },
}

export const INVOICE_STATUS: Record<WorkshopSupplierInvoiceView['status'], { label: string; tone: StatusTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  issued: { label: 'Unpaid', tone: 'progress' },
  partially_paid: { label: 'Part paid', tone: 'progress' },
  paid: { label: 'Paid', tone: 'done' },
  void: { label: 'Void', tone: 'neutral' },
}

export const METHOD_LABEL: Record<string, string> = {
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  mada: 'Mada',
  cheque: 'Cheque',
}

export function StageChip({ stage }: { stage: WorkshopDeliveryView['stage'] }) {
  const { t } = usePreferences()
  return <StatusChip tone={STAGE[stage].tone}>{t(STAGE[stage].label)}</StatusChip>
}

/* ------------------------------------------------------------------ states */

/** Why a read failed, in words a person can act on: a hint about the
 *  connection when the device is offline, else the server's own message. The
 *  screen draws its own loading and error cards. */
export function useFailureText() {
  const { t } = usePreferences()
  const online = useOnline()
  return (error: unknown): string => {
    if (!online) return t('You are offline. Reconnect to load this screen.')
    return error instanceof Error ? error.message : t('Something went wrong. Try again.')
  }
}

/** The states that come before any request: no live API, no permission, and
 *  offline (a notice above the content so rows are not mistaken for live
 *  ones). */
export function AccessGate({ api, allowed, children }: { api: unknown; allowed: boolean; children: ReactNode }) {
  const { t } = usePreferences()
  const online = useOnline()
  if (!allowed) {
    return (
      <Card padded>
        <PermissionDenied
          title={t('Permission Denied')}
          description={t('Your role cannot open this screen. Ask the owner or the procurement lead.')}
        />
      </Card>
    )
  }
  if (!api) {
    return (
      <Card padded>
        <EmptyState
          icon="WifiOff"
          title={t('Needs a live connection')}
          description={t('Supplier answers come from other organisations, so this screen reads them from the server only.')}
        />
      </Card>
    )
  }
  return (
    <>
      {online ? null : <ReadOnlyNotice message={t('You are offline. What you see may be out of date.')} />}
      {children}
    </>
  )
}
