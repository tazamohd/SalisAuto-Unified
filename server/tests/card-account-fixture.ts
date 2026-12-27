/** A workshop with its own card account, set up the way an owner does it. */
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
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

/** VAT number, keys, connection check, switch on: each must succeed. */
export async function connectWorkshop(
  app: FastifyInstance,
  harness: Harness,
  keys: WorkshopKeys,
  workshop: { orgId: string; branchId: string } = { orgId: SEED.orgId, branchId: SEED.mainBranchId },
): Promise<void> {
  await setVatNumber(harness, workshop.orgId, VAT_NUMBER)
  const bearer = await harness.token('owner', workshop)
  const steps = [
    { method: 'PUT', url: 'credentials', payload: { values: keyValues(keys) } },
    { method: 'POST', url: 'health-check', payload: {} },
    { method: 'PUT', url: 'card-payments', payload: { enabled: true } },
  ] as const
  for (const step of steps) {
    const response = await app.inject({
      method: step.method,
      url: `/api/v1/integration-center/card_gateway/${step.url}`,
      headers: { authorization: `Bearer ${bearer}` },
      payload: step.payload,
    })
    if (response.statusCode >= 300) throw new Error(`card setup, ${step.url}: ${response.body}`)
  }
}
