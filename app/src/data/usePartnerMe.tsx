import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { partnerApi, type PartnerMe } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { useSession } from '@/providers/SessionProvider'

/** Why `GET /partner/me` did not produce a partner.
 *
 *  `field` is the server's own discriminator on the three refusals
 *  `withPartner` raises — the message text is for people and may be reworded,
 *  so nothing here compares it. */
export type PartnerMeFailure =
  | 'unavailable' // this build has no API
  | 'not_a_partner' // signed in, but not a member of a partner organisation
  | 'suspended' // the member or the organisation is suspended
  | 'offline' // the server could not be reached
  | 'error' // anything else

export type PartnerMeState =
  | { status: 'loading' }
  | { status: 'ready'; me: PartnerMe }
  | { status: 'failed'; reason: PartnerMeFailure; messages?: { en: string; ar: string } }

export interface PartnerMeValue {
  state: PartnerMeState
  /** Re-reads `/partner/me` — after a link is accepted, say. Keeps the
   *  current data on screen while it runs. */
  reload: () => Promise<void>
}

function failureOf(error: unknown): PartnerMeState {
  if (error instanceof RepositoryError) {
    if (error.status === 0) return { status: 'failed', reason: 'offline' }
    if (error.code === 'forbidden' && error.field === 'not_a_partner') {
      return { status: 'failed', reason: 'not_a_partner', messages: error.messages }
    }
    if (error.code === 'forbidden' && error.field === 'suspended') {
      return { status: 'failed', reason: 'suspended', messages: error.messages }
    }
  }
  return { status: 'failed', reason: 'error' }
}

const PartnerMeContext = createContext<PartnerMeValue | null>(null)

/** Loads the signed-in partner's own organisation, role and grants once for
 *  the portal. Mounted by `PartnerShell`; every gated partner screen sits
 *  inside it, so `usePartnerMe` is a read, never a second fetch. */
export function PartnerMeProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const userId = user?.id ?? null
  const [state, setState] = useState<PartnerMeState>(() =>
    partnerApi ? { status: 'loading' } : { status: 'failed', reason: 'unavailable' },
  )
  const generation = useRef(0)

  const load = useCallback(async () => {
    if (!partnerApi) return
    const mine = ++generation.current
    try {
      const me = await partnerApi.me()
      if (mine === generation.current) setState({ status: 'ready', me })
    } catch (error) {
      if (mine === generation.current) setState(failureOf(error))
    }
  }, [])

  useEffect(() => {
    if (!partnerApi) return
    setState({ status: 'loading' })
    void load()
    return () => {
      // A reply for a user who has since signed out must not land.
      generation.current += 1
    }
  }, [userId, load])

  const value = useMemo<PartnerMeValue>(() => ({ state, reload: load }), [state, load])
  return <PartnerMeContext.Provider value={value}>{children}</PartnerMeContext.Provider>
}

export function usePartnerMe(): PartnerMeValue {
  const value = useContext(PartnerMeContext)
  if (!value) throw new Error('usePartnerMe must be used within a PartnerShell')
  return value
}

/** The ready organisation, or null while loading or failed. For the chrome,
 *  which renders either way. */
export function usePartnerMeData(): PartnerMe | null {
  const { state } = usePartnerMe()
  return state.status === 'ready' ? state.me : null
}
