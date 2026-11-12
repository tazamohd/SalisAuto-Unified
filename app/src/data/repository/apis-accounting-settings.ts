import { apiUrl, request } from './http'

/* The organization's default accounts — Accounting → Configuration → Default
 * accounts (finance F1-03 server, F1-09 screen). Kept apart from
 * `apis-core.ts` so that file stays under the 1000-line ratchet. */

/** One posting role and the account mapped to it, as `GET /accounting/settings`
 *  presents it. `label`/`labelAr` are the contract's `ACCOUNT_ROLES` wording. */
export interface AccountingSettingsRole {
  role: string
  label: string
  labelAr: string
  accountId: string | null
  accountCode: string | null
  accountName: string | null
  accountNameAr: string | null
}

export interface AccountingSettings {
  _id: string
  _version: number
  fiscalLockDate: string | null
  roles: AccountingSettingsRole[]
}

export interface AccountingSettingsApi {
  /** `GET /accounting/settings` (accounting:v). */
  get(): Promise<AccountingSettings>
  /** `PATCH /accounting/settings` (accounting:e): any subset of the
   *  `<role>AccountId` keys; `null` unmaps a role. */
  update(patch: Record<string, string | null>): Promise<AccountingSettings>
}

export function createAccountingSettingsApi(baseUrl: string): AccountingSettingsApi {
  const url = () => apiUrl(`${baseUrl.replace(/\/$/, '')}/accounting/settings`).toString()
  return {
    get: () => request<AccountingSettings>(url()),
    update: (patch) =>
      request<AccountingSettings>(url(), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      }),
  }
}
