import { type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part } from './part-row'

/* ──────────────────────────────────────────────────────────────── small parts */

/** Stock level against the part's own reorder point. */
export function StockBadge({ part }: { part: Part }) {
  const { t } = usePreferences()
  if (part.stock <= 0) {
    return (
      <Badge background="rgba(249,115,22,.16)" color="var(--salis-orange-ink)">
        {t('Out of Stock')}
      </Badge>
    )
  }
  return part.stock <= part.reorder ? (
    <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
      {t('Low Stock')}
    </Badge>
  ) : (
    <Badge background="var(--tint-blue)" color="var(--salis-blue)">
      {t('In Stock')}
    </Badge>
  )
}

/** A quantity. Always LTR and monospaced — Arabic must not reorder its digits —
 *  and `null` renders as "not recorded" rather than as a zero nobody wrote. */
export function Qty({ value, muted }: { value: number | null; muted?: boolean }) {
  if (value === null) return <Unknown />
  return (
    <span
      className={muted ? 'font-mono text-[13px] text-muted' : 'font-mono text-[13px]'}
      dir="ltr"
    >
      {value}
    </span>
  )
}

export function Figure({
  label,
  value,
  tone,
}: {
  label: string
  value: number | null
  tone?: 'blue'
}) {
  const { t } = usePreferences()
  return (
    <span className="flex flex-col">
      <span className="text-[11px] text-muted">{t(label)}</span>
      <span
        className={
          tone === 'blue'
            ? 'font-mono text-sm font-semibold text-salis-blue'
            : 'font-mono text-sm font-semibold text-heading'
        }
        dir="ltr"
      >
        {value === null ? '—' : value}
      </span>
    </span>
  )
}

/** A value this dataset does not carry. Distinct from zero on purpose. */
export function Unknown(): ReactNode {
  const { t } = usePreferences()
  return (
    <span className="text-[13px] text-muted" title={t('Not recorded in this dataset')}>
      —
    </span>
  )
}

export function DateCell({ value }: { value: string }) {
  const parsed = new Date(value)
  const text = Number.isNaN(parsed.getTime()) ? value : parsed.toISOString().slice(0, 16).replace('T', ' ')
  return (
    <span className="font-mono text-[13px] text-muted" dir="ltr">
      {text}
    </span>
  )
}
