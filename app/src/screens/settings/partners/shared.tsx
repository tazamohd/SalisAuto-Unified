import type { ReactNode } from 'react'
import type { PartnerKind, WorkshopPartnerLink } from '@contract'
import { Icon } from '@/components/ui/Icon'
import { useOnline } from '@/components/ui/OfflineBanner'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { ErrorState, PermissionDenied } from '@/components/ui/States'
import { PARTNER_KIND_LABEL } from '@/data/partner-vocabulary'
import { RepositoryError } from '@/data/repository/types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

/** What the two workshop partner screens share: how a link's status and a
 *  partner's kind are said, and how a failed read or action is told to the
 *  reader. The server stays the authority on every one of these; this only
 *  words them. */

export const PARTNER_KINDS_IN_ORDER: readonly PartnerKind[] = ['insurer', 'fleet', 'supplier']

export const KIND_ICON: Readonly<Record<PartnerKind, string>> = {
  insurer: 'ShieldCheck',
  fleet: 'Truck',
  supplier: 'Package',
}

/** Status -> the words and the tone. Orange is for a link waiting on the
 *  workshop's own answer, because that is the one a person has to act on. */
export const LINK_STATUS: Readonly<Record<WorkshopPartnerLink['status'], { label: string; tone: StatusTone }>> = {
  active: { label: 'Linked', tone: 'done' },
  pending_workshop: { label: 'Waiting for your answer', tone: 'attention' },
  pending_partner: { label: 'Waiting for the partner', tone: 'progress' },
  declined: { label: 'Declined', tone: 'neutral' },
  revoked: { label: 'Ended', tone: 'neutral' },
}

export function LinkStatusChip({ status }: { status: WorkshopPartnerLink['status'] }) {
  const { t } = usePreferences()
  const meta = LINK_STATUS[status]
  return <StatusChip tone={meta.tone}>{t(meta.label)}</StatusChip>
}

/** The kind's name in the reader's language, with its icon. */
export function KindLabel({ kind }: { kind: PartnerKind }) {
  const { language } = usePreferences()
  const label = PARTNER_KIND_LABEL[kind]
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted">
      <Icon name={KIND_ICON[kind]} size={14} aria-hidden />
      {language === 'ar' ? label.ar : label.en}
    </span>
  )
}

/** The refusals the partner routes can give for a business rule, word for word
 *  as the server sends them (`workshop-routes.ts`, `vendor-link-routes.ts`).
 *  Listed so each has an Arabic wording the catalogue can find; any other
 *  message is not shown raw, because an English sentence from the server inside
 *  an Arabic screen is exactly the mixed-language UI the catalogue exists to
 *  prevent. */
const KNOWN_REFUSALS: ReadonlySet<string> = new Set([
  'This partner is already linked.',
  'An invitation to this partner is already waiting for its reply.',
  'This partner has already invited you. Accept its invitation instead.',
  'Only an invitation from a partner can be answered here.',
  'This link is already closed.',
  'Only a supplier partner can be one of your vendors.',
  'The link must be active first.',
])

/** The text of a failed action, in the reader's language: the server's own
 *  bilingual wording when it sent one, otherwise one of the known refusals
 *  below, otherwise a neutral line. */
export function useFailureText(): (cause: unknown) => string {
  const { t, language } = usePreferences()
  return (cause) => {
    if (cause instanceof RepositoryError) {
      if (cause.messages) return language === 'ar' ? cause.messages.ar : cause.messages.en
      if (cause.status === 0) return t('The server could not be reached.')
      if (cause.status === 403) return t('Your role cannot do this.')
      return KNOWN_REFUSALS.has(cause.message) ? t(cause.message) : t('The server refused this change.')
    }
    return t('The server could not be reached.')
  }
}

/** Why a read failed, as the state that says it: offline, not allowed, or a
 *  plain failure with a retry. */
export function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = usePreferences()
  const online = useOnline()
  if (error instanceof RepositoryError && error.status === 403) {
    return (
      <PermissionDenied
        title={t('Your role cannot open partners')}
        description={t('Ask the account owner for access to partner links.')}
      />
    )
  }
  if ((error instanceof RepositoryError && error.status === 0) || !online) {
    return (
      <ErrorState
        title={t('You are offline')}
        description={t('Partner links need a connection. Reconnect and try again.')}
        onRetry={onRetry}
      />
    )
  }
  return <ErrorState onRetry={onRetry} errorRef={error instanceof RepositoryError ? error.requestId : undefined} />
}

/** The notice for a build with no API at all. */
export function PartnersNeedService({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {children}
      <ApiRequiredNotice
        icon="Users"
        title="Partners need the live service"
        description="Links with insurers, fleets and suppliers are kept on the server, so there is nothing to show without it."
        endpoint="GET /partner-links"
      />
    </div>
  )
}

