import { type ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Tabs, TabList, Tab } from '@/components/ui/Tabs'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Composition kit for the product's feature screens.
 *
 *  The 211 screens that exist in the feature map but have no `.dc.html` design
 *  share one shape, visible across their reference screenshots:
 *
 *    header (icon tile · title · subtitle · action)
 *    [scope selector]
 *    [tab bar]
 *    stat row — the lead figure blue-tinted, attention figures orange-tinted
 *    panels — table, list, or empty state
 *
 *  Restyled to the Workshop Flow master: no gradients and no shadows (§13),
 *  Montserrat 34/40/700 titles, mono KPI values, 12px radius cards. Width,
 *  outer padding and the 24px section gap come from the app shell.
 *
 *  Building that shape once keeps 211 screens consistent with each other and
 *  with the designed screens, instead of 211 separate interpretations. */

export function FeatureHeader({
  icon,
  title,
  subtitle,
  actions,
  badge,
}: {
  icon: string
  title: string
  subtitle?: string
  actions?: ReactNode
  /** A pill beside the title — the Live/Demo badge on the dashboards. */
  badge?: ReactNode
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            'flex flex-shrink-0 rounded-lg bg-blue-tint text-blue-ink',
            isMobile ? 'p-2.5' : 'p-3'
          )}
        >
          <Icon name={icon} size={isMobile ? 20 : 24} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className={cn(
                'm-0 font-display font-bold text-heading',
                isMobile ? 'text-2xl leading-8' : 'text-[34px] leading-[40px]'
              )}
            >
              {t(title)}
            </h1>
            {badge}
          </div>
          {subtitle ? (
            <p className={cn('m-0 text-muted', isMobile ? 'text-sm' : 'mt-1 text-[15px] leading-6')}>{t(subtitle)}</p>
          ) : null}
        </div>
      </div>
      {actions ? <div className="flex flex-shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

/** Pill tab bar built on the Tabs primitive. Controlled when `value`/`onChange`
 *  are passed, otherwise it keeps its own state. */
export function TabBar({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly { id: string; label: string; icon?: string }[]
  value?: string
  onChange?: (id: string) => void
}) {
  const { t } = usePreferences()
  return (
    <Tabs defaultTab={tabs[0]?.id} value={value} onChange={onChange} variant="pill">
      <TabList label="Section tabs">
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id}>
            {tab.icon ? <Icon name={tab.icon} size={15} /> : null}
            <span>{t(tab.label)}</span>
          </Tab>
        ))}
      </TabList>
    </Tabs>
  )
}

export interface Stat {
  label: string
  value: string | number
  /** Small line under the value, e.g. "Requires attention". */
  caption?: string
  /** The lead figure: a blue-tint card. */
  highlight?: boolean
  /** Orange for anything needing action. Blue is the neutral/positive tone —
   *  the palette has no green or red (README §7). */
  tone?: 'warning' | 'info'
  icon?: string
  /** When set, the figure's label links to the list it counts — so opening
   *  that list explains the number with the same filter the figure used,
   *  instead of leaving the reader to work out which list it was. */
  to?: string
}

/** Row of metric cards. The first is usually the headline figure. */
export function StatRow({ stats }: { stats: readonly Stat[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <StatCard key={stat.label} {...stat} />
      ))}
    </div>
  )
}

export function StatCard({ label, value, caption, highlight, tone, icon, to }: Stat) {
  const { t } = usePreferences()
  const attention = tone === 'warning'

  const valueColor = attention
    ? 'text-orange-ink'
    : highlight
      ? 'text-blue-ink'
      : tone === 'info'
        ? 'text-link'
        : 'text-heading'
  const quiet = attention ? 'text-orange-ink' : highlight ? 'text-blue-ink' : 'text-muted'

  return (
    <Card
      role="group"
      aria-label={t(label)}
      tint={attention ? 'orange' : highlight ? 'blue' : undefined}
      className="relative overflow-hidden p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {to ? (
            <Link to={to} className="no-underline hover:underline">
              <p className={cn('m-0 text-sm font-semibold', attention || highlight ? quiet : 'text-heading')}>
                {t(label)}
              </p>
            </Link>
          ) : (
            <p className={cn('m-0 text-sm font-semibold', attention || highlight ? quiet : 'text-heading')}>
              {t(label)}
            </p>
          )}
          <p className="m-0 mt-2 text-start">
            <span dir="ltr" className={cn('font-mono text-[28px] font-semibold leading-none', valueColor)}>
              {value}
            </span>
          </p>
          {caption ? <p className={cn('m-0 mt-2 text-xs', quiet)}>{t(caption)}</p> : null}
        </div>
        {icon ? (
          <span className={cn('flex flex-shrink-0', attention ? 'text-orange-ink' : 'text-salis-blue')}>
            <Icon name={icon} size={22} />
          </span>
        ) : null}
      </div>
    </Card>
  )
}

/** Titled content panel with an optional subtitle and toolbar. */
export function Section({
  title,
  subtitle,
  toolbar,
  children,
  className,
}: {
  title: string
  subtitle?: string
  toolbar?: ReactNode
  children: ReactNode
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <Card className={cn('flex flex-col gap-4 p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 font-display text-xl font-bold leading-7 text-heading">{t(title)}</h2>
          {subtitle ? <p className="m-0 mt-0.5 text-sm text-muted">{t(subtitle)}</p> : null}
        </div>
        {toolbar}
      </div>
      {children}
    </Card>
  )
}

/** Inline search field — delegates to the Search primitive. */
export { Search as SearchField } from '@/components/ui/Search'

/** Scope selector (branch/garage picker) shown above the tabs. */
export function ScopeSelect({
  value,
  onChange,
  options,
}: {
  value: string
  onChange: (next: string) => void
  options: readonly string[]
}) {
  const { t } = usePreferences()
  return (
    <label className="inline-flex">
      <span className="sr-only">{t('Branch')}</span>
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        size="md"
        className="min-w-[220px] font-action"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </label>
  )
}
