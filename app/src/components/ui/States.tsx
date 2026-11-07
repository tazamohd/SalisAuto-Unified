import type { ReactNode } from 'react'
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

/** Busy indicator.
 *
 *  The design deliberately avoids a spinning ring: progress is a linear
 *  indeterminate bar, and inline busy states pulse. Both animate transform or
 *  opacity of a decorative element only, so a throttled tab never hides real
 *  content (handoff README §11). */
export function Loading({
  label,
  /** Row form, for a button or a toolbar rather than a whole panel. */
  inline,
  className,
}: {
  label?: string
  inline?: boolean
  className?: string
}) {
  const { t } = usePreferences()
  const text = t(label ?? 'Loading...')

  if (inline) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center gap-2.5 text-[13px] text-muted', className)}
      >
        <span
          aria-hidden
          className="h-[15px] w-[15px] flex-shrink-0 animate-skeleton rounded-[3px] bg-salis-blue/[.14] motion-reduce:animate-none"
        />
        {text}
      </span>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center gap-3 py-10', className)}
    >
      <span
        aria-hidden
        className="h-[3px] w-[180px] overflow-hidden rounded-full bg-tint-blue"
      >
        <span className="block h-full w-[30%] rounded-full bg-salis-gradient animate-[salis-linear-progress_1.5s_ease-in-out_infinite] motion-reduce:animate-none" />
      </span>
      <span className="text-[13px] text-muted">{text}</span>
    </div>
  )
}

/** One placeholder block. Sized by the caller so it mirrors the shape of the
 *  content it stands in for — that is what stops the layout jumping when the
 *  data lands. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('block h-4 w-full animate-skeleton rounded bg-inset motion-reduce:animate-none', className)}
    />
  )
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  const { t } = usePreferences()
  return (
    <div role="status" aria-label={t('Loading')} className="w-full animate-skeleton motion-reduce:animate-none">
      <div className="flex gap-4 border-b border-border px-4 py-3">
        {Array.from({ length: cols }, (_, i) => (
          <span key={i} aria-hidden className={cn('h-3 rounded bg-inset', i === 0 ? 'w-32' : 'w-20')} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 border-b border-border px-4 py-4">
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} aria-hidden className={cn('h-3 rounded bg-inset', c === 0 ? 'w-40' : 'w-24')} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  const { t } = usePreferences()
  return (
    <div role="status" aria-label={t('Loading')} className="grid gap-4 animate-skeleton sm:grid-cols-2 lg:grid-cols-3 motion-reduce:animate-none">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
          <span className="h-4 w-3/4 rounded bg-inset" />
          <span className="h-3 w-1/2 rounded bg-inset" />
          <span className="h-3 w-2/3 rounded bg-inset" />
        </div>
      ))}
    </div>
  )
}

/** The disc behind an empty or error state's icon.
 *
 *  64px, and the hue carries the meaning: blue for "nothing here yet", orange
 *  for "this failed". Both are the *solid* tints (`--blue-tint`,
 *  `--orange-tint`) over the matching ink, not the 10 % `--tint-*` overlays
 *  the error state used to reach for: the States artboard draws the solid
 *  values, and the overlays sit visibly lighter against a card.
 *
 *  Named rather than quoted, because check-tokens reads comments too — a hex
 *  written here to document the artboard still counts as an inline literal,
 *  and the budget for those is 3. */
function StateDisc({ icon, tone }: { icon: string; tone: 'empty' | 'error' }) {
  return (
    <span
      className={cn(
        'flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full',
        tone === 'error'
          ? 'bg-orange-tint text-salis-orange-ink'
          : 'bg-blue-tint text-salis-blue-ink',
      )}
    >
      <Icon name={icon} size={28} />
    </span>
  )
}

/** Neutral empty state. Screens pass their own copy when they can say something
 *  more useful than "nothing here" — the design's six examples all name the
 *  action that resolves the emptiness. */
export function EmptyState({
  icon = 'Inbox',
  title,
  description,
  action,
  announce,
}: {
  icon?: string
  title?: string
  description?: string
  action?: ReactNode
  /** Announce this to a screen reader as a polite live region, which is how
   *  the mobile boards draw an empty result.
   *
   *  Opt-in, and false by default, because a live region should report a
   *  *change*: when a search or a filter has just emptied the list, a sighted
   *  user sees that at once and a screen-reader user gets silence, so it is
   *  worth announcing. When this is simply a page's starting state — no
   *  invoices yet, no saved reports — there is nothing to announce, and a
   *  region that fires on first paint is noise. It also collides: several
   *  screens carry a `role="status"` line of their own, and a second
   *  unconditional one makes `getByRole('status')` ambiguous for them. */
  announce?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div
      role={announce ? 'status' : undefined}
      className="flex flex-col items-center gap-2 py-8 text-center"
    >
      <StateDisc icon={icon} tone="empty" />
      <p className="font-action text-[17px] font-semibold text-heading">
        {t(title ?? 'No results')}
      </p>
      <p className="max-w-[300px] text-sm text-muted">
        {t(description ?? 'Nothing matches the current filters.')}
      </p>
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

/** A load that failed, with the retry the Definition of Done requires. An error
 *  the user cannot act on is a dead end, so `onRetry` is not optional. */
export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel,
  /** The failure's own identifier, rendered as the artboard's `ref ERR-…`
   *  line. Optional, and never invented: it is shown only when the caller has
   *  a real reference from the failed response, because the whole point of the
   *  line is that a user can read it out to support and have them find the
   *  exact request. Monospace and LTR — a Latin code in both languages. */
  reference,
  /** Extra route out, e.g. a link to service status. */
  secondaryAction,
}: {
  title?: string
  description?: string
  onRetry: () => void
  retryLabel?: string
  reference?: string
  secondaryAction?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
      <StateDisc icon="CloudOff" tone="error" />
      <p className="font-action text-[17px] font-semibold text-heading">
        {title ?? t("Couldn't load this")}
      </p>
      <p className="max-w-[300px] text-sm text-muted">
        {description ??
          t('The request failed. Your data is safe — retry, or check the service status if this keeps happening.')}
      </p>
      {reference ? (
        <span dir="ltr" className="font-mono text-xs text-muted">
          {`ref ${reference}`}
        </span>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
        {secondaryAction}
        <Button onClick={onRetry}>
          <Icon name="RefreshCw" size={15} />
          {t(retryLabel ?? 'Retry')}
        </Button>
      </div>
    </div>
  )
}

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
      <span className="flex rounded-full bg-salis-blue/[.09] p-4 text-salis-blue">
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
        'flex items-center gap-2 rounded border border-border bg-inset px-3 py-2 text-[13px] text-body',
        className
      )}
    >
      <Icon name="Lock" size={15} className="flex-shrink-0 text-muted" />
      {message ?? t('Read-only — your role can view this record but not change it.')}
    </p>
  )
}
