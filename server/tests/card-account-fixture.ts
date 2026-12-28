/** A workshop with its own card account, set up the way an owner does it. */
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { CardAccountsSetup } from '@salis/contract'
import { withAuthPlane } from '../src/auth'
import { loadIntegrationConfig } from '../src/integrations/config'
import { SEED, type Harness } from './harness'

export const RETURN_URL = 'https://app.example.sa/pay/return'
export const VAT_NUMBER = '300000000000003'

/** Keys cannot be stored without a sealing key; call before `buildApp`. */
export function useSealingKey(): void {
  process.env.AUTH_ENCRYPTION_KEY ??= randomBytes(32).toString('hex')
}

export const cardConfig = (apiBase: string) =>
  loadIntegrationConfig({ PAYMENT_GATEWAY: 'moyasar', PAYMENT_CALLBACK_URL: RETURN_URL, MOYASAR_API_BASE: apiBase })

export interface WorkshopKeys {
  secretKey: string
  publishableKey: string
  webhookSecret: string
}

export const keyValues = (keys: WorkshopKeys) => ({
  MOYASAR_SECRET_KEY: keys.secretKey,
  MOYASAR_PUBLISHABLE_KEY: keys.publishableKey,
  MOYASAR_WEBHOOK_SECRET: keys.webhookSecret,
})

export const setVatNumber = (harness: Harness, orgId: string, vatNumber: string | null) =>
  withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update organizations set vat_number = ${vatNumber} where id = ${orgId}`),
  )

export const WORKSHOP: Workshop = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
export interface Workshop {
  orgId: string
  branchId: string
}

/** The notification address of one account. */
export const webhookUrl = (orgId: string, accountId: string) => `/api/v1/webhooks/payments/moyasar/${orgId}/${accountId}`

/** Adds an account as the owner does: VAT number, keys, connection check,
 *  switch on, and the branches it serves (the workshop's own when not named).
 *  Each step must succeed. Returns the account's id. */
export async function connectWorkshop(
  app: FastifyInstance,
  harness: Harness,
  keys: WorkshopKeys,
  workshop: Workshop = WORKSHOP,
  branches: readonly string[] = [workshop.branchId],
): Promise<string> {
  await setVatNumber(harness, workshop.orgId, VAT_NUMBER)
  const bearer = await harness.token('owner', workshop)
  const owner = async (method: 'POST' | 'PUT', url: string, payload: object): Promise<CardAccountsSetup> => {
    const response = await app.inject({
      method,
      url: `/api/v1/card-accounts${url}`,
      headers: { authorization: `Bearer ${bearer}` },
      payload,
    })
    if (response.statusCode >= 300) throw new Error(`card setup, ${method} ${url}: ${response.body}`)
    return response.json()
  }
  const name = keys.publishableKey
  const added = await owner('POST', '', { name, keys: keyValues(keys) })
  const id = added.accounts.find((account) => account.name === name)?.id as string
  await owner('POST', `/${id}/check`, {})
  await owner('PUT', `/${id}/enabled`, { enabled: true })
  for (const branchId of branches) await owner('PUT', `/branches/${branchId}`, { accountId: id })
  return id
}
