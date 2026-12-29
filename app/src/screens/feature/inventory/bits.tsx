import { type ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part } from './part-row'

/* ──────────────────────────────────────────────────────────────── small parts */

/** Stock level against the part's own reorder point, as a status chip
 *  (MASTER §2): out of stock and low stock are attention, in stock is in hand. */
export function StockBadge({ part }: { part: Part }) {
  const { t } = usePreferences()
  if (part.stock <= 0) return <StatusChip tone="attention">{t('Out of Stock')}</StatusChip>
  return part.stock <= part.reorder ? (
    <StatusChip tone="attention">{t('Low Stock')}</StatusChip>
  ) : (
    <StatusChip tone="progress">{t('In Stock')}</StatusChip>
  )
}

/** Said beside a sell price that is below what the part cost. It warns and
 *  never blocks. Render it only for a role that may see cost: the sentence
 *  itself says something about the cost. */
export function BelowCostWarning() {
  const { t } = usePreferences()
  return (
    <p role="status" className="m-0 flex items-start gap-1.5 text-[12.5px] font-medium text-salis-orange-ink">
      <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
      {t('This sell price is below the cost.')}
    </p>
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
