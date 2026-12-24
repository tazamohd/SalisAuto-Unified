/** Store credit — the staff client (`server/src/routes/customer-wallet.ts`).
 *
 *  Live only: a balance is money the workshop owes, so `customerCreditApi` is
 *  null without `VITE_API_URL` and nothing stands in for it. The customer's own
 *  reading is part of `customerWalletApi` (`apis-customer.ts`). */
import type { CustomerWalletView, WalletCashOutCreate } from '@contract'
import { request } from './http'
import { API_URL } from './active'

export type { CustomerWalletView, WalletCashOutCreate, WalletCashOutMethod } from '@contract'

export interface CustomerCreditApi {
  get(customerId: string): Promise<CustomerWalletView>
  /** Pays credit out. The key is minted once per attempt, so a retry is a replay. */
  cashOut(customerId: string, body: WalletCashOutCreate, idempotencyKey: string): Promise<CustomerWalletView>
  reverse(customerId: string, movementId: string, reason: string, idempotencyKey: string): Promise<CustomerWalletView>
  setFrozen(customerId: string, frozen: boolean, reason: string): Promise<CustomerWalletView>
}

export function createCustomerCreditApi(base: string): CustomerCreditApi {
  const root = (customerId: string) => `${base.replace(/\/$/, '')}/customers/${encodeURIComponent(customerId)}/wallet`
  const post = (url: string, body: unknown, idempotencyKey?: string) =>
    request<CustomerWalletView>(url, {
      method: 'POST',
      body: JSON.stringify(body),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    })
  return {
    get: (customerId) => request<CustomerWalletView>(root(customerId)),
    cashOut: (customerId, body, key) => post(`${root(customerId)}/cash-out`, body, key),
    reverse: (customerId, movementId, reason, key) =>
      post(`${root(customerId)}/movements/${encodeURIComponent(movementId)}/reverse`, { reason }, key),
    setFrozen: (customerId, frozen, reason) => post(`${root(customerId)}/${frozen ? 'freeze' : 'unfreeze'}`, { reason }),
  }
}

export const customerCreditApi: CustomerCreditApi | null = API_URL ? createCustomerCreditApi(API_URL) : null

/** React Query key for one customer's store credit. */
export const customerCreditKey = (customerId: string) => ['customer-credit', customerId] as const
