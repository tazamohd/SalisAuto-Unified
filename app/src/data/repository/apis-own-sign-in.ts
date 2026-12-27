/** The signed-in person's own ways of signing in — the client half of the
 *  two-step routes in `server/src/auth/factor-routes.ts`.
 *
 *  Not re-exported by `../repository.ts`, for the reason that file gives for
 *  the registration client: only the lazily loaded profile page needs it, so it
 *  stays out of the entry chunk.
 *
 *  What `enrolTwoStep`, `confirmTwoStep` and `newRecoveryCodes` answer is shown
 *  to its owner once. Callers keep it in component state only: never in a query
 *  cache, storage, a toast, a log or the address bar. */
import { API_URL } from './active'
import { request } from './http'

export interface TwoStepStatus {
  /** False when the server has no key to encrypt authenticator secrets with. */
  configured: boolean
  enabled: boolean
  /** Started but not confirmed. Starting again replaces it. */
  pending: boolean
  recoveryCodesLeft: number
}

export interface TwoStepEnrolment {
  secret: string
  otpauthUri: string
}

export interface OwnSignInApi {
  twoStep(): Promise<TwoStepStatus>
  enrolTwoStep(): Promise<TwoStepEnrolment>
  /** Turns it on. Answers the recovery codes, this once. */
  confirmTwoStep(code: string): Promise<string[]>
  /** Takes a code from the authenticator app, or a recovery code. */
  disableTwoStep(code: string): Promise<void>
  /** Takes a code from the authenticator app; the old codes stop working. */
  newRecoveryCodes(code: string): Promise<string[]>
}

export function createOwnSignInApi(baseUrl: string): OwnSignInApi {
  const root = `${baseUrl.replace(/\/$/, '')}/auth`
  const post = <T>(path: string, body: unknown) =>
    request<T>(`${root}${path}`, { method: 'POST', body: JSON.stringify(body) })
  return {
    twoStep: () => request<TwoStepStatus>(`${root}/2fa`),
    enrolTwoStep: () => post<TwoStepEnrolment>('/2fa/enrol', {}),
    confirmTwoStep: async (code) =>
      (await post<{ recoveryCodes: string[] }>('/2fa/confirm', { code })).recoveryCodes,
    disableTwoStep: async (code) => {
      await post<unknown>('/2fa/disable', { code })
    },
    newRecoveryCodes: async (code) =>
      (await post<{ recoveryCodes: string[] }>('/2fa/recovery-codes', { code })).recoveryCodes,
  }
}

export const ownSignInApi: OwnSignInApi | null = API_URL ? createOwnSignInApi(API_URL) : null
