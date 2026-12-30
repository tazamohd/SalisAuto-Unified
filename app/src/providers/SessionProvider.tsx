import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { QueryClientContext } from '@tanstack/react-query'
import { normalizeLoginPhone } from '@contract/auth'
import {
  DEFAULT_ROLE,
  can,
  canApprove,
  canScreen,
  featureOff,
  fieldHidden,
  isRoleId,
  navFor,
  roleMeta,
} from '@/data/rbac'
import type { Action, NavGroup, Role, RoleId } from '@/data/types'
import { isOrganizationKind, type OrganizationKind } from '@/data/organization-kinds'
import { API_URL, request, setAccessTokenProvider } from '@/data/repository'
import { usePreferences } from './PreferencesProvider'
import { disablePush } from '@/lib/push'
import { authFetch, errorCode, errorMessage } from './auth-fetch'
import { requestPhoneSignInCode, type RequestPhoneCodeResult } from './phone-auth'
import { withRefreshLock } from './refresh-lock'
import { owedStep, withPhoneSteps, withSecondFactor, type PasswordSignInResult, type PhoneSignInResult, type SignInResult } from './sign-in'
import { exchangePasskeyForSession } from './passkey-sign-in'
import type {
  AdoptSession,
  SessionDevice,
  SessionImpersonation,
  SessionUser,
  TokenResponse,
} from './session-types'
import { clearSession as clearTabStorage, clearStored, readStored, writeStored, STORAGE_KEYS } from '@/lib/storage'
/** The role a self-registered account holds: the owner of the organization it
 *  just created, exactly as the server's `POST /auth/register` decides it. Used
 *  only as the fallback when the server returns a role this client does not
 *  know — choosing a role at sign-up would be self-service privilege. */
const REGISTERED_ROLE: RoleId = 'owner'

/** Who is signed in, and what they may do.
 *
 *  Two modes, chosen by whether `VITE_API_URL` is set, because the app has to
 *  keep working with no server at all:
 *
 *  - **Live.** `POST /auth/login` returns an access token and a refresh token.
 *    The role, the name and the entitlements come from `GET /auth/me`, so they
 *    are the server's answer and not a guess. The access token is refreshed
 *    before it expires and the session ends when the server says it has. An
 *    account with an enrolled authenticator is answered with a short ticket
 *    instead, which `verifySecondFactor` redeems for the same pair.
 *  - **Demo.** The design's role-picker: a role id in `localStorage`, no
 *    network, every screen renders. This is what every build does today.
 *
 *  **This provider is not a security boundary and must never be read as one.**
 *  `can`, `canScreen` and `canApprove` decide what a screen *shows*. The API
 *  re-checks every request against the same matrix, and a caller who edits the
 *  role in `localStorage` gets a differently-shaped sidebar and exactly the
 *  same 403s. In live mode the role is not even writable: it comes from a
 *  signed token the client cannot mint.
 *
 *  **Where the tokens live.** The access token is held in memory only — it is
 *  never written to storage, so it does not survive a tab close and cannot be
 *  read out of `localStorage` later. Where the refresh token lives is decided
 *  by the *server's* response, not by a build flag (`AUTH_REFRESH_TRANSPORT`,
 *  S4-T9):
 *
 *  - **Body transport** (the server default). The response carries
 *    `refreshToken` and it is persisted in `localStorage`, because "stay signed
 *    in" is not otherwise implementable in a SPA — a real exposure to XSS,
 *    bounded by the token naming a revocable session row and by reuse
 *    detection killing the whole family.
 *  - **Cookie transport.** The response carries no `refreshToken`; the server
 *    set it as an httpOnly cookie no script can read. Nothing secret is
 *    stored: only `salis-refresh-mode = cookie`, a hint that a cookie session
 *    may exist (the cookie itself is unreadable), so a reload knows to try.
 *    Every auth call already sends `credentials: 'include'`.
 *
 *  **One refresh at a time (DEF-003).** Every full page load spends the
 *  rotating token on mount. `renew` is single-flight within a tab (a ref-held
 *  promise, so StrictMode's double effect joins one request) and serialised
 *  across tabs by a Web Lock (`refresh-lock.ts`), inside which the stored token
 *  is re-read so a tab that waited uses the one the previous tab stored. The
 *  lost-response case — the page that sent the request is gone before the
 *  answer arrives — cannot be fixed on the client at all; the server's reuse
 *  grace window covers it.
 */

/** Persisted refresh token. Deliberately not added to `STORAGE_KEYS`, which
 *  belongs to another agent's module. */
const REFRESH_KEY = 'salis-refresh'

/** Cookie transport's non-secret hint: `'cookie'` when the server keeps the
 *  refresh token in an httpOnly cookie, so this tab cannot see it but a reload
 *  should still try `/auth/refresh`. Never holds a token. */
const REFRESH_MODE_KEY = 'salis-refresh-mode'

/** Demo mode's *account* role, as opposed to the role it is currently acting
 *  as. They differ only for the all-access `test` identity, which is the one
 *  account allowed to walk the product as somebody else. Persisted separately
 *  from `STORAGE_KEYS.role` so a reload does not lose the right to switch
 *  back. */
