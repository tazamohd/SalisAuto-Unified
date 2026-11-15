import type { RoleId } from '@/data/types'
import type { OrganizationKind } from '@/data/organization-kinds'

export type SessionStatus = 'loading' | 'anonymous' | 'authenticated' | 'expired'

/** What an attempt to exchange the stored refresh token produced. */
export type RenewOutcome = 'ok' | 'none' | 'offline' | 'expired'

export type SignInResult =
  | {
      ok: true
      role: RoleId
      /** An administrator reset this account's password, so the server will
       *  refuse every route but the change-password one until it is replaced. */
      mustChangePassword: boolean
    }
  | { ok: false; message: string }

export interface SessionUser {
  id: string
  email: string
  name: string
  /** The role in force: the acting role when the account is acting as one. */
  role: RoleId
  /** The role the account itself holds. Equal to `role` for every account that
   *  has never switched. */
  baseRole?: RoleId
  orgId: string
  branchId: string | null
  /** The account must choose a new password before it may do anything else. */
  mustChangePassword?: boolean
}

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
}

export type RegisterResult =
  | { ok: true; role: RoleId; organizationKind: OrganizationKind }
  | { ok: false; message: string; field?: string }

export type SwitchRoleResult = { ok: true; role: RoleId } | { ok: false; message: string }
export type UpdateProfileResult = { ok: true } | { ok: false; message: string }

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; message: string; reason?: 'password' | 'last_owner' }

export type ChangePasswordResult =
  | { ok: true }
  | { ok: false; message: string; field?: 'current' | 'next' }

/** What an impersonated session is told about itself — the server's
 *  `impersonation` key on `GET /auth/me` (OC-07). */
export interface SessionImpersonation {
  id: string
  actorEmail: string
  actorName: string
  reason: string
  /** ISO-8601. The banner counts down to it, so the window closing is visible. */
  expiresAt: string
}

export type EndImpersonationResult = { ok: true } | { ok: false; message: string }
