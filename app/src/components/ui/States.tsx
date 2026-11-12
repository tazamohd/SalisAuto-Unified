import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Button } from './Button'
import { Icon } from './Icon'

/** The states every list and detail screen owes the user, per the Definition of
 *  Done: loading, empty, error with a way back, success, permission denied, and
 *  the read-only case where the role's grant is view-only.
 *
 *  All presentational — they take copy and callbacks and render. Screens pass
 *  them as props (`<ListPage empty={…} error={…}>`) rather than branching on
 *  five booleans in every component. Copy follows `UI.EmptyStates.dc.html` and
 *  `UI.LoadingStates.dc.html`; the design's palette rules hold, so a failure is
 *  Action Orange and never red. */

/** How long a load may take before it earns a skeleton. Under ~300 ms a
 *  placeholder only flashes, which reads as flicker rather than progress
 *  (MASTER §6). */
const LOADING_DELAY_MS = 300

/** Skeleton row widths from the "Screen states" board: the two text lines of
 *  each row, as a percentage of the row. Varied so the block does not read as
 *  a table of identical bars. */
const SKELETON_LINES: readonly (readonly [string, string])[] = [
  ['w-[70%]', 'w-[45%]'],
  ['w-[55%]', 'w-[35%]'],
  ['w-[80%]', 'w-[50%]'],
  ['w-[60%]', 'w-[40%]'],
  ['w-[75%]', 'w-[30%]'],
]

/** Pulse per the board: 1.6 s ease-in-out between full and half opacity,
 *  switched off for `prefers-reduced-motion`. Opacity of a decorative block
 *  only, so a throttled tab never hides real content.
 *
 *  The stock `animate-pulse` with the board's timing set by longhand, rather
 *  than one arbitrary `animate-[…]` value: screens and their tests find a
 *  table's skeleton rows by `.animate-pulse` (and the design-port tests by
 *  `.animate-skeleton`, the effects.css keyframe), and Tailwind emits the
 *  longhands after the shorthand, so they win. */
const PULSE =
  'animate-skeleton animate-pulse [animation-duration:1.6s] [animation-timing-function:ease-in-out] motion-reduce:animate-none'

/** True once `delayMs` has passed. Zero or less is visible from the start. */
function useDelayed(delayMs: number): boolean {
  const [visible, setVisible] = useState(delayMs <= 0)
  useEffect(() => {
    if (delayMs <= 0) return
    const timer = setTimeout(() => setVisible(true), delayMs)
    return () => clearTimeout(timer)
  }, [delayMs])
  return visible
}

/** Busy state: skeleton rows — a label block, two lines, a pill — under a
 *  `role="status"` caption, inside an `aria-busy` container.
 *
 *  The caption is mounted from the first render and only *shown* once the
 *  skeleton appears: a live region announces changes to content it already
 *  holds, so mounting it late is how a screen-reader user ends up hearing
 *  nothing. The skeleton itself waits `delayMs` (default 300) so a fast load
 *  never flashes placeholders. */
export function Loading({
  label,
  /** Row form, for a button or a toolbar rather than a whole panel. Shown at
   *  once: it replaces a control's own content, which cannot simply vanish. */
  inline,
  /** Skeleton rows in the panel form. */
  rows = SKELETON_LINES.length,
  delayMs = LOADING_DELAY_MS,
  className,
}: {
  label?: string
  inline?: boolean
  rows?: number
  delayMs?: number
  className?: string
}) {
  const { t } = usePreferences()
  const text = t(label ?? 'Loading...')
  const visible = useDelayed(inline ? 0 : delayMs)

  if (inline) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center gap-2.5 text-[13px] text-muted', className)}
      >
        <span aria-hidden className={cn('h-[15px] w-[15px] flex-shrink-0 rounded-[3px] bg-chip', PULSE)} />
        {text}
      </span>
    )
  }

  return (
    <div data-testid="state-loading" aria-busy="true" className={cn('flex w-full flex-col', className)}>
      {visible ? (
        <div aria-hidden className="flex flex-col">
          {Array.from({ length: rows }, (_, index) => {
            const [first, second] = SKELETON_LINES[index % SKELETON_LINES.length]
            return (
              <div key={index} className="flex items-center gap-3 border-b border-border px-5 py-3.5">
                <span className={cn('block h-3.5 w-24 flex-shrink-0 rounded bg-chip', PULSE)} />
                <span className="flex flex-1 flex-col gap-1.5">
                  <span className={cn('block h-3 rounded bg-chip', first, PULSE)} />
                  <span className={cn('block h-3 rounded bg-chip', second, PULSE)} />
                </span>
                <span className={cn('block h-6 w-[72px] flex-shrink-0 rounded-full bg-chip', PULSE)} />
              </div>
            )
          })}
        </div>
      ) : null}
      <span role="status" aria-live="polite" className={visible ? 'px-5 py-3 text-xs text-muted' : 'sr-only'}>
        {text}
      </span>
    </div>
  )
}