const BASE_ROLE_KEY = 'salis-base-role'

/** The role that may act as another one. Mirrors the server's
 *  `SWITCHABLE_BASE_ROLE`; `POST /auth/switch-role` refuses for anyone else, so
 *  this only decides whether the control is offered, never whether it works. */
const SWITCHABLE_BASE_ROLE: RoleId = 'test'

/** How long before expiry the access token is renewed. Sixty seconds is enough
 *  for a slow network and short enough that a clock skew does not strand a
 *  session on an expired token. */
const RENEW_MARGIN_SECONDS = 60

export type SessionStatus = 'loading' | 'anonymous' | 'authenticated' | 'expired'

/** What an attempt to exchange the stored refresh token produced.
 *  `offline` is deliberately not `expired`: they need different behaviour and
 *  collapsing them signs people out on a flaky connection. */
type RenewOutcome = 'ok' | 'none' | 'offline' | 'expired'

export type { SignInResult } from './sign-in'
export type {
  SessionDevice,
  SessionImpersonation,
  SessionUser,
  TokenResponse,
} from './session-types'
export type { RequestPhoneCodeResult } from './phone-auth'

export type RegisterInput = {
  name: string
  email: string
  password: string
  phone?: string
  organizationName?: string
  /** What is being registered — garage, fleet operator, insurance company,
   *  spare parts store or supplier. Omitted means garage. Not a role: every
   *  kind's first account is the `owner` of its own tenant. */
  organizationKind?: OrganizationKind
  /** The business's commercial registration number, when it gives one. The
   *  server only checks it is not already held; the claim is made when the
   *  registration is submitted. */
  crNumber?: string
}

export type RegisterResult =
  | { ok: true; role: RoleId; organizationKind: OrganizationKind }
  | { ok: false; message: string; field?: string; messages?: { en: string; ar: string } }

export type SwitchRoleResult = { ok: true; role: RoleId } | { ok: false; message: string }

export type UpdateProfileResult = { ok: true } | { ok: false; message: string }

/** `POST /auth/delete-account`. `reason` names the two refusals the screen
 *  words itself (so they are translated): a wrong password, and being the
 *  organization's last owner. Anything else carries the server's message. */
export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; message: string; reason?: 'password' | 'last_owner' }

export type ChangePasswordResult =
  | { ok: true }
  | { ok: false; message: string; field?: 'current' | 'next' }

export type EndImpersonationResult = { ok: true } | { ok: false; message: string }

