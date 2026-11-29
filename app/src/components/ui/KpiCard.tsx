import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Bilingual } from './Bilingual'
import { Icon } from './Icon'

/** Legacy icon-chip colour pairs. Screens still pass one of these as `bg`/`fg`;
 *  the orange pair is how they mark an attention figure, so `KpiCard` reads it
 *  as `tone="attention"` (see `toneOf`). */
export const TONES = {
  blue:    { bg: 'var(--tint-blue)',    fg: 'var(--salis-blue)' },
  bright:  { bg: 'var(--tint-bright)',  fg: 'var(--salis-bright-ink)' },
  orange:  { bg: 'var(--tint-orange)',  fg: 'var(--salis-orange-ink)' },
  navy:    { bg: 'var(--tint-navy)',    fg: 'var(--text-heading)' },
  neutral: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
} as const

export type KpiTone = 'default' | 'attention'

export interface Kpi {
  /** Already translated by the caller (the existing call-site convention). */
  label: string
  /** English sub-label under the label (master §3). When omitted in an Arabic
   *  session nothing is shown under it — the label is caller-translated, so
   *  there is no key to recover the English from. */
  labelEn?: string
  value: ReactNode
  /** The one context line under the value: «9 قيد الإصلاح · 9 in repair». */
  context?: ReactNode
  /** `attention` — orange-tint tile, orange-ink text (awaiting customer, late). */
  tone?: KpiTone
  /** A target as a bullet bar: blue fill to `pct`, a marker at the target, and
   *  «84% of target» text. `value` is the target as shown («22,000 SAR»). */
  target?: { value: string; pct: number }
  /** Makes the whole tile a link — the drill-down from a dashboard figure. */
  to?: string
  /** Optional glyph beside the label. */
  icon?: string
  /** Legacy colour pair from `TONES`. Only the orange pair still means
   *  something (attention); any other pair renders the default tile. */
  bg?: string
  fg?: string
  /** Legacy: values are always mono now (master §3 — KPIs are JetBrains Mono). */
  mono?: boolean
  caption?: string
  /** The two-up phone tile: tighter padding and a smaller figure that wraps
   *  rather than widening its column. */
  dense?: boolean
}

function toneOf(tone: KpiTone | undefined, bg: string | undefined): KpiTone {
  if (tone) return tone
  return bg === TONES.orange.bg ? 'attention' : 'default'
}

/** A KPI tile (master §5): label + English sub-label, a mono 34/600 value
 *  pinned LTR, one context line, and optionally a target bullet bar.
 *
 *  The value is an LTR island inside a block that aligns to the page's start,
 *  so digits read left-to-right while the figure still sits on the right in
 *  RTL, as the design draws it. */
export function KpiCard({ label, labelEn, value, context, tone, target, to, icon, bg, caption, dense }: Kpi) {
  const { t } = usePreferences()
  const resolved = toneOf(tone, bg)
  // `caption` is the older name for the context line; either one fills it.
  const contextLine = context ?? caption
  const attention = resolved === 'attention'
  const pct = target ? Math.max(0, Math.min(100, Math.round(target.pct))) : 0

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <Bilingual
          en={labelEn ?? label}
          ar={label}
          className="text-sm font-semibold"
          subClassName={attention ? 'text-orange-ink' : undefined}
        />
        {icon ? (
          <Icon
            name={icon}
            size={16}
            className={cn('mt-0.5 flex-shrink-0', attention ? 'text-orange-ink' : 'text-muted')}
          />
        ) : null}
      </div>
      <p className="m-0 text-start">
        <span
          dir="ltr"
          className={cn(
            'font-mono font-semibold leading-tight',
            dense ? 'text-[18px] [overflow-wrap:anywhere]' : 'text-[26px] desktop:text-[34px] desktop:leading-[40px]',
            attention ? 'text-orange-ink' : 'text-heading',
          )}
        >
          {value}
        </span>
      </p>
      {target ? (
        <span
          role="img"
          aria-label={`${pct}% ${t('of target')} ${target.value}`}
          className="relative block h-2 rounded-pill bg-chip"
        >
          <span
            className="absolute inset-y-0 start-0 rounded-pill bg-salis-blue"
            style={{ width: `${pct}%` }}
          />
          <span className="absolute -inset-y-[3px] end-0 w-[3px] rounded-sm bg-salis-navy dark:bg-heading" />
        </span>
      ) : null}
      {target ? (
        <span className="text-xs text-muted">
          <span dir="ltr" className="font-mono">{`${pct}%`}</span> {t('of target')}{' '}
          <span dir="ltr" className="font-mono">{target.value}</span>
        </span>
      ) : contextLine ? (
        <span className={cn('text-xs', attention ? 'text-orange-ink' : 'text-muted')}>{contextLine}</span>
      ) : null}
    </>
  )

  const shell = cn(
    'flex min-w-0 flex-col gap-2 rounded-lg border',
    dense ? 'p-3' : 'p-6',
    attention ? 'border-orange-tint-border bg-orange-tint text-orange-ink' : 'border-border bg-card text-heading',
  )

  if (to) {
    return (
      <Link
        to={to}
        className={cn(
          shell,
          'no-underline transition-[filter] duration-200 hover:no-underline hover:brightness-[.96]',
          'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        )}
      >
        {body}
      </Link>
    )
  }
  // A named group, so the figure is announced with the label it belongs to
  // ("Receivable, 18,400 SAR") and a test can find a tile by its label instead
  // of by how deep the label sits. The link form needs no role: an `<a>` is
  // already named by its content, and a group role would erase the link.
  return (
    <div role="group" aria-label={label} className={shell}>
      {body}
    </div>
  )
}

/** The KPI row: 4-up on desktop, 2-up on a tablet, 1-up on a phone, 16px
 *  gaps. A labelled `section` so the figures are one landmark. */
export function KpiGrid({
  label,
  children,
  className,
}: {
  /** English source string, translated here. */
  label?: string
  children: ReactNode
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <section
      aria-label={label ? t(label) : undefined}
      className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}
    >
      {children}
    </section>
  )
}