/** One placeholder block. Sized by the caller so it mirrors the shape of the
 *  content it stands in for — that is what stops the layout jumping when the
 *  data lands. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block h-4 w-full rounded bg-chip', PULSE, className)} />
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  const { t } = usePreferences()
  return (
    <div role="status" aria-busy="true" aria-label={t('Loading')} className={cn('w-full', PULSE)}>
      <div className="flex gap-4 border-b border-border px-4 py-3">
        {Array.from({ length: cols }, (_, i) => (
          <span key={i} aria-hidden className={cn('h-3 rounded bg-chip', i === 0 ? 'w-32' : 'w-20')} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 border-b border-border px-4 py-4">
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} aria-hidden className={cn('h-3 rounded bg-chip', c === 0 ? 'w-40' : 'w-24')} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  const { t } = usePreferences()
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('Loading')}
      className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', PULSE)}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
          <span className="h-4 w-3/4 rounded bg-chip" />
          <span className="h-3 w-1/2 rounded bg-chip" />
          <span className="h-3 w-2/3 rounded bg-chip" />
        </div>
      ))}
    </div>
  )
}

export function DetailSkeleton() {
  const { t } = usePreferences()
  return (
    <div role="status" aria-label={t('Loading')} className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-32" />
        <Skeleton className="h-24" />
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        <Skeleton className="w-2/3" />
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  const { t } = usePreferences()
  return (
    <div role="status" aria-label={t('Loading')} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="w-1/2" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-3" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border bg-card p-5">
        <Skeleton className="mb-5 h-5 w-1/3" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}

/** Empty state per the board: a 64 px blue-tint circle, one sentence of title,
 *  one line of what to do, and ONE orange primary action.
 *
 *  Screens pass their own copy when they can say something more useful than
 *  "nothing here" — the design's examples all name the action that resolves
 *  the emptiness. `primaryAction` renders that action as the orange primary
 *  button; `action` stays for a caller that needs its own control (a link, a
 *  permission-gated button), and should itself be the single primary. */
