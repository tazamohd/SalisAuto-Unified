/** The pieces every Control Room board repeats that `components/ui` does not
 *  already have.
 *
 *  Use the shared ones first — `PageHeader`, `Tabs` (`variant="pill"` for the
 *  tab-pill row), `StatusChip`, `Chip`/`ChipGroup` (single-choice pills),
 *  `DataTable`, `KpiCard`, `AiSuggestionCard`, `Drawer`, `Money`, and
 *  `useToast` for the navy toast. What is here exists because those do not
 *  cover it:
 *
 *  - `CrFilterCards` — the KPI row that is also the page's filter (KpiCard is
 *    a figure or a link, not a toggle);
 *  - `CrPanel`, `CrStatRow`, `CrLinkRow` — the board's 16/700 titled panel,
 *    its label/value lines and its chevron shortcut lines;
 *  - `CrActionRow` — a queue line with one action that turns into its
 *    outcome in place;
 *  - `CrMobileActionBar` — the phone's primary action pinned above the tab
 *    bar (the workshop `BottomActionBar` replaces its tab bar instead);
 *  - `useUndoToast` — the toast with «تراجع · Undo» every action raises. */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
// Control Room · tenants group
import { Toggle } from '@/components/ui/Toggle'

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/* --------------------------------------------------------- filter cards */

export interface CrFilterCard<K extends string> {
  key: K
  /** Already translated. */
  label: string
  value: number | string
  /** Orange, for a figure that needs attention (SLA, incidents). */
  attention?: boolean
}

/** A row of KPI cards that filter the page: one is pressed at a time.
 *  4-up on desktop, 2-up on a phone (CRHome.Web / CRHome.iOS). */