interface SessionValue {
  role: RoleId
  roleMeta: Role
  /** Display name for the signed-in user, localized. */
  userName: string
  /** Localized role label, for the sidebar badge. */
  roleLabel: string
  signedIn: boolean
  /** `loading` only ever occurs in live mode, while the stored refresh token is
   *  being exchanged. Demo mode is synchronous. */
  status: SessionStatus
  /** True once a session that existed has ended — expired or revoked. Distinct
   *  from never having signed in, because the two need different screens. */
  expired: boolean
  /** Null in demo mode: there is no server-side user behind a picked role. */
  user: SessionUser | null
  /** The signed-in account must replace its password before anything else
   *  (OC-05/T13). `RequireAccess` sends such a session to
   *  `/force-password-change` rather than letting it collect a 403 from the
   *  first screen it opens. Always false in demo mode, which has no account. */
  mustChangePassword: boolean
  /** True when this session came from the API rather than the role picker. */
  live: boolean
  /** Demo mode's sign-in. `account` is passed when the identity came from the
   *  registration form rather than a role card, so the shell shows the person's
   *  own name instead of the role's demo persona. */
  signIn: (role: RoleId) => void
  /** The account's own role, as opposed to the one it is acting as. */
  baseRole: RoleId
  /** May this account act as another role? True only for the `test` account.
   *  The server refuses everyone else, so this only hides a control. */
  canSwitchRole: boolean
  /** Act as `next`. Live mode asks the server, which re-checks and audits the
   *  switch; demo mode rewrites the stored role. */
  switchRole: (next: RoleId) => Promise<SwitchRoleResult>
  /** `PATCH /auth/me` — the only self-editable field is the display name. */
  updateProfile: (name: string) => Promise<UpdateProfileResult>
  /** `POST /auth/change-password`. Every session is revoked on success,
   *  including this one — the caller is signed out locally right after, same
   *  as `revokeAllDevices` ending its own session when the current device is
   *  among those revoked. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<ChangePasswordResult>
  /** Delete the signed-in account, confirmed with its password. On success
   *  the server has already revoked every session, so this signs out locally
   *  too. Demo builds have no account to delete and say so. */
  deleteAccount: (password: string) => Promise<DeleteAccountResult>
  /** Create an account from scratch and sign in as it. */
  register: (input: RegisterInput) => Promise<RegisterResult>
  /** Live mode. The role in the success case comes from the server's response,
   *  so the caller can route on it without having guessed it from the form. An
   *  enrolled second factor answers with the ticket instead of a session. */
  signInWithPassword: (email: string, password: string, rememberMe?: boolean) => Promise<PasswordSignInResult>
  /** Sign in with a passkey — `POST /auth/biometric/challenge`, the device's
   *  own fingerprint or face check, then `POST /auth/biometric/verify`. The
   *  session it answers is adopted exactly as the password one is, and the
   *  role is the server's, never one this client picks. */
  signInWithPasskey: () => Promise<SignInResult>
  /** Live mode. Redeem that ticket — `POST /auth/2fa/verify` with the ticket
   *  and the authenticator code — and adopt the session it answers with, the
   *  same one password sign-in adopts. */
  verifySecondFactor: (mfaToken: string, code: string) => Promise<SignInResult>
  /** Send a login code through the server's configured SMS transport. */
  requestPhoneSignInCode: (phone: string, locale: 'ar' | 'en', via?: 'sms' | 'whatsapp') => Promise<RequestPhoneCodeResult>
  /** Exchange the SMS code for the same token pair as password sign-in. */
  signInWithPhone: (phone: string, code: string) => Promise<PhoneSignInResult>
  /** Open the account in the organization picked from a phone code's list. */
  choosePhoneOrganization: (choiceToken: string, orgId: string) => Promise<PasswordSignInResult>
  /** `POST /auth/sso/callback`: the provider's `code` + `state` for our tokens. */
  completeSso: (code: string, state: string) => Promise<SignInResult>
  signOut: () => void
  /** Called by anything that receives a 401 from the API, so one rejected
   *  request ends the session rather than every subsequent one failing. */
  reportSessionInvalid: () => void
  /** The signed-in user's devices. Empty in demo mode. */
  listDevices: () => Promise<SessionDevice[]>
  revokeDevice: (id: string) => Promise<boolean>
  revokeAllDevices: () => Promise<number>
  can: (module: string, action: Action) => boolean
  canScreen: (screen: string) => boolean
  /** Is this screen's feature switched off for the tenant? */
  featureOff: (screen: string) => boolean
  canApprove: (amountSar?: number) => boolean
  fieldHidden: (field: string) => boolean
  /** Sidebar filtered to this role. */
  nav: NavGroup[]
  /** Set only while platform support is acting as this user (OC-07). Null for
   *  every ordinary session and in demo mode, where there is no server to be
   *  impersonated through. */
  impersonation: SessionImpersonation | null
  /** Adopt a token pair the server answered with, exactly as every sign-in
   *  does: the refresh token is stored or left to the cookie, the renewal timer
   *  is armed from `expiresIn`, and `/auth/me` is re-read.
   *
   *  The same `adopt` every sign-in path uses, so the refresh token is stored
   *  or left to the cookie exactly as login does, the renewal timer is armed
   *  from the response's own `expiresIn` (which the server caps to the
   *  impersonation window), and `/auth/me` is re-read — which is what fills
   *  `impersonation` and puts the banner on screen.
   *
   *  The operator's own session is replaced rather than held alongside: there
   *  is one refresh cookie and one access token in this tab, and two live
   *  sessions with different authorities sharing them is how a console ends up
   *  acting as the wrong one. Ending the impersonation returns them to login. */
  adoptImpersonation: AdoptSession
  /** The same `adopt`, for the sign-in paths that hand back tokens outside
   *  this provider: customer sign-up (`verify-otp` with `signIn`) and the
   *  passkey and PIN sign-in on the login screen. */
  adoptSession: AdoptSession
  /** The banner's one-click end — `POST /auth/impersonation/end`. On success
   *  the server has revoked every session in the impersonation's family, so
   *  this signs out locally too: the access token still in memory would keep
   *  working until it expired, which is exactly the window the control exists
   *  to close. */
  endImpersonation: () => Promise<EndImpersonationResult>
}

const SessionContext = createContext<SessionValue | null>(null)

const LIVE = API_URL !== ''

export function SessionProvider({ children }: { children: ReactNode }) {
  const { rtl } = usePreferences()

  /* Demo mode's role, and live mode's fallback while nobody is signed in. */
  const [demoRole, setDemoRole] = useState<RoleId>(() => {
    const stored = readStored(STORAGE_KEYS.role)
    return isRoleId(stored) ? stored : DEFAULT_ROLE
  })
  const [demoSignedIn, setDemoSignedIn] = useState(() => isRoleId(readStored(STORAGE_KEYS.role)))

  /* The account's own role in demo mode. Absent for every session that predates
   * role switching, and for one that signed in through a role card, where the
   * account *is* the role — so it falls back to the acting role. */
  const [demoBaseRole, setDemoBaseRole] = useState<RoleId>(() => {
    const stored = readStored(BASE_ROLE_KEY)
    if (isRoleId(stored)) return stored
    const acting = readStored(STORAGE_KEYS.role)
    return isRoleId(acting) ? acting : DEFAULT_ROLE
  })

  const [status, setStatus] = useState<SessionStatus>(LIVE ? 'loading' : 'anonymous')
  const [user, setUser] = useState<SessionUser | null>(null)
  /** The signed-in role's **effective** grants — module → granted letters — as
   *  `GET /auth/me` resolves them from this tenant's `rbac_matrix` overlaid on
   *  static `PERMS`. Drives `can`/`canScreen`/`canApprove`/`nav` so the UI
   *  honours a tenant's overrides the same way the API enforces them. `null`
   *  until `/auth/me` answers (and in demo mode, where there is no server), in
   *  which case the checks fall back to the static table. */
  const [grants, setGrants] = useState<Record<string, string> | null>(null)
  /** The tenant's feature toggles. Null until read, and after a failed read,
   *  which leaves every entry as it was rather than hiding any. */
  const [flags, setFlags] = useState<Record<string, boolean> | null>(null)
  /** OC-07. Read from the same `/auth/me` answer the grants come from — one
   *  request, and the banner cannot disagree with the entitlements it is shown
   *  beside. Cleared whenever the session is not authenticated. */
  const [impersonation, setImpersonation] = useState<SessionImpersonation | null>(null)

  /* In memory only, and in a ref rather than state: the repository reads it on
   * every request, and a re-render between a refresh and the next call would
   * otherwise send the stale one. */
  const accessTokenRef = useRef<string | null>(null)
  const renewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setAccessTokenProvider(() => accessTokenRef.current)
    return () => setAccessTokenProvider(() => null)
  }, [])

  /* Read through the context rather than `useQueryClient`, so a tree mounted
   * without a query client (a narrow test harness) still works. */
  const queryClient = useContext(QueryClientContext)

  const clearSession = useCallback((next: SessionStatus) => {
    /* Every way a session ends comes through here, so this is where the
     * records it fetched go too. The query cache lives above this provider
     * (App.tsx) and outlives the session; without this, the next account to
     * sign in on the same device — a shared workshop tablet — was served the
     * previous account's cached rows for up to `staleTime` without a fetch. */
    queryClient?.clear()
    accessTokenRef.current = null
    if (renewTimer.current) clearTimeout(renewTimer.current)
    renewTimer.current = null
    clearStored(REFRESH_KEY)
    clearStored(REFRESH_MODE_KEY)
    /* A CR number carried from sign-up belongs to that account. Left behind, the
     * next account in this tab would have it filled into its own registration. */
    clearTabStorage(STORAGE_KEYS.pendingCrNumber)
    setUser(null)
    setGrants(null)
    setImpersonation(null)
    setStatus(next)
  }, [queryClient])

  /* `adopt` schedules the next `renew`, and `renew` calls `adopt`. The timer
   * reaches the current `renew` through a ref, so neither function has to name
   * the other in a dependency array and neither can go stale. */
  const renewRef = useRef<() => Promise<RenewOutcome>>(async () => 'none')

  /** Applies a token pair and schedules the next renewal. */
  const adopt = useCallback((tokens: TokenResponse) => {
    accessTokenRef.current = tokens.accessToken
    if (tokens.refreshToken) {
      /* Body transport: unchanged. */
      writeStored(REFRESH_KEY, tokens.refreshToken)
      clearStored(REFRESH_MODE_KEY)
    } else {
      /* Cookie transport: the token is in an httpOnly cookie. Any copy a
       * body-mode session left behind is deleted — the server has just moved
       * it into the cookie — and only the non-secret hint is kept. */
      clearStored(REFRESH_KEY)
      writeStored(REFRESH_MODE_KEY, 'cookie')
    }
    setUser(tokens.user)
    setStatus('authenticated')
    if (renewTimer.current) clearTimeout(renewTimer.current)
    const delay = Math.max(5, tokens.expiresIn - RENEW_MARGIN_SECONDS) * 1000
    renewTimer.current = setTimeout(() => void renewRef.current(), delay)
  }, [])

  /* The refresh in flight in this tab, if any. A ref rather than module state:
   * StrictMode's simulated unmount/remount keeps refs, so its double effect
   * joins one request — and module state would leak between test renders and
   * between two providers on one page. */
  const inflight = useRef<Promise<RenewOutcome> | null>(null)

  /** Exchanges the stored refresh token. Rotating, so the stored value is
   *  replaced every time — a refresh token is spent by using it. Single-flight:
   *  a second caller while one is running gets the same promise. */
  const renew = useCallback((): Promise<RenewOutcome> => {
    if (inflight.current) return inflight.current
    const run = withRefreshLock(async (): Promise<RenewOutcome> => {
      /* Read *inside* the lock: a tab that waited for another tab's refresh
       * must present the token that tab just stored, not the one it spent. */
      const refreshToken = readStored(REFRESH_KEY)
      const cookieSession = readStored(REFRESH_MODE_KEY) === 'cookie'
      if (!refreshToken && !cookieSession) return 'none'
      const result = await authFetch('/refresh', {
        method: 'POST',
        /* A stored token is sent even under cookie transport: that is the
         * one-time move of a body-mode token into the cookie. */
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        csrf: true,
      })
      if (result.status === 0) {
        /* A network failure is not a revocation. Ending the session on one would
         * sign people out every time a train goes into a tunnel. The stored token
         * is left alone so the next attempt can still use it. */
        return 'offline'
      }
      if (!result.ok) {
        clearSession('expired')
        return 'expired'
      }
      adopt(result.body as TokenResponse)
      return 'ok'
    })
    const shared = run.finally(() => {
      inflight.current = null
    })
    inflight.current = shared
    return shared
  }, [adopt, clearSession])

  useEffect(() => {
    renewRef.current = renew
  }, [renew])

  useEffect(() => {
    if (!LIVE) return
    let cancelled = false
    void (async () => {
      const outcome = await renew()
      if (cancelled) return
      /* `expired` has already set its own status. `none` means nobody was
       * signed in; `offline` means we could not tell, and the honest state for
       * "we could not tell" is signed out rather than a spinner that never
       * resolves. */
      if (outcome === 'none' || outcome === 'offline') setStatus('anonymous')
    })()
    return () => {
      cancelled = true
      if (renewTimer.current) clearTimeout(renewTimer.current)
    }
  }, [renew])

  /* Effective grants follow the live session. `GET /auth/me` returns the
   * signed-in role's effective permission row (static `PERMS` overlaid by this
   * tenant's `rbac_matrix`), and the checks below read it so the UI hides and
   * disables by the same table the API enforces. Re-fetched when the *account*
   * or the role changes (a role switch issues a new token and flips
   * `user.role`); cleared whenever the session is not authenticated. A failed
   * fetch leaves the checks on the static fallback rather than locking the app
   * down.
   *
   * **The account is a dependency, not only the role.** Two people in one
   * workshop can hold the same role, and a device handed from one to the
   * other must not show the first one's grants: the grants belong to the
   * account, and the server resolves them per account. Keying this on the role
   * alone left the previous account's grants, flags and impersonation banner
   * on screen after the switch — the role was unchanged, so nothing refetched.
   * `user.id` is what names the account, and it changes on every switch. */
  useEffect(() => {
    if (!LIVE) return
    const token = accessTokenRef.current
    if (status !== 'authenticated' || !token) {
      setGrants(null)
      setImpersonation(null)
      return
    }
    let cancelled = false
    void (async () => {
      const result = await authFetch('/me', { token })
      if (cancelled || !result.ok) return
      const body = result.body as {
        entitlements?: { modules?: Record<string, string> } | null
        impersonation?: SessionImpersonation | null
      }
      setGrants(body.entitlements?.modules ?? null)
      /* OC-07. A server that does not send the key at all (an older build) is
       * read as "no impersonation" rather than left at whatever the previous
       * answer was, so the banner cannot outlive the session it described. */
      setImpersonation(body.impersonation ?? null)
    })()
    return () => {
      cancelled = true
    }
  }, [status, user?.id, user?.role])

  /* Feature toggles follow the session the same way grants do — and on the
   * same key, the account as well as the role, for the same reason. A failed
   * read is not "everything off": the sidebar stays as the static table
   * shapes it. */
  useEffect(() => {
    if (!LIVE) return
    const token = accessTokenRef.current
    if (status !== 'authenticated' || !token) {
      setFlags(null)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const body = await request<{ flags?: Record<string, boolean> } | null>(
          `${API_URL.replace(/\/$/, '')}/feature-flags`,
          { token },
        )
        if (cancelled) return
        setFlags(body?.flags ?? null)
      } catch {
        /* A refusal or an unreachable server: keep the static sidebar. */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [status, user?.id, user?.role])

  const signIn = useCallback((next: RoleId) => {
    /* Demo mode only. In live mode the role comes from a signed token and this
     * is deliberately inert — a role picker that silently overrode a real
     * session would be a privilege-escalation button. */
    if (LIVE) return
    writeStored(STORAGE_KEYS.role, next)
    /* Signing in through a role card makes the account *be* that role: it is
     * not an all-access account acting as one, so the right to switch has to be
     * re-earned by signing in as `test` rather than left over from a previous
     * session. */
    writeStored(BASE_ROLE_KEY, next)
    setDemoRole(next)
    setDemoBaseRole(next)
    setDemoSignedIn(true)
  }, [])

  /* Login and the SSO callback answer the same `TokenResponse`, adopted alike. */
  const exchangeForSession = useCallback(
    async (path: string, body: unknown, refused: string): Promise<SignInResult> => {
      if (!LIVE) {
        return {
          ok: false,
          message: 'This build has no API configured, so there is no account to sign in to.',
          code: 'unsupported',
        }
      }
      const result = await authFetch(path, { method: 'POST', body: JSON.stringify(body) })
      if (!result.ok) {
        return {
          ok: false,
          message: result.status === 0 ? 'The server could not be reached.' : errorMessage(result.body, refused),
          code: result.status === 0 ? 'network' : errorCode(result.body, 'unauthenticated'),
          ...(result.status === 429 && result.retryAfter ? { lockedForSeconds: result.retryAfter } : {}),
        }
      }
      /* A 200 that still owes a step has no tokens to adopt. */
      const owed = owedStep(result.body)
      if (owed) return owed
      const tokens = result.body as TokenResponse
      adopt(tokens)
      /* `isRoleId`: an unknown role is never treated as a known one. */
      return {
        ok: true,
        role: isRoleId(tokens.user?.role) ? tokens.user.role : DEFAULT_ROLE,
        mustChangePassword: tokens.user?.mustChangePassword === true,
      }
    },
    [adopt],
  )
  const signInWithPassword = useCallback(
    async (email: string, password: string, rememberMe = false): Promise<PasswordSignInResult> => {
      // A second factor keeps the "Remember me" choice on its ticket.
      const body = { email, password, rememberMe }
      const result = await exchangeForSession('/login', body, 'That email or password is not correct.')
      /* The password was right and the server owes a code: the ticket is this
       * step's outcome, as it is for a phone code. */
      return withSecondFactor(result)
    },
    [exchangeForSession],
  )

  /* A passkey sign-in: the server's challenge, the device's own fingerprint
   * or face check, and the server's verification of the assertion. Nothing
   * here decides whether it worked — the session exists because the server
   * answered 200 with a token pair, and the role in it is the server's. */
  const signInWithPasskey = useCallback(async (): Promise<SignInResult> => {
    const result = await exchangePasskeyForSession()
    if (!result.ok) return { ok: false, message: result.message, code: result.code }
    adopt(result.tokens)
    return {
      ok: true,
      role: isRoleId(result.tokens.user?.role) ? result.tokens.user.role : DEFAULT_ROLE,
      mustChangePassword: result.tokens.user?.mustChangePassword === true,
    }
  }, [adopt])
  const verifySecondFactor = useCallback((mfaToken: string, code: string) =>
    exchangeForSession('/2fa/verify', { mfaToken, code }, 'That code is not correct.'), [exchangeForSession])
  const signInWithPhone = useCallback(
    async (phone: string, code: string): Promise<PhoneSignInResult> => {
      const destination = normalizeLoginPhone(phone)
      if (!destination) {
        return { ok: false, message: 'That phone number or code is not correct.', code: 'bad_request' }
      }
      /* One factor, like a password: an enrolled authenticator is still owed. */
      const body = { destination, otp: code, purpose: 'login' }
      return withPhoneSteps(await exchangeForSession('/verify-otp', body, 'That phone number or code is not correct.'))
    },
    [exchangeForSession],
  )
  const choosePhoneOrganization = useCallback(async (choiceToken: string, orgId: string) =>
    withSecondFactor(await exchangeForSession('/verify-otp/organization', { choiceToken, orgId }, 'That sign-in has expired. Request a new code.')), [exchangeForSession])
  const completeSso = useCallback((code: string, state: string) =>
    exchangeForSession('/sso/callback', { code, state }, 'Single sign-on was refused.'), [exchangeForSession])

  const signOut = useCallback(() => {
    if (LIVE) {
      /* Take this phone off the push registry while the access token that
       * authorises it still exists — a shared workshop device must stop
       * receiving the previous user's alerts. Fire and forget, like logout. */
      void disablePush({ apiUrl: API_URL, accessToken: accessTokenRef.current })
      const refreshToken = readStored(REFRESH_KEY)
      const cookieSession = readStored(REFRESH_MODE_KEY) === 'cookie'
      if (refreshToken || cookieSession) {
        /* Fire and forget: the local session ends whether or not the server is
         * reachable, and the token is spent server-side when it is. Under
         * cookie transport the body is empty; the cookie is the token, and the
         * server clears it. */
        void authFetch('/logout', {
          method: 'POST',
          body: JSON.stringify(refreshToken ? { refreshToken } : {}),
          csrf: true,
        })
      }
      clearSession('anonymous')
      return
    }
    clearStored(STORAGE_KEYS.role)
    clearStored(BASE_ROLE_KEY)
    setDemoRole(DEFAULT_ROLE)
    setDemoBaseRole(DEFAULT_ROLE)
    setDemoSignedIn(false)
  }, [clearSession])

  const reportSessionInvalid = useCallback(() => {
    if (!LIVE) return
    clearSession('expired')
  }, [clearSession])

  const switchRole = useCallback(
    async (next: RoleId): Promise<SwitchRoleResult> => {
      if (!isRoleId(next)) return { ok: false, message: 'That is not a role this system defines.' }

      if (!LIVE) {
        if (demoBaseRole !== SWITCHABLE_BASE_ROLE) {
          return { ok: false, message: 'This account may not act as another role.' }
        }
        /* Only the acting role moves. The base role stays `test`, which is what
         * lets the tester come back from a role that could not have got here. */
        writeStored(STORAGE_KEYS.role, next)
        setDemoRole(next)
        return { ok: true, role: next }
      }

      if (!accessTokenRef.current) return { ok: false, message: 'You are not signed in.' }
      const result = await authFetch('/switch-role', {
        method: 'POST',
        body: JSON.stringify({ role: next }),
        token: accessTokenRef.current,
      })
      if (result.status === 401) reportSessionInvalid()
      if (!result.ok) {
        return {
          ok: false,
          message:
            result.status === 0
              ? 'The server could not be reached.'
              : errorMessage(result.body, 'That role switch was refused.'),
        }
      }
      /* The server answers with a fresh token pair carrying the acting role —
       * adopting it is what stops the app from spending the rest of the access
       * token's life claiming the previous one. */
      const tokens = result.body as TokenResponse
      adopt(tokens)
      return { ok: true, role: isRoleId(tokens.user?.role) ? tokens.user.role : next }
    },
    [adopt, demoBaseRole, reportSessionInvalid],
  )

  const updateProfile = useCallback(
    async (name: string): Promise<UpdateProfileResult> => {
      if (!LIVE) return { ok: false, message: 'Set the API URL to update your profile.' }
      if (!accessTokenRef.current) return { ok: false, message: 'You are not signed in.' }
      const result = await authFetch('/me', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
        token: accessTokenRef.current,
      })
      if (result.status === 401) reportSessionInvalid()
      if (!result.ok) {
        return {
          ok: false,
          message:
            result.status === 0
              ? 'The server could not be reached.'
              : errorMessage(result.body, 'That update was refused.'),
        }
      }
      const body = result.body as { user?: SessionUser }
      if (body.user) setUser(body.user)
      return { ok: true }
    },
    [reportSessionInvalid],
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ChangePasswordResult> => {
      if (!LIVE) return { ok: false, message: 'Set the API URL to change your password.' }
      if (!accessTokenRef.current) return { ok: false, message: 'You are not signed in.' }
      const result = await authFetch('/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
        token: accessTokenRef.current,
      })
      if (!result.ok) {
        const body = result.body as { error?: { message?: string; field?: string } } | null
        const field = body?.error?.field
        return {
          ok: false,
          message:
            result.status === 0
              ? 'The server could not be reached.'
              : errorMessage(result.body, 'That password change was refused.'),
          field: field === 'current' || field === 'next' ? field : undefined,
        }
      }
      /* The server just revoked every session, this one included — the token
       * this request was authorized with is already dead. Ending the session
       * locally is catching up to what the server already did, not choosing
       * to sign out. */
      clearSession('anonymous')
      return { ok: true }
    },
    [clearSession],
  )

  const deleteAccount = useCallback(
    async (password: string): Promise<DeleteAccountResult> => {
      if (!LIVE) return { ok: false, message: 'This demo has no account to delete.' }
      if (!accessTokenRef.current) return { ok: false, message: 'You are not signed in.' }
      const result = await authFetch('/delete-account', {
        method: 'POST',
        body: JSON.stringify({ password }),
        token: accessTokenRef.current,
      })
      if (!result.ok) {
        const body = result.body as { error?: { field?: string } } | null
        return {
          ok: false,
          message:
            result.status === 0
              ? 'The server could not be reached.'
              : errorMessage(result.body, 'Your account could not be deleted.'),
          reason:
            body?.error?.field === 'password' ? 'password' : result.status === 409 ? 'last_owner' : undefined,
        }
      }
      /* The server removed this device's push registration with the account;
       * this stops the platform delivering to it and forgets the token. No
       * access token is passed — there is no server row left to delete. */
      void disablePush({ apiUrl: API_URL, accessToken: null })
      clearSession('anonymous')
      return { ok: true }
    },
    [clearSession],
  )

  const register = useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      /* Registration is the server's: it creates the organization, its main
       * branch and the owner, inside one transaction. There is no local
       * substitute. The directory of `localStorage` identities that used to
       * stand in here is gone — it stored no password, granted a role the
       * client chose, and let a build with no API pretend it had accounts. */
      if (!LIVE) {
        return {
          ok: false,
          message: 'This build has no API configured, so no account can be created.',
        }
      }

      const result = await authFetch('/register', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      if (!result.ok) {
        const body = result.body as {
          error?: { message?: string; field?: string; messages?: { en: string; ar: string } }
        } | null
        return {
          ok: false,
          message:
            result.status === 0
              ? 'The server could not be reached.'
              : errorMessage(result.body, 'That registration was refused.'),
          field: body?.error?.field,
          messages: body?.error?.messages,
        }
      }
      const tokens = result.body as TokenResponse & { organizationKind?: unknown }
      adopt(tokens)
      /* The server echoes the kind it stored (`POST /auth/register`), which is
       * the one the form sent or `garage`; it is read back rather than assumed
       * so the landing screen follows what was actually recorded. */
      const echoed = tokens.organizationKind
      return {
        ok: true,
        role: isRoleId(tokens.user?.role) ? tokens.user.role : REGISTERED_ROLE,
        organizationKind: isOrganizationKind(echoed) ? echoed : (input.organizationKind ?? 'garage'),
      }
    },
    [adopt],
  )

  const listDevices = useCallback(async (): Promise<SessionDevice[]> => {
    if (!LIVE || !accessTokenRef.current) return []
    const result = await authFetch('/sessions', { token: accessTokenRef.current })
    /* A 401 here is the server saying this session is over — most likely
     * because an administrator revoked it. One rejected request ends the
     * session rather than every subsequent one failing on its own. */
    if (result.status === 401) reportSessionInvalid()
    if (!result.ok) return []
    return ((result.body as { sessions?: SessionDevice[] }).sessions ?? []).slice()
  }, [reportSessionInvalid])

  const revokeDevice = useCallback(
    async (id: string): Promise<boolean> => {
      if (!LIVE || !accessTokenRef.current) return false
      const result = await authFetch(`/sessions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        token: accessTokenRef.current,
      })
      if (result.status === 401) reportSessionInvalid()
      return result.ok
    },
    [reportSessionInvalid],
  )

  const revokeAllDevices = useCallback(async (): Promise<number> => {
    if (!LIVE || !accessTokenRef.current) return 0
    const result = await authFetch('/sessions/revoke-all', {
      method: 'POST',
      body: JSON.stringify({}),
      token: accessTokenRef.current,
    })
    if (!result.ok) return 0
    const revoked = (result.body as { revoked?: number }).revoked ?? 0
    clearSession('anonymous')
    return revoked
  }, [clearSession])

  /** OC-07. `POST /auth/impersonation/end`, then sign out locally.
   *
   *  Signing out is not an extra courtesy, it is the point: the server revokes
   *  every session in the impersonation's family, but the access token already
   *  in memory keeps working until its own `exp` — which is the window a
   *  one-click control exists to close. The session that ran under somebody
   *  else's identity therefore ends here and now, and the operator is returned
   *  to login rather than left holding a token whose authority has gone.
   *
   *  Demo mode has no server to be impersonated through, so there is nothing
   *  to end and it says so rather than pretending to have done something. */
  const endImpersonation = useCallback(async (): Promise<EndImpersonationResult> => {
    if (!LIVE || !accessTokenRef.current) {
      return { ok: false, message: 'There is no impersonation to end in this build.' }
    }
    const result = await authFetch('/impersonation/end', {
      method: 'POST',
      body: JSON.stringify({}),
      token: accessTokenRef.current,
    })
    if (!result.ok) {
      return { ok: false, message: errorMessage(result.body, 'The impersonation could not be ended.') }
    }
    clearSession('anonymous')
    return { ok: true }
  }, [clearSession])

  const role: RoleId = LIVE ? (user?.role ?? DEFAULT_ROLE) : demoRole
  const baseRole: RoleId = LIVE
    ? (isRoleId(user?.baseRole) ? user.baseRole : (user?.role ?? DEFAULT_ROLE))
    : demoBaseRole
  const signedIn = LIVE ? status === 'authenticated' : demoSignedIn

  const value = useMemo<SessionValue>(() => {
    const meta = roleMeta(role)
    return {
      role,
      roleMeta: meta,
      userName: LIVE
        ? (user?.name ?? meta.label)
        : /* The fixture build has no account behind the picked role, so the
           * role's own persona is the only name there is. */
          (rtl ? meta.demo.ar : meta.demo.name),
      roleLabel: rtl ? meta.ar : meta.label,
      signedIn,
      status: LIVE ? status : demoSignedIn ? 'authenticated' : 'anonymous',
      expired: status === 'expired',
      user,
      /* Only ever true for a live session: demo mode has no account, so there
       * is no password for an administrator to have reset. */
      mustChangePassword: LIVE && user?.mustChangePassword === true,
      live: LIVE,
      signIn,
      baseRole,
      canSwitchRole: baseRole === SWITCHABLE_BASE_ROLE,
      switchRole,
      updateProfile,
      changePassword,
      deleteAccount,
      register,
      signInWithPassword,
      signInWithPasskey,
      verifySecondFactor,
      requestPhoneSignInCode,
      signInWithPhone,
      choosePhoneOrganization,
      completeSso,
      signOut,
      reportSessionInvalid,
      listDevices,
      revokeDevice,
      revokeAllDevices,
      can: (module, action) => can(module, action, role, grants ?? undefined),
      canScreen: (screen) => canScreen(screen, role, grants ?? undefined),
      featureOff: (screen) => featureOff(screen, flags ?? undefined),
      canApprove: (amountSar) => canApprove(role, amountSar, 'approvals', grants ?? undefined),
      fieldHidden: (field) => fieldHidden(field, role),
      nav: navFor(role, undefined, grants ?? undefined, flags ?? undefined),
      impersonation,
      adoptImpersonation: adopt,
      adoptSession: adopt,
      endImpersonation,
    }
  }, [
    role,
    grants,
    flags,
    baseRole,
    switchRole,
    updateProfile,
    changePassword,
    deleteAccount,
    register,
    rtl,
    signedIn,
    status,
    demoSignedIn,
    user,
    signIn,
    signInWithPassword,
    signInWithPasskey,
    verifySecondFactor,
    requestPhoneSignInCode,
    signInWithPhone,
    choosePhoneOrganization,
    completeSso,
    signOut,
    reportSessionInvalid,
    listDevices,
    revokeDevice,
    revokeAllDevices,
    impersonation,
    adopt,
    endImpersonation,
  ])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used within a SessionProvider')
  return value
}
