import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  PartnerError,
  PartnerOffline,
  PartnerPermission,
  PartnerSessionExpired,
  PartnerState,
  PartnerSuspended,
  PartnerUnavailable,
} from '@/components/partner/PartnerStates'
import { supplierApi, type SupplierApi } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the supplier screens share: one way to load, one way to say why a load
 *  or an action failed, and the member's grant letters.
 *
 *  Every failure maps to one of the partner states (PTStates.dc.html) so a
 *  supplier meets the same sentence a fleet manager or an insurer would:
 *  offline, signed out, suspended, not allowed, or just failed. The shell has
 *  already handled "this account is not a partner" and "suspended at sign-in"
 *  before a screen mounts; `suspended` and `mfa_enrolment` here are the same
 *  refusals arriving mid-session. */

export type SupplierLoad<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'failed'; error: unknown }

export interface SupplierQuery<T> {
  state: SupplierLoad<T>
  reload: () => Promise<void>
}

/** Loads `fetcher(api)` on mount and whenever `key` changes. A reply for a
 *  superseded key is dropped, so a quick filter change cannot show stale rows.
 *  `enabled: false` loads nothing (a driver has no board to read). */
export function useSupplierQuery<T>(fetcher: (api: SupplierApi) => Promise<T>, key: string, enabled = true): SupplierQuery<T> {
  const [state, setState] = useState<SupplierLoad<T>>({ status: 'loading' })
  const generation = useRef(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const run = useCallback(async () => {
    if (!supplierApi) return
    const mine = ++generation.current
    try {
      const data = await fetcherRef.current(supplierApi)
      if (mine === generation.current) setState({ status: 'ready', data })
    } catch (error) {
      if (mine === generation.current) setState({ status: 'failed', error })
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }))
    void run()
    return () => {
      generation.current += 1
    }
  }, [run, key, enabled])

  return { state, reload: run }
}

/** The member's letters on the supplier module: `v c e d a x`. A hidden button
 *  is a courtesy; the server checks the same grant. */
export function useSupplierGrants(): { can: (letter: 'v' | 'c' | 'e' | 'd' | 'a' | 'x') => boolean; isDriver: boolean } {
  const { state } = usePartnerMe()
  if (state.status !== 'ready') return { can: () => false, isDriver: false }
  const letters = state.me.member.grants.partnersupplier ?? ''
  return { can: (letter) => letters.includes(letter), isDriver: state.me.member.role === 'sup_driver' }
}

/** The text of a failed action, in the reader's language: the server's own
 *  bilingual wording when it sent one, otherwise its message, otherwise a
 *  neutral line. */
export function useFailureText(): (cause: unknown) => string {
  const { t, language } = usePreferences()
  return (cause) => {
    if (cause instanceof RepositoryError) {
      if (cause.messages) return language === 'ar' ? cause.messages.ar : cause.messages.en
      if (cause.status === 0) return t('The server could not be reached.')
      return t(cause.message)
    }
    return t('The server could not be reached.')
  }
}

/** Why a load failed, as the partner state that says it. */
export function SupplierFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t, language } = usePreferences()
  const { state } = usePartnerMe()
  if (!supplierApi) return <PartnerUnavailable />
  if (error instanceof RepositoryError) {
    if (error.status === 0) return <PartnerOffline onRetry={onRetry} />
    if (error.status === 401) return <PartnerSessionExpired />
    if (error.status === 403 && error.field === 'suspended') {
      const wording = error.messages ? (language === 'ar' ? error.messages.ar : error.messages.en) : undefined
      return <PartnerSuspended message={wording} />
    }
    if (error.status === 403 && error.field === 'mfa_enrolment') {
      return (
        <PartnerState
          live="alert"
          tone="orange"
          icon="ShieldCheck"
          title={t('Turn on two-step verification')}
          description={t('Partner accounts need it before they can open anything else.')}
          action={{ label: t('Set it up'), to: '/partner/security' }}
        />
      )
    }
    if (error.status === 403) {
      const role = state.status === 'ready' ? PARTNER_ROLE_LABEL[state.me.member.role] : null
      return <PartnerPermission roleLabel={role ? (language === 'ar' ? role.ar : role.en) : undefined} />
    }
  }
  return <PartnerError onRetry={onRetry} reference={error instanceof RepositoryError ? error.requestId : undefined} />
}

/** Renders the right thing for a query: nothing yet (the shell shows busy),
 *  the failure state, or the screen. */
export function SupplierBoundary<T>({
  query,
  loading,
  children,
}: {
  query: SupplierQuery<T>
  loading: ReactNode
  children: (data: T) => ReactNode
}) {
  if (!supplierApi) return <PartnerUnavailable />
  if (query.state.status === 'loading') return <>{loading}</>
  if (query.state.status === 'failed') return <SupplierFailure error={query.state.error} onRetry={() => void query.reload()} />
  return <>{children(query.state.data)}</>
}

/** A halala amount typed as riyals into a form, back to integer halalas. The
 *  string is split on the decimal point, never multiplied as a float. Returns
 *  null for anything that is not a non-negative amount with at most two
 *  decimals. */
export function halalasFromInput(text: string): number | null {
  const clean = text.trim().replace(/,/g, '')
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(clean)) return null
  const [whole, fraction = ''] = clean.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

/** Integer halalas back into the text a form edits: `31000` -> `310.00`. */
export function inputFromHalalas(halalas: number): string {
  const whole = Math.floor(halalas / 100)
  const fraction = String(halalas % 100).padStart(2, '0')
  return `${whole}.${fraction}`
}

export function integerFromInput(text: string): number | null {
  const clean = text.trim()
  return /^\d{1,9}$/.test(clean) ? Number(clean) : null
}
