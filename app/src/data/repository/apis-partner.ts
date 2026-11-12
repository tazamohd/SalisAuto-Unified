/** The partner-portal API client (fleet, supplier and insurer organisations).
 *
 *  Three audiences, one module:
 *
 *   - `partnerPublicApi` — no session: the sign-up application, the commercial
 *     registry look-up, and the invite preview/accept. Every call is
 *     `anonymous`, so a staff member signed in on the same browser never leaks
 *     a session into a public form;
 *   - `partnerAuthApi` — the sign-in. The shared session layer's password
 *     sign-in has no second-factor step and no organisation hint, and a
 *     partner account needs both, so the two calls live here and the token
 *     pair they return is handed to the session with `adoptSignIn`;
 *   - `partnerApi` — the signed-in partner's own routes (`/partner/**`).
 *
 *  None has a fixture mock, for the reason `registrationApi` gives: an
 *  invented organisation or a fabricated "verified" registry answer is exactly
 *  what these screens exist to prevent. Without `VITE_API_URL` every client is
 *  null and the screen says so.
 *
 *  Types are the contract's, imported type-only so the app takes no runtime
 *  dependency on zod. Like `apis-registration`, this module is imported
 *  directly by the partner screens rather than through `repository.ts`, so it
 *  lands in their lazy chunk and not in the entry chunk `check-bundle` holds.
 *
 *  **Where a portal agent adds a call:** one function on `partnerApi`, typed
 *  with the contract entity. Do not build a second client. */
import type {
  PartnerApplication,
  PartnerApplicationCreate,
  PartnerApplicationCreated,
  PartnerDirectoryEntry,
  PartnerDocumentType,
  PartnerInvite,
  PartnerInviteAccept,
  PartnerInviteCreate,
  PartnerInvitePreview,
  PartnerLinkedWorkshop,
  PartnerMe,
  PartnerMember,
  PartnerMemberUpdate,
  PartnerRegistryLookupResult,
  PartnerWorkshopLink,
} from '@contract'
import { API_URL } from './active'
import { createFleetPartnerApi, type FleetPartnerApi } from './apis-partner-fleet'
import { request } from './http'

/** The header that carries the application's bearer token. Restated from the
 *  contract's `PARTNER_APPLICATION_TOKEN_HEADER` so the value is not imported
 *  at runtime. */
const APPLICATION_TOKEN_HEADER = 'x-application-token'

export type {
  PartnerApplication,
  PartnerApplicationCreate,
  PartnerApplicationCreated,
  PartnerDirectoryEntry,
  PartnerInvite,
  PartnerInviteCreate,
  PartnerInvitePreview,
  PartnerLinkedWorkshop,
  PartnerMe,
  PartnerMember,
  PartnerRegistryLookupResult,
  PartnerWorkshopLink,
}

const root = (path: string): string => `${API_URL.replace(/\/$/, '')}${path}`

const json = (body: unknown): string => JSON.stringify(body)

/** A token pair as `/auth/login` and `/auth/2fa/verify` answer it. */
export interface PartnerTokenPair {
  accessToken: string
  refreshToken?: string
  expiresIn: number
  user: {
    id: string
    email: string
    name: string
    role: string
    orgId: string
    branchId: string | null
    [key: string]: unknown
  }
}

/** Step one of the sign-in: either a session, or a ticket for the second factor. */
export type PartnerLoginResult =
  | { mfaRequired: false; tokens: PartnerTokenPair }
  | { mfaRequired: true; mfaToken: string; methods: readonly ('totp' | 'recovery_code')[] }

interface MfaChallengeBody {
  mfaRequired: true
  mfaToken: string
  methods: ('totp' | 'recovery_code')[]
}

function isChallenge(body: PartnerTokenPair | MfaChallengeBody): body is MfaChallengeBody {
  return 'mfaRequired' in body && body.mfaRequired === true
}

