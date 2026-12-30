/** The signed-in person's own ways of signing in — the client half of the
 *  two-step routes in `server/src/auth/factor-routes.ts` and of the sign-in
 *  number in `server/src/auth/sign-in-number-routes.ts`.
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

/* Transcribed from `packages/contract/src/entities/auth.ts`. */

export interface SignInNumberStatus {
  /** Masked by the server; null when none is set. */
  number: string | null
  canSendCode: boolean
}

export interface SignInNumberCodeSent {
  challengeId: string
  expiresAt: string
  /** Masked by the server. */
  destination: string
  resendAfterSeconds: number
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
  signInNumber(): Promise<SignInNumberStatus>
  /** Proves the password and texts a code to the new number. Saves nothing. */
  requestSignInNumberCode(input: {
    currentPassword: string
    phone: string
    locale: 'ar' | 'en'
  }): Promise<SignInNumberCodeSent>
  /** Saves the number the code was sent to. */
  confirmSignInNumber(input: { challengeId: string; phone: string; code: string }): Promise<SignInNumberStatus>
  removeSignInNumber(currentPassword: string): Promise<void>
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
    signInNumber: () => request<SignInNumberStatus>(`${root}/sign-in-number`),
    requestSignInNumberCode: (input) => post<SignInNumberCodeSent>('/sign-in-number/request-code', input),
    confirmSignInNumber: (input) => post<SignInNumberStatus>('/sign-in-number/confirm', input),
    removeSignInNumber: async (currentPassword) => {
      await post<unknown>('/sign-in-number/remove', { currentPassword })
    },
  }
}

export const ownSignInApi: OwnSignInApi | null = API_URL ? /* @__PURE__ */ createOwnSignInApi(API_URL) : null
