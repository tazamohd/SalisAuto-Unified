import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The states every partner screen owes its user (PTStates.dc.html).
 *
 *  The portals share one vocabulary for "nothing here", "could not load",
 *  "you are offline", "your role may not", "under review", "session over" and
 *  "suspended", so a fleet manager and a claims reviewer meet the same
 *  sentence in the same place. Each is a thin, translated wrapper over
 *  `PartnerState`; a portal screen picks one and passes only what is its own —
 *  the title of the empty list, the action that fills it.
 *
 *  Tone follows the palette rule: a thing that needs the user is orange, a
 *  thing that is merely quiet is blue. There is no red. `role="alert"` marks
 *  the ones a screen reader must hear the moment they appear; the quiet ones
 *  are `role="status"`.
 *
 *  Copy the caller supplies is already translated by the caller (`t(...)` at
 *  the call site); copy these components own is translated here. */

type Tone = 'blue' | 'orange'

const TONE: Record<Tone, string> = {
  blue: 'bg-blue-tint text-blue-ink',
  orange: 'bg-orange-tint text-orange-ink',
}

/** A link that carries the state's one orange action. */
const ACTION_LINK =
  'inline-flex h-11 items-center justify-center rounded-md bg-salis-orange px-5 font-action text-sm font-semibold text-on-orange no-underline hover:no-underline'

export interface PartnerStateProps {
  icon: string
  tone?: Tone
  title: string
  description?: string
  /** The one primary action: a button, or a link when `to` is set. */
  action?: { label: string; onClick?: () => void; to?: string; href?: string }
  /** A quieter second route out. */
  secondary?: ReactNode
  /** Support reference in mono, as the error board prints it. */
  reference?: string
  /** `alert` interrupts a screen reader; `status` waits its turn. */
  live?: 'alert' | 'status'
  className?: string
}

/** The shared frame: a 64 px tinted circle, a title, one line, one action. */
export function PartnerState({
  icon,
  tone = 'blue',
  title,
  description,
  action,
  secondary,
  reference,
  live = 'status',
  className,
}: PartnerStateProps) {
  const { t } = usePreferences()
  return (
    <div role={live} className={cn('flex flex-col items-center gap-2 px-6 py-10 text-center', className)}>
      <span className={cn('flex h-16 w-16 items-center justify-center rounded-full', TONE[tone])}>
        <Icon name={icon} size={28} />
      </span>
      <h2 className="mt-1 font-display text-[17px] font-bold text-heading">{title}</h2>
      {description ? <p className="max-w-[360px] text-sm text-muted">{description}</p> : null}
      {reference ? (
        <p className="font-mono text-xs text-muted">
          <span>{t('ref')}</span> <span dir="ltr">{reference}</span>
        </p>
      ) : null}
      {action || secondary ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          {secondary}
          {action ? (
            action.href ? (
              <a href={action.href} className={ACTION_LINK}>
                {action.label}
              </a>
            ) : action.to ? (
              <Link
                to={action.to}
                className={ACTION_LINK}
              >
                {action.label}
              </Link>
            ) : (
              <Button variant="primary" onClick={action.onClick}>
                {action.label}
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** A list with nothing in it yet. The title and the action are the screen's. */
export function PartnerEmpty({
  icon = 'Inbox',
  title,
  description,
  action,
}: {
  icon?: string
  title: string
  description?: string
  action?: PartnerStateProps['action']
}) {
  return <PartnerState icon={icon} title={title} description={description} action={action} />
}

/** A load that failed. Retry is not optional: an error with no way back is a dead end. */
export function PartnerError({
  title,
  description,
  onRetry,
  retryLabel,
  reference,
}: {
  title?: string
  description?: string
  onRetry: () => void
  retryLabel?: string
  reference?: string
}) {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="AlertTriangle"
      title={title ?? t('We could not load this')}
      description={description ?? t('The request failed. Your data is safe. Try again in a moment.')}
      reference={reference}
      action={{ label: retryLabel ?? t('Try again'), onClick: onRetry }}
    />
  )
}

/** No connection. Says what is kept and what happens on reconnect. */
export function PartnerOffline({ onRetry }: { onRetry: () => void }) {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="WifiOff"
      title={t('You are offline')}
      description={t('Nothing is lost. Reconnect and this page loads again.')}
      action={{ label: t('Reconnect'), onClick: onRetry }}
    />
  )
}

/** The signed-in role does not hold the grant. Names the role and says who can. */
export function PartnerPermission({
  roleLabel,
  description,
  action,
}: {
  roleLabel?: string
  description?: string
  action?: PartnerStateProps['action']
}) {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="Lock"
      title={t('Your role cannot do this')}
      description={
        description ??
        (roleLabel
          ? `${t('Your role is')} ${roleLabel}. ${t('Ask your account owner for access.')}`
          : t('Ask your account owner for access.'))
      }
      action={action}
    />
  )
}

/** The organisation's application is with SALIS and has not been decided. */
export function PartnerUnderReview({ onCheck }: { onCheck?: () => void }) {
  const { t } = usePreferences()
  return (
    <PartnerState
      icon="Clock"
      title={t('Your account is under review')}
      description={t('SALIS is checking your organisation’s documents. You will hear the decision by email.')}
      action={onCheck ? { label: t('Check application status'), onClick: onCheck } : undefined}
    />
  )
}

/** The session ended. Sign-in is the only way on. */
export function PartnerSessionExpired() {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="KeyRound"
      title={t('Your session has ended')}
      description={t('Sign in again with two-step verification.')}
      action={{ label: t('Sign in'), to: '/partner/sign-in' }}
    />
  )
}

/** The member or the organisation is suspended. The reason is the server's own wording when it sent one. */
export function PartnerSuspended({ message }: { message?: string }) {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="ShieldCheck"
      title={t('This account is suspended')}
      description={message ?? t('Contact SALIS support to reopen it.')}
      action={{ label: t('Contact support'), href: 'mailto:support@salisauto.com' }}
    />
  )
}

/** The signed-in account belongs to no partner organisation. */
export function PartnerNotMember({ message }: { message?: string }) {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="Building2"
      title={t('This area is for partner organisations')}
      description={message ?? t('Your account is not a member of one.')}
      action={{ label: t('Register your organisation'), to: '/partner/join' }}
    />
  )
}

/** The partner portals need a server. */
export function PartnerUnavailable() {
  const { t } = usePreferences()
  return (
    <PartnerState
      live="alert"
      tone="orange"
      icon="WifiOff"
      title={t('Partner portals need a connection to the server')}
      description={t('This build has no server configured, so there is no partner account to open.')}
    />
  )
}

/** Busy. The delayed skeleton the rest of the product uses. */
export function PartnerLoading({ label }: { label?: string }) {
  return <Loading label={label} />
}

