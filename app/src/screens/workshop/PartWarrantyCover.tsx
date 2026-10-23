import { Badge } from '@/components/ui/Badge'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { PartWarrantyRow } from '@/data/repository'

/** Where a part warranty stands today. The end date is inclusive — the
 *  server stores `warranty_end` as the last covered calendar day
 *  (`drizzle/0104`) — and the last 30 days read as `expiring`, so a customer
 *  can be told before the cover lapses rather than after. */
export type PartWarrantyCover = 'active' | 'expiring' | 'expired' | 'not_started'

const SOON_DAYS = 30

/** Today as the device's own calendar date, `YYYY-MM-DD`. */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function coverOf(start: string, end: string, today: string = localToday()): PartWarrantyCover {
  if (today < start) return 'not_started'
  if (today > end) return 'expired'
  const daysLeft = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
  return daysLeft <= SOON_DAYS ? 'expiring' : 'active'
}

const COVER_LABEL: Record<PartWarrantyCover, string> = {
  active: 'Under warranty',
  expiring: 'Warranty ending soon',
  expired: 'Warranty expired',
  not_started: 'Warranty not started',
}

/* Blue for cover in force, orange for cover running out, neutral once it has
 * gone — the brand's two hues and nothing else. */
const COVER_PALETTE: Record<PartWarrantyCover, readonly [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  expiring: ['var(--tint-orange)', 'var(--salis-orange)'],
  expired: ['var(--tint-neutral)', 'var(--text-muted)'],
  not_started: ['var(--tint-navy)', 'var(--text-muted)'],
}

export function PartWarrantyCoverBadge({ start, end }: { start: string; end: string }) {
  const { t } = usePreferences()
  const cover = coverOf(start, end)
  const [background, color] = COVER_PALETTE[cover]
  return (
    <Badge background={background} color={color}>
      {t(COVER_LABEL[cover])}
    </Badge>
  )
}

/** "Part warranty until 19 Oct 2027 · Labour until 19 Nov 2026". */
export function PartWarrantyExpiry({ row }: { row: Pick<PartWarrantyRow, 'warrantyEnd' | 'labourWarrantyEnd'> }) {
  const { t, language } = usePreferences()
  return (
    <span className="text-[12px] text-muted">
      {`${t('Warranty until')} `}
      <span dir="ltr">{formatDate(row.warrantyEnd, language)}</span>
      {row.labourWarrantyEnd ? (
        <>
          {` · ${t('Labour warranty until')} `}
          <span dir="ltr">{formatDate(row.labourWarrantyEnd, language)}</span>
        </>
      ) : null}
    </span>
  )
}
