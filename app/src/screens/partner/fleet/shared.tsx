import { useCallback, useEffect, useRef, useState } from 'react'
import {
  PartnerError,
  PartnerLoading,
  PartnerNotMember,
  PartnerOffline,
  PartnerPermission,
  PartnerSessionExpired,
  PartnerSuspended,
  PartnerUnavailable,
} from '@/components/partner/PartnerStates'
import { PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { partnerApi, type PartnerApi } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What a fleet screen's data is doing right now. */
export type Load<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'failed'; error: unknown }

/** Loads one resource for a screen and exposes `reload`. A reply for a
 *  superseded request never lands, and a reload keeps the data on screen while
 *  it runs. */
export function useFleetLoad<T>(loader: (api: PartnerApi) => Promise<T>): { state: Load<T>; reload: () => Promise<void> } {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  const generation = useRef(0)
  const latest = useRef(loader)
  latest.current = loader

  const reload = useCallback(async () => {
    if (!partnerApi) return
    const mine = ++generation.current
    try {
      const data = await latest.current(partnerApi)
      if (mine === generation.current) setState({ status: 'ready', data })
    } catch (error) {
      if (mine === generation.current) setState({ status: 'failed', error })
    }
  }, [])

  useEffect(() => {
    void reload()
    return () => {
      generation.current += 1
    }
  }, [reload])

  return { state, reload }
}

/** The one place a failed fleet call becomes one of the portal's shared states
 *  (PTStates): offline, signed out, suspended, not a member, no permission, or a
 *  plain retryable error. The server's own wording is used when it sent one. */
export function FleetFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { language, t } = usePreferences()
  const { state } = usePartnerMe()
  if (!partnerApi) return <PartnerUnavailable />
  if (error instanceof RepositoryError) {
    const server = error.messages ? error.messages[language === 'ar' ? 'ar' : 'en'] : undefined
    if (error.status === 0) return <PartnerOffline onRetry={onRetry} />
    if (error.code === 'unauthenticated') return <PartnerSessionExpired />
    if (error.code === 'forbidden') {
      if (error.field === 'suspended') return <PartnerSuspended message={server} />
      if (error.field === 'not_a_partner') return <PartnerNotMember message={server} />
      if (error.field === 'mfa_enrolment') {
        return <PartnerPermission description={server} action={{ label: t('Set up two-step verification'), to: '/partner/security' }} />
      }
      const role = state.status === 'ready' ? PARTNER_ROLE_LABEL[state.me.member.role] : undefined
      return <PartnerPermission roleLabel={role ? (language === 'ar' ? role.ar : role.en) : undefined} />
    }
  }
  return <PartnerError onRetry={onRetry} />
}

/** Loading, failure or the screen, in that order. */
export function FleetBoundary<T>({
  load,
  children,
}: {
  load: { state: Load<T>; reload: () => Promise<void> }
  children: (data: T) => React.ReactNode
}) {
  const { state, reload } = load
  if (state.status === 'loading') return <PartnerLoading />
  if (state.status === 'failed') return <FleetFailure error={state.error} onRetry={() => void reload()} />
  return <>{children(state.data)}</>
}

/** What this member may do in the fleet portal, from the grants the shell
 *  already fetched. A courtesy: the server checks every action again. */
export function useFleetGrants(): { view: boolean; create: boolean; edit: boolean; approve: boolean } {
  const { state } = usePartnerMe()
  const letters = state.status === 'ready' ? (state.me.member.grants.partnerfleet ?? '') : ''
  return { view: letters.includes('v'), create: letters.includes('c'), edit: letters.includes('e'), approve: letters.includes('a') }
}

/** The message a refused action carries, in the reader's language. */
export function errorText(error: unknown, language: string, t: (source: string) => string): string {
  if (error instanceof RepositoryError && error.status !== 0) {
    return error.messages?.[language === 'ar' ? 'ar' : 'en'] ?? t(error.message)
  }
  return t('The server could not be reached.')
}

/** `"289.50"` (SAR as typed) -> whole halalas, or null when it is not an amount. */
export function sarTextToHalalas(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}
