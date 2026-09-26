/** Pieces the procurement read-model screens share (BLK-013 wave 2, pack AB):
 *  Purchase-Agent Tasks, Delivery, Tracking, Price Compare and Reports, Parts
 *  Availability and Automated Reordering.
 *
 *  Every one of those screens reads a server aggregate through
 *  `procurementInsights` (`data/repository.ts`), which is `null` on a build
 *  with no API — there is no fixture behind it, because a task list, a lead
 *  time or a delivery schedule invented locally would be the fabrication the
 *  seam refuses. `LiveOnlyNotice` is what those screens say instead.
 *
 *  Status colours follow the brand rule (no green or red): blue for in-flight
 *  and neutral, orange for anything that wants attention, grey for done. */
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { PurchaseOrderRow } from '@/data/repository'

/** Shown when the build has no API: the figures on this screen are computed by
 *  the server from recorded documents, and nothing stands in for them here. */
export function LiveOnlyNotice({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <p className="m-0 flex flex-wrap items-center gap-1.5 text-[13px] text-body">
        <Icon name="Info" size={15} className="flex-shrink-0 text-salis-blue" />
        {t('These figures are computed by the server from recorded documents, so this build shows none of them. Connect the API to read:')}{' '}
        <EndpointRef value={endpoint} />
      </p>
    </Card>
  )
}

/** One sentence stating where a screen's figures come from, or what it
 *  deliberately does not show. */
export function SourceNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <p className="m-0 min-w-0 text-[13px] text-muted">{children}</p>
    </div>
  )
}

/** Integer halalas from the wire, divided once, here, for display. */
export function Halalas({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-muted">—</span>
  return <Money sar={value / 100} />
}

/** A recorded date or a dash — never a placeholder date. */
export function DateCell({ value }: { value: string | null | undefined }) {
  const { language } = usePreferences()
  if (!value) return <span className="text-muted">—</span>
  return <span dir="ltr">{formatDate(value, language)}</span>
}

export function OverdueBadge() {
  const { t } = usePreferences()
  return (
    <Badge background="var(--tint-orange)" color="var(--salis-orange)">
      {t('Overdue')}
    </Badge>
  )
}

const PO_STATUS: Record<PurchaseOrderRow['status'], { label: string; bg: string; fg: string }> = {
  draft: { label: 'Draft', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  approved: { label: 'Approved', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  sent: { label: 'Sent', bg: 'var(--tint-bright)', fg: 'var(--salis-blue-bright)' },
  receiving: { label: 'Receiving', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
  received: { label: 'Received', bg: 'var(--tint-navy)', fg: 'var(--salis-navy)' },
  closed: { label: 'Closed', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
}

export function PoStatusBadge({ status }: { status: PurchaseOrderRow['status'] }) {
  const { t } = usePreferences()
  const entry = PO_STATUS[status] ?? { label: status, bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }
  return (
    <Badge background={entry.bg} color={entry.fg}>
      {t(entry.label)}
    </Badge>
  )
}

/** Minutes from the wire as days with one decimal — the one division, here. */
export function daysFromMinutes(minutes: number | null | undefined): string {
  if (minutes == null) return '—'
  return (minutes / 1440).toFixed(1)
}