export function EmptyState({
  icon = 'Inbox',
  title,
  description,
  action,
  primaryAction,
}: {
  icon?: string
  title?: string
  description?: string
  action?: ReactNode
  primaryAction?: { label: string; onClick: () => void }
}) {
  const { t } = usePreferences()
  return (
    <div data-testid="state-empty" className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-tint text-blue-ink">
        <Icon name={icon} size={28} />
      </span>
      <p className="mt-1 text-[17px] font-semibold text-heading">{t(title ?? 'No results')}</p>
      <p className="max-w-[300px] text-sm text-muted">{t(description ?? 'Nothing matches the current filters.')}</p>
      {primaryAction ? (
        <Button variant="primary" className="mt-2 min-h-11" onClick={primaryAction.onClick}>
          {t(primaryAction.label)}
        </Button>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

/** A write that went through, confirmed in place.
 *
 *  The toast is the confirmation for a save that leaves the user where they
 *  were. A flow that *ends* on its confirmation — a booking, a kiosk check-in,
 *  a submitted rating — replaces the form with a panel instead, and that panel
 *  is this: a polite live region, so a screen reader announces the outcome the
 *  moment the form it was focused in disappears, rather than leaving the user
 *  on silence. The screen owns the panel's content and chrome; this owns the
 *  announcement, and `build-registry.mjs` reads it as the screen's success
 *  state. */
export function SuccessState({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div role="status" aria-live="polite" className={className}>
      {children}
    </div>
  )
}

/** A support reference for a failure, `ERR-` plus six hex digits — the form
 *  the board prints («ref ERR-7F3A21»). Random, not derived from the error, so
 *  it carries nothing about the record or the tenant; whoever raises it must
 *  log it beside the error for it to be worth quoting. */
export function generateErrorRef(): string {
  const bytes = new Uint8Array(3)
  globalThis.crypto.getRandomValues(bytes)
  return 'ERR-' + [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
}

function RetryGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8 M21 3v5h-5" />
    </svg>
  )
}

/** A load that failed, per the board's "Load error": `role="alert"`, an
 *  orange-tint circle, the title, a line of reassurance, the support ref in
 *  mono, and an outlined Retry. An error the user cannot act on is a dead end,
 *  so `onRetry` is not optional. Orange, never red — the palette has no red. */
export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel,
  errorRef,
  /** Extra route out, e.g. a link to service status. */
  secondaryAction,
}: {
  title?: string
  /** The reassurance line. Defaults to the generic "your data is safe" copy. */
  description?: string
  onRetry: () => void
  retryLabel?: string
  /** Support reference, e.g. from `generateErrorRef()`. Shown only when the
   *  caller has one; a ref nobody logged would send support nowhere. */
  errorRef?: string
  secondaryAction?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div data-testid="state-error" role="alert" className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-tint text-orange-ink">
        <Icon name="AlertTriangle" size={28} />
      </span>
      <p className="mt-1 text-[17px] font-semibold text-heading">{title ?? t("Couldn't load this")}</p>
      <p className="max-w-[380px] text-sm text-muted">
        {description ??
          t('The request failed. Your data is safe — retry, or check the service status if this keeps happening.')}
      </p>
      {errorRef ? (
        <p className="font-mono text-xs text-muted">
          <span>{t('ref')}</span>{' '}
          <span dir="ltr">{errorRef}</span>
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
        {secondaryAction}
        <Button data-testid="state-error-retry" variant="secondary" className="min-h-11" onClick={onRetry}>
          <RetryGlyph />
          {t(retryLabel ?? 'Retry')}
        </Button>
      </div>
    </div>
  )
}

/** The board's name for the same state. */
export const LoadError = ErrorState

/** The client-side half of RBAC. The server is the boundary; this only explains
 *  the refusal, so it never implies a check happened here. */
export function PermissionDenied({
  title,
  description,
  action,
}: {
  title?: string
  description?: string
  action?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
      <span className="flex rounded-full bg-blue-tint p-4 text-blue-ink">
        <Icon name="Lock" size={24} />
      </span>
      <div>
        <p className="font-action text-sm font-semibold text-heading">
          {title ?? t('Permission Denied')}
        </p>
        <p className="mt-1 max-w-[380px] text-[13px] text-muted">
          {description ?? t("You don't have permission to access this page.")}
        </p>
      </div>
      {action}
    </div>
  )
}

/** Banner for a screen the role may open but not change.
 *
 *  Saying so up front beats letting someone fill a form and discover it on
 *  submit — and beats hiding the record, which loses information the role is
 *  entitled to see. */
export function ReadOnlyNotice({
  message,
  className,
}: {
  message?: string
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <p
      className={cn(
        'flex items-center gap-2 rounded border border-border bg-chip px-3 py-2 text-[13px] text-body',
        className
      )}
    >
      <Icon name="Lock" size={15} className="flex-shrink-0 text-muted" />
      {message ?? t('Read-only — your role can view this record but not change it.')}
    </p>
  )
}