export interface PartnerAuthApi {
  /** `POST /auth/login`. `orgSlug` is the hint the server asks for when one
   *  address exists in more than one organisation. */
  login(input: { email: string; password: string; orgSlug?: string }): Promise<PartnerLoginResult>
  /** `POST /auth/2fa/verify` — redeems the ticket with an authenticator or recovery code. */
  verifyMfa(input: { mfaToken: string; code: string }): Promise<PartnerTokenPair>
  /** `POST /auth/forgot-password`. Always answers the same, so it cannot be used to probe addresses. */
  forgotPassword(email: string): Promise<void>
}

export interface PartnerPublicApi {
  registryLookup(input: { crNumber: string; name?: string }): Promise<PartnerRegistryLookupResult>
  createApplication(input: PartnerApplicationCreate): Promise<PartnerApplicationCreated>
  getApplication(id: string, accessToken: string): Promise<PartnerApplication>
  uploadDocument(id: string, accessToken: string, type: PartnerDocumentType, file: File): Promise<PartnerApplication>
  submitApplication(id: string, accessToken: string): Promise<PartnerApplication>
  previewInvite(token: string): Promise<PartnerInvitePreview>
  acceptInvite(token: string, input: PartnerInviteAccept): Promise<{ email: string; organizationSlug: string }>
}

export interface PartnerTeam {
  members: PartnerMember[]
  invites: PartnerInvite[]
}

export interface PartnerApi extends FleetPartnerApi {
  me(): Promise<PartnerMe>
  /** `POST /auth/2fa/enrol` — a pending authenticator secret, shown once. */
  startTotpEnrolment(): Promise<{ secret: string; otpauthUri: string }>
  /** `POST /auth/2fa/confirm` — the first correct code turns two-step on and
   *  returns the recovery codes, which are never shown again. */
  confirmTotpEnrolment(code: string): Promise<{ recoveryCodes: string[] }>
  team(): Promise<PartnerTeam>
  createInvite(input: PartnerInviteCreate): Promise<PartnerInvite>
  resendInvite(id: string): Promise<PartnerInvite>
  revokeInvite(id: string): Promise<PartnerInvite>
  updateMember(id: string, input: PartnerMemberUpdate): Promise<void>
  links(): Promise<PartnerWorkshopLink[]>
  workshops(): Promise<PartnerDirectoryEntry[]>
  /** Ask a workshop (by its public slug) to link with this partner. */
  requestLink(workshopSlug: string): Promise<{ id: string; status: string }>
  respondToLink(id: string, decision: 'accept' | 'decline'): Promise<{ id: string; status: string }>
  revokeLink(id: string): Promise<{ id: string; status: string }>
}

function createPartnerAuthApi(): PartnerAuthApi {
  return {
    async login(input) {
      const body = await request<PartnerTokenPair | MfaChallengeBody>(root('/auth/login'), {
        method: 'POST',
        body: json(input),
        anonymous: true,
      })
      if (isChallenge(body)) return { mfaRequired: true, mfaToken: body.mfaToken, methods: body.methods }
      return { mfaRequired: false, tokens: body }
    },
    verifyMfa: (input) =>
      request<PartnerTokenPair>(root('/auth/2fa/verify'), { method: 'POST', body: json(input), anonymous: true }),
    async forgotPassword(email) {
      await request<unknown>(root('/auth/forgot-password'), { method: 'POST', body: json({ email }), anonymous: true })
    },
  }
}