export function CrFilterCards<K extends string>({
  label,
  cards,
  value,
  onChange,
}: {
  /** Already translated: names the group for assistive tech. */
  label: string
  cards: readonly CrFilterCard<K>[]
  value: K
  onChange: (key: K) => void
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2.5 desktop:grid-cols-4">
      {cards.map((card) => {
        const on = card.key === value
        return (
          <button
            key={card.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(card.key)}
            className={cn(
              'flex min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-lg px-3 py-2.5 text-start desktop:px-4 desktop:py-3.5',
              'transition-[background-color,border-color,filter] duration-200 hover:brightness-[.96] motion-reduce:transition-none',
              FOCUS,
              on
                ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                : card.attention
                  ? 'border border-orange-tint-border bg-orange-tint text-orange-ink'
                  : 'border border-border bg-card text-body',
            )}
          >
            <span className="text-xs font-semibold">{card.label}</span>
            <span dir="ltr" className="font-mono text-[19px] font-semibold leading-7 desktop:text-2xl">
              {card.value}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- panels */

/** A titled panel: raised card, 16/700 heading, rows divided by hairlines. */
export function CrPanel({
  title,
  action,
  children,
  className,
}: {
  /** Already translated. */
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-2.5 rounded-lg border border-border bg-card px-3.5 py-3.5 desktop:px-5 desktop:py-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold text-heading">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A label and its value on one 40 px line. `mono` pins the value LTR in the
 *  figure face, for numbers. */
export function CrStatRow({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-2.5 border-t border-border text-sm">
      <span className="text-muted">{label}</span>
      {mono ? (
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {value}
        </span>
      ) : (
        <span className="font-semibold text-heading">{value}</span>
      )}
    </div>
  )
}

/** A shortcut line: title, caption, and a chevron in the reading direction. */
export function CrLinkRow({ to, title, caption }: { to: string; title: string; caption?: string }) {
  const { rtl } = usePreferences()
  return (
    <Link
      to={to}
      className={cn('flex min-h-[52px] items-center gap-3 rounded-sm border-t border-border text-body no-underline hover:bg-row-hover', FOCUS)}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold">{title}</span>
        {caption ? <span className="text-xs text-muted">{caption}</span> : null}
      </span>
      <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} className="flex-shrink-0 text-muted" />
    </Link>
  )
}

/* ------------------------------------------------------------ queue rows */

export interface CrActionRowProps {
  title: string
  subtitle: string
  chip?: { label: string; tone: StatusTone }
  /** A figure at the row's end — an amount, already formatted. */
  value?: string
  /** The one action; absent for a line that only informs. */
  action?: { label: string; onClick: () => void; busy?: boolean }
  /** Set once the action is taken: the line shows this instead of the
   *  button, until Undo clears it. */
  outcome?: string
}

/** One decision line: title and chip, a muted line under it, an optional
 *  figure, and its action — which becomes «✓ outcome» in place once taken. */
export function CrActionRow({ title, subtitle, chip, value, action, outcome }: CrActionRowProps) {
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
      <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-heading">{title}</span>
          {chip ? <StatusChip tone={chip.tone}>{chip.label}</StatusChip> : null}
        </span>
        <span className="text-xs text-muted">{subtitle}</span>
      </span>
      {value ? (
        <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
          {value}
        </span>
      ) : null}
      {outcome ? (
        <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-ink">
          <Icon name="Check" size={16} />
          {outcome}
        </span>
      ) : action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.busy}
          aria-busy={action.busy || undefined}
          className={cn(
            'inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-salis-blue bg-salis-blue px-3.5 text-[13px] font-semibold text-white',
            'transition-[filter] duration-200 hover:brightness-[.96] active:brightness-[.92] disabled:cursor-progress disabled:opacity-70',
            FOCUS,
          )}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------- phone action bar */

/** The page's one primary action on a phone, pinned at the foot of the
 *  scrolling page — just above the tab bar, which stays. On a wider screen
 *  it renders nothing: the same action sits in the page header there. */
export function CrMobileActionBar({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile()
  if (!isMobile) return null
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-1 flex flex-col gap-2 border-t border-border bg-card px-4 py-2.5">
      {children}
    </div>
  )
}

/* ----------------------------------------------------------------- toast */

/** Raise the navy toast for a done action, with «تراجع · Undo» when it can be
 *  reversed, or the orange failure toast with `{ error: true }`. `title` is
 *  already translated. */
export function useUndoToast() {
  const toast = useToast()
  const { t } = usePreferences()
  return (title: string, undo?: () => Promise<void>, options: { error?: boolean } = {}) => {
    toast.show({
      title,
      error: options.error,
      action: undo
        ? {
            label: 'Undo',
            onClick: () => {
              undo().catch(() => toast.show({ title: t('Could not undo. Refresh and check the record.'), error: true }))
            },
          }
        : undefined,
    })
  }
}

/* ═══════════════════════ Control Room · tenants group ═══════════════════════ */

/** A `CrActionRow` whose title opens the record it is about (a tenant line
 *  opens the tenant). Without `to` it is exactly a `CrActionRow`. */
export function CrRecordRow({ to, ...row }: CrActionRowProps & { to?: string | null }) {
  if (!to) return <CrActionRow {...row} />
  const { title, subtitle, chip, value, action, outcome } = row
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
      <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <Link to={to} className={cn('rounded-sm text-sm font-semibold text-heading no-underline hover:text-link hover:underline', FOCUS)}>
            {title}
          </Link>
          {chip ? <StatusChip tone={chip.tone}>{chip.label}</StatusChip> : null}
        </span>
        <span className="text-xs text-muted">{subtitle}</span>
      </span>
      <CrRowEnd value={value} action={action} outcome={outcome} />
    </div>
  )
}

/** The end of a decision line — its figure, then its action or the outcome
 *  that replaced it — drawn exactly as `CrActionRow` draws them. */
function CrRowEnd({ value, action, outcome }: Pick<CrActionRowProps, 'value' | 'action' | 'outcome'>) {
  return (
    <>
      {value ? (
        <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
          {value}
        </span>
      ) : null}
      {outcome ? (
        <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-ink">
          <Icon name="Check" size={16} />
          {outcome}
        </span>
      ) : action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.busy}
          aria-busy={action.busy || undefined}
          className={cn(
            'inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-salis-blue bg-salis-blue px-3.5 text-[13px] font-semibold text-white',
            'transition-[filter] duration-200 hover:brightness-[.96] active:brightness-[.92] disabled:cursor-progress disabled:opacity-70',
            FOCUS,
          )}
        >
          {action.label}
        </button>
      ) : null}
    </>
  )
}

/** A labelled switch line for a panel: label, a muted note, the switch. */
export function CrSwitchRow({
  label,
  note,
  on,
  onToggle,
  disabled,
}: {
  /** Already translated; also the switch's accessible name. */
  label: string
  note?: string
  on: boolean
  onToggle: () => void
  disabled?: boolean
}) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3 border-t border-border py-1.5">
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-heading">{label}</span>
        {note ? <span className="text-xs text-muted">{note}</span> : null}
      </span>
      <Toggle on={on} onToggle={onToggle} label={label} disabled={disabled} />
    </div>
  )
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */
