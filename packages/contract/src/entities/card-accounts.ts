/** A workshop's card payment accounts (`/card-accounts`).
 *
 *  A workshop may hold several Moyasar accounts. Each branch is linked to at
 *  most one, and an invoice is paid into the account of its own branch. All of
 *  them belong to the one company the workshop is: a branch that another
 *  company owns is a workshop of its own.
 */
import { z } from 'zod'
import type { LocalizedMessage } from './document-verification'

const id = z.string().trim().min(1).max(26)

export const cardAccountName = z.string().trim().min(1).max(80)

/** The three fields of a Moyasar account. Written once, never read back. */
export const cardAccountKeys = z.object({
  MOYASAR_SECRET_KEY: z.string().trim().min(1).max(500),
  MOYASAR_PUBLISHABLE_KEY: z.string().trim().min(1).max(500),
  MOYASAR_WEBHOOK_SECRET: z.string().trim().min(1).max(500),
})
export type CardAccountKeys = z.infer<typeof cardAccountKeys>

export const cardAccountCreateInput = z.object({ name: cardAccountName, keys: cardAccountKeys })
export const cardAccountRenameInput = z.object({ name: cardAccountName })
export const cardAccountKeysInput = z.object({ keys: cardAccountKeys })
/** Turning new payments on an account on or off. */
export const cardAccountSwitchInput = z.object({ enabled: z.boolean() })
/** Closing an account stops new payments and keeps its keys for refunds. */
export const cardAccountClosedInput = z.object({ closed: z.boolean() })
/** `null` leaves the branch with no account: it takes no card payment. */
export const branchCardAccountInput = z.object({ accountId: id.nullable() })
export const cardAccountParams = z.object({ id })
export const branchCardAccountParams = z.object({ branchId: id })

/** Why an account takes no new card payment. */
export type CardPaymentBlockerCode =
  | 'deployment_off'
  | 'return_address_missing'
  | 'closed'
  | 'keys_missing'
  | 'keys_unusable'
  | 'check_needed'
  | 'vat_missing'
  | 'switched_off'

export interface CardAccountView {
  id: string
  name: string
  /** The owner has turned new payments on. */
  enabled: boolean
  closed: boolean
  /** Whether a linked branch can take a card payment on it now. */
  ready: boolean
  testMode: boolean | null
  blockers: { code: CardPaymentBlockerCode; message: LocalizedMessage }[]
  /** This account's own notification path on the API, to add in Moyasar. */
  webhookPath: string
  /** Moyasar's webhook verification code while it is valid; owner only. */
  verificationCode: string | null
  /** When a notification last proved itself with this account's secret. */
  webhookReceivedAt: string | null
  keysUpdatedAt: string | null
  lastCheck: { ok: boolean; checkedAt: string; detail: LocalizedMessage } | null
  /** It has a payment on record, so it can be closed but not removed. */
  hasPayments: boolean
}

export interface CardAccountBranch {
  id: string
  name: string
  nameAr: string | null
  accountId: string | null
  /** Linked to an account that is ready. */
  takesCards: boolean
}

export interface CardAccountsSetup {
  /** True only for the workshop's owner, signed in as themselves. */
  canManage: boolean
  /** The deployment runs the mock gateway: no money moves. */
  mock: boolean
  accounts: CardAccountView[]
  branches: CardAccountBranch[]
}