function createPartnerPublicApi(): PartnerPublicApi {
  const base = '/public/partner-applications'
  const tokenHeaders = (accessToken: string): Record<string, string> => ({ [APPLICATION_TOKEN_HEADER]: accessToken })
  return {
    registryLookup: (input) =>
      request<PartnerRegistryLookupResult>(root(`${base}/registry-lookup`), {
        method: 'POST',
        body: json(input),
        anonymous: true,
      }),
    createApplication: (input) =>
      request<PartnerApplicationCreated>(root(base), { method: 'POST', body: json(input), anonymous: true }),
    async getApplication(id, accessToken) {
      const { application } = await request<{ application: PartnerApplication }>(root(`${base}/${id}`), {
        headers: tokenHeaders(accessToken),
        anonymous: true,
      })
      return application
    },
    async uploadDocument(id, accessToken, type, file) {
      const form = new FormData()
      form.append('file', file)
      const { application } = await request<{ application: PartnerApplication }>(
        root(`${base}/${id}/documents?type=${encodeURIComponent(type)}`),
        // `request` leaves the content type alone for a FormData body, so the
        // browser writes the multipart boundary itself.
        { method: 'POST', body: form, headers: tokenHeaders(accessToken), anonymous: true },
      )
      return application
    },
    async submitApplication(id, accessToken) {
      const { application } = await request<{ application: PartnerApplication }>(root(`${base}/${id}/submit`), {
        method: 'POST',
        headers: tokenHeaders(accessToken),
        anonymous: true,
      })
      return application
    },
    async previewInvite(token) {
      const { invite } = await request<{ invite: PartnerInvitePreview }>(
        root(`/public/partner-invites/${encodeURIComponent(token)}`),
        { anonymous: true },
      )
      return invite
    },
    acceptInvite: (token, input) =>
      request<{ email: string; organizationSlug: string }>(
        root(`/public/partner-invites/${encodeURIComponent(token)}/accept`),
        { method: 'POST', body: json(input), anonymous: true },
      ),
  }
}

function createPartnerApi(): PartnerApi {
  /* `request` attaches the bearer token the session layer registered. */
  return {
    ...createFleetPartnerApi(),
    async me() {
      const { me } = await request<{ me: PartnerMe }>(root('/partner/me'))
      return me
    },
    startTotpEnrolment: () =>
      request<{ secret: string; otpauthUri: string }>(root('/auth/2fa/enrol'), { method: 'POST' }),
    confirmTotpEnrolment: (code) =>
      request<{ recoveryCodes: string[] }>(root('/auth/2fa/confirm'), { method: 'POST', body: json({ code }) }),
    team: () => request<PartnerTeam>(root('/partner/team')),
    async createInvite(input) {
      const { invite } = await request<{ invite: PartnerInvite }>(root('/partner/team/invites'), {
        method: 'POST',
        body: json(input),
      })
      return invite
    },
    async resendInvite(id) {
      const { invite } = await request<{ invite: PartnerInvite }>(root(`/partner/team/invites/${id}/resend`), {
        method: 'POST',
      })
      return invite
    },
    async revokeInvite(id) {
      const { invite } = await request<{ invite: PartnerInvite }>(root(`/partner/team/invites/${id}`), {
        method: 'DELETE',
      })
      return invite
    },
    async updateMember(id, input) {
      await request<unknown>(root(`/partner/team/members/${id}`), { method: 'PATCH', body: json(input) })
    },
    async links() {
      const { links } = await request<{ links: PartnerWorkshopLink[] }>(root('/partner/links'))
      return links
    },
    async workshops() {
      const { workshops } = await request<{ workshops: PartnerDirectoryEntry[] }>(root('/partner/workshops'))
      return workshops
    },
    requestLink: (workshopSlug) =>
      request<{ id: string; status: string }>(root('/partner/links'), { method: 'POST', body: json({ workshopSlug }) }),
    respondToLink: (id, decision) =>
      request<{ id: string; status: string }>(root(`/partner/links/${id}/respond`), {
        method: 'POST',
        body: json({ decision }),
      }),
    revokeLink: (id) => request<{ id: string; status: string }>(root(`/partner/links/${id}/revoke`), { method: 'POST' }),
  }
}

/** Null without `VITE_API_URL`: a partner account exists only on a server. */
export const partnerAuthApi: PartnerAuthApi | null = API_URL ? createPartnerAuthApi() : null
export const partnerPublicApi: PartnerPublicApi | null = API_URL ? createPartnerPublicApi() : null
export const partnerApi: PartnerApi | null = API_URL ? createPartnerApi() : null

/* Partner Portals · supplier: the supplier portal's calls live in their own file and are re-exported here, the one partner client. */
export * from './apis-partner-supplier'
