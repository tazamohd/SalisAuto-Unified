import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A titled card of up to a handful of rows, with a «الكل · View all» link to
 *  the full screen. Every role dashboard below the KPI row uses this instead
 *  of the heavier `DataTable` — these are a glance at what needs attention,
 *  not a worklist with its own pagination.
 *
 *  `title` is caller-translated (the existing call-site convention); `titleEn`
 *  is the English that sits after it in muted, per the design's section
 *  headings «بطاقات نشطة · Active job cards». */
export function MiniList<T>({
  title,
  titleEn,
  viewAllHref,
  rows,
  renderRow,
  emptyLabel,
}: {
  title: string
  titleEn?: string
  viewAllHref: string
  rows: readonly T[]
  renderRow: (row: T) => ReactNode
  emptyLabel: string
}) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
        <SectionTitle title={title} titleEn={rtl ? titleEn : undefined} />
        <Link
          to={viewAllHref}
          className="inline-flex min-h-11 items-center gap-1 rounded px-2 text-sm font-semibold text-link no-underline hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          {t('View All')}
          <Icon name="ArrowUpRight" size={14} className="rtl:-scale-x-100" />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 px-6 py-6 text-sm text-muted">{emptyLabel}</p>
      ) : (
        <ul className="m-0 list-none divide-y divide-border p-0">
          {rows.map((row, index) => (
            <li key={index} className="px-6 py-3 transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none">
              {renderRow(row)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** The design's section heading: Montserrat 20/28, Arabic then «· English»
 *  in muted. `title` is already translated; `titleEn` is shown only when it
 *  differs, so an English session never prints the word twice. */
export function SectionTitle({ title, titleEn, as: Tag = 'h2' }: { title: string; titleEn?: string; as?: 'h2' | 'h3' }) {
  return (
    <Tag className="m-0 min-w-0 truncate font-display text-base font-bold leading-6 text-heading desktop:text-xl desktop:leading-7">
      {title}
      {titleEn && titleEn !== title ? (
        <span lang="en" className="font-ui text-sm font-normal text-muted">
          {' · '}
          {titleEn}
        </span>
      ) : null}
    </Tag>
  )
}

/** A role dashboard's KPI tile — now the design's `KpiCard` (label + English
 *  sub-label, mono value, one context line). The old props are still accepted
 *  so the eleven role dashboards keep their wiring: the gradient orb, its
 *  shadow and the icon tint are gone (master §13: no gradients, no shadows);
 *  an orange icon pair still marks the figure as an attention tile, which is
 *  what the orange pair always meant on these cards. */
export function MetricCard({
  icon,
  iconTint,
  iconColor,
  label,
  labelEn,
  value,
  footer,
  to,
}: {
  icon: string
  iconTint: string
  iconColor: string
  label: string
  labelEn?: string
  value: string
  footer?: ReactNode
  /** Legacy decoration, no longer drawn. */
  orbGradient?: string
  orbIcon?: string
  orbShadow?: string
  orb?: ReactNode
  /** Makes the tile the drill-down link to the list behind the figure. */
  to?: string
}) {
  const attention =
    iconTint === TONES.orange.bg || iconColor === TONES.orange.fg || iconColor === 'var(--salis-orange)'
  return (
    <KpiCard
      icon={icon}
      label={label}
      labelEn={labelEn}
      value={value}
      context={footer}
      tone={attention ? 'attention' : 'default'}
      to={to}
    />
  )
}
