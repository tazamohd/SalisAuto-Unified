/** The auth screens' own calls, split out of `build-registry.mjs` so a test can
 *  show each pattern crediting the screen that makes the call and nothing else
 *  (`tests/unit/auth-endpoints.test.ts`).
 *
 *  None of these goes through a collection hook or a `data/repository`
 *  accessor: `Login` signs in through `useSession()`'s `signInWithPassword`
 *  (`POST /auth/login`), `OTPVerification` posts to the two OTP routes with
 *  `fetch`, and so on. Matched on the call or the literal route, never on a
 *  word — and never on a bare path, because `Login` links to
 *  `/forgot-password` without calling it.
 */
export const AUTH_ENDPOINT_CALLS = [
  [/\bsignInWithPassword\(/, 'auth/login'],
  [/\/auth\/verify-otp/, 'auth/verify-otp'],
  [/\/auth\/request-otp/, 'auth/request-otp'],
  /* The website's lead forms (Book Demo, Contact, Request Demo) submit to the
   * public, rate-limited `POST /public/leads` through the one shared
   * `submitPublicLead()` (`data/public-leads.ts`); reading them as
   * content-only hid a real write behind the CONTENT_ONLY label. */
  [/\/public\/leads|\bsubmitPublicLead\(/, 'public/leads'],
  /* Biometric Setup enrols a passkey through `lib/passkeyEnrolment.ts`
   * (`POST /auth/biometric/enrol` + `/enrol/verify`). */
  [/\benrolPasskey\(/, 'auth/biometric/enrol'],
  /* SSO Login starts OIDC with `POST /auth/sso/start` (`lib/ssoSignIn.ts`) and
   * finishes it with `POST /auth/sso/callback` (`completeSso`). */
  [/\bstartSso\(|\bcompleteSso\(/, 'auth/sso'],
  /* Forgot and Reset Password post through `PasswordScreens.tsx`'s file-local
   * `postAuth(path)`, which prefixes `/auth`; the call names its route. */
  [/\/auth\/forgot-password|\bpostAuth\(\s*['"]\/forgot-password['"]/, 'auth/forgot-password'],
  [/\/auth\/reset-password|\bpostAuth\(\s*['"]\/reset-password['"]/, 'auth/reset-password'],
  /* Invite Acceptance reads the invite when the page opens
   * (`GET /auth/invite/:token`, through `fetchInvite`) and then accepts it
   * (`POST /auth/invite/:token/accept`). The read is real, so this label is
   * deliberately NOT write-only. */
  [/\/auth\/invite\/|\bfetchInvite\(/, 'auth/invite'],
]

/** Labels above whose screens fire a write and load nothing when they open:
 *  loading, empty and error are states of a read, so for these they are
 *  'N/A' rather than owed. `auth/invite` is not here — it is a read. */
export const AUTH_WRITE_ONLY_SOURCES = [
  'auth/login', 'auth/verify-otp', 'auth/request-otp',
  'auth/forgot-password', 'auth/reset-password',
]

/** The labels a source credits, in table order. */
export const authEndpointsIn = (src) =>
  AUTH_ENDPOINT_CALLS.filter(([pattern]) => pattern.test(src)).map(([, label]) => label)
