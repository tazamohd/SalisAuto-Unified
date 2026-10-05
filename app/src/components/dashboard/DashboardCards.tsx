import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A titled card of up to a handful of rows, with a "View All" link to the
 *  full screen. Every role dashboard below the KPI row uses this instead of
 *  the heavier `DataTable` — these are a glance at what needs attention, not
 *  a worklist with its own pagination. */
export function MiniList<T>({
  title,
  viewAllHref,
  rows,
  renderRow,
  emptyLabel,
}: {
  title: string
  viewAllHref: string
  rows: readonly T[]
  renderRow: (row: T) => React.ReactNode
  emptyLabel: string
}) {
  const { t } = usePreferences()
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h3 className="text-sm font-bold text-heading">{title}</h3>
        <Link
          to={viewAllHref}
          className="inline-flex items-center gap-1 font-action text-[13px] font-medium text-salis-blue no-underline hover:no-underline"
        >
          {t('View All')}
          <Icon name="ArrowUpRight" size={14} />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row, index) => (
            <li key={index} className="px-5 py-3">
              {renderRow(row)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function MetricCard({
  icon,
  iconTint,
  iconColor,
  label,
  value,
  footer,
  orbGradient,
  orbIcon,
  orbShadow,
  orb,
  progress,
}: {
  icon: string
  iconTint: string
  iconColor: string
  label: string
  value: string
  footer?: React.ReactNode
  orbGradient?: string
  orbIcon?: string
  orbShadow?: string
  /** Custom right-hand visual, when the standard gradient orb doesn't fit. */
  orb?: React.ReactNode
  /** 0–1; renders the thin progress rail under the card. */
  progress?: number
}) {
  return (
    <Card className="p-6 transition-all duration-200 hover:border-salis-blue/[.3] hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center gap-2">
            <span
              className="flex rounded-lg p-2"
              style={{ background: iconTint, color: iconColor }}
            >
              <Icon name={icon} size={20} />
            </span>
            <span className="text-sm font-medium text-muted">{label}</span>
          </div>
          <div>
            <h2 className="font-display text-3xl font-black text-heading">{value}</h2>
            {footer}
          </div>
        </div>
        {orb ??
          (orbGradient ? (
            <div
              className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: orbGradient, boxShadow: `0 10px 15px -3px ${orbShadow}` }}
            >
              <Icon name={orbIcon ?? 'Activity'} size={28} />
            </div>
          ) : null)}
      </div>
      {progress !== undefined ? (
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-tint-blue">
          <div
            className="h-full rounded-full bg-salis-gradient-r"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      ) : null}
    </Card>
  )
}
