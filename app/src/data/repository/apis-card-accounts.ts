import { request } from './http'
import { API_URL } from './active'
import type { LocalizedText } from './apis-integration-center'

/* ── A workshop's card payment accounts ──
 * Transcribed from `packages/contract/src/entities/card-accounts.ts`. A key is
 * sent once and never read back: no response here has a field for one. */

export const CARD_ACCOUNT_KEYS = ['MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY', 'MOYASAR_WEBHOOK_SECRET'] as const
export type CardAccountKeys = Record<(typeof CARD_ACCOUNT_KEYS)[number], string>

export interface CardAccountView {
  id: string
  name: string
  enabled: boolean
  closed: boolean
  ready: boolean
  testMode: boolean | null
  blockers: { code: string; message: LocalizedText }[]
  webhookPath: string
  verificationCode: string | null
  webhookReceivedAt: string | null
  keysUpdatedAt: string | null
  lastCheck: { ok: boolean; checkedAt: string; detail: LocalizedText } | null
  hasPayments: boolean
}

export interface CardAccountBranch {
  id: string
  name: string
  nameAr: string | null
  accountId: string | null
  takesCards: boolean
}

export interface CardAccountsSetup {
  /** True only for the workshop's owner. */
  canManage: boolean
  mock: boolean
  accounts: CardAccountView[]
  branches: CardAccountBranch[]
}

/** Every write answers with the whole setup. */
export interface CardAccountsApi {
  setup(): Promise<CardAccountsSetup>
  add(name: string, keys: CardAccountKeys): Promise<CardAccountsSetup>
  rename(id: string, name: string): Promise<CardAccountsSetup>
  replaceKeys(id: string, keys: CardAccountKeys): Promise<CardAccountsSetup>
  check(id: string): Promise<CardAccountsSetup>
  setEnabled(id: string, enabled: boolean): Promise<CardAccountsSetup>
  setClosed(id: string, closed: boolean): Promise<CardAccountsSetup>
  remove(id: string): Promise<CardAccountsSetup>
  linkBranch(branchId: string, accountId: string | null): Promise<CardAccountsSetup>
}

export function createCardAccountsApi(baseUrl: string): CardAccountsApi {
  const root = `${baseUrl.replace(/\/$/, '')}/card-accounts`
  const at = (id: string) => `${root}/${encodeURIComponent(id)}`
  const send = (url: string, method: string, body?: object) =>
    request<CardAccountsSetup>(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) })
  return {
    setup: () => request<CardAccountsSetup>(root),
    add: (name, keys) => send(root, 'POST', { name, keys }),
    rename: (id, name) => send(at(id), 'PATCH', { name }),
    replaceKeys: (id, keys) => send(`${at(id)}/keys`, 'PUT', { keys }),
    check: (id) => send(`${at(id)}/check`, 'POST', {}),
    setEnabled: (id, enabled) => send(`${at(id)}/enabled`, 'PUT', { enabled }),
    setClosed: (id, closed) => send(`${at(id)}/closed`, 'PUT', { closed }),
    remove: (id) => send(at(id), 'DELETE'),
    linkBranch: (branchId, accountId) =>
      send(`${root}/branches/${encodeURIComponent(branchId)}`, 'PUT', { accountId }),
  }
}

export const cardAccountsApi: CardAccountsApi | null = API_URL ? /* @__PURE__ */ createCardAccountsApi(API_URL) : null
