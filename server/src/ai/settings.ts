/** Per-org AI settings and the gate every model call passes through.
 *
 *  The order of the gate is deliberate:
 *
 *  1. **No provider key → 503.** Whatever the org has switched on, a
 *     deployment that cannot reach a model says so (§3.5).
 *  2. **Org switched off → 422 `rule_violated`.** The default for every org,
 *     including one that has never opened the settings screen: no row reads as
 *     off. Not 403 — the caller may well hold the permission; it is the org's
 *     configuration that refuses.
 *  3. **Monthly token budget spent → 429 `rate_limited`.** Counted from
 *     `ai_outputs`, the same append-only rows the usage screen reads, so the
 *     budget and the report cannot disagree. The month is the Riyadh calendar
 *     month, which is the one the workshop's invoices use.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { AiSettings, AiSettingsUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { aiOrgSettings, aiOutputs } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ApiError, ruleViolated } from '../http/errors'
import type { RequestMeta } from '../http/context'
import type { AiConfig } from './config'

type SettingsRow = typeof aiOrgSettings.$inferSelect

async function settingsRow(tx: Tx): Promise<SettingsRow | undefined> {
  const [row] = await tx.select().from(aiOrgSettings).where(isNull(aiOrgSettings.deletedAt)).limit(1)
  return row
}

export async function tokensUsedThisMonth(tx: Tx): Promise<number> {
  const [row] = await tx
    .select({
      used: sql<string>`coalesce(sum(${aiOutputs.inputTokens} + ${aiOutputs.outputTokens}), 0)`,
    })
    .from(aiOutputs)
    .where(
      sql`date_trunc('month', ${aiOutputs.createdAt} at time zone 'Asia/Riyadh') = date_trunc('month', now() at time zone 'Asia/Riyadh')`,
    )
  return Number(row?.used ?? 0)
}

export async function readSettings(tx: Tx, config: AiConfig): Promise<AiSettings> {
  const row = await settingsRow(tx)
  return {
    enabled: row?.enabled ?? false,
    pdplOptIn: row?.pdplOptIn ?? false,
    consentAt: row?.consentAt ? row.consentAt.toISOString() : null,
    consentBy: row?.consentBy ?? null,
    /* The recorded sub-processor once consent exists; the configured one
     * (the one an admin would be consenting to) before it does. */
    subProcessor: row?.subProcessor ?? config.subProcessor,
    subProcessorRegion: row?.subProcessorRegion ?? config.subProcessorRegion,
    model: config.model,
    monthlyTokenBudget: row?.monthlyTokenBudget ?? 200_000,
    tokensUsedThisMonth: await tokensUsedThisMonth(tx),
    automationEnabled: row?.automationEnabled ?? false,
    providerConfigured: config.providerConfigured,
  }
}

export async function updateSettings(
  tx: Tx,
  principal: Principal,
  config: AiConfig,
  input: AiSettingsUpdate,
  meta: RequestMeta,
): Promise<void> {
  const before = await settingsRow(tx)
  const consenting = input.enabled && input.pdplOptIn && input.subProcessorAcknowledged
  /* Consent is recorded when it is given, and kept while AI stays on. Turning
   * AI off withdraws it: the next enable must be consented to again, against
   * whatever sub-processor is configured then. */
  const consent = input.enabled
    ? consenting
      ? {
          pdplOptIn: true,
          consentBy: principal.userId,
          consentAt: new Date(),
          subProcessor: config.subProcessor,
          subProcessorRegion: config.subProcessorRegion,
        }
      : {}
    : { pdplOptIn: false, consentBy: null, consentAt: null }

  const values = {
    enabled: input.enabled,
    model: config.model,
    ...(input.monthlyTokenBudget !== undefined ? { monthlyTokenBudget: input.monthlyTokenBudget } : {}),
    ...(input.automationEnabled !== undefined ? { automationEnabled: input.automationEnabled } : {}),
    ...consent,
    updatedBy: principal.userId,
  }

  if (before) {
    const [after] = await tx.update(aiOrgSettings).set(values).where(eq(aiOrgSettings.id, before.id)).returning()
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'ai_org_settings',
      entityId: before.id,
      before: before as Record<string, unknown>,
      after: after as Record<string, unknown>,
      ...meta,
    })
    return
  }
  const [created] = await tx
    .insert(aiOrgSettings)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      createdBy: principal.userId,
      ...values,
    } as never)
    .returning()
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'ai_org_settings',
    entityId: (created as SettingsRow).id,
    after: created as Record<string, unknown>,
    ...meta,
  })
}

export interface ModelCallBudget {
  settings: AiSettings
  /** Tokens left this month; the caller sizes `max_tokens` from it. */
  remaining: number
}

/** Throws unless a model call is allowed now. See the file header for order. */
export async function assertModelCallAllowed(
  tx: Tx,
  config: AiConfig,
  providerConfigured: boolean,
): Promise<ModelCallBudget> {
  if (!providerConfigured) {
    throw new ApiError('external_dependency_unavailable', 'The AI provider is not configured on this deployment.')
  }
  const settings = await readSettings(tx, config)
  if (!settings.enabled) {
    throw ruleViolated('AI features are turned off for this organization. An administrator can turn them on in Model Settings.', 'enabled')
  }
  const remaining = settings.monthlyTokenBudget - settings.tokensUsedThisMonth
  if (remaining <= 0) {
    throw new ApiError('rate_limited', 'This organization has used its monthly AI token budget.')
  }
  return { settings, remaining }
}

/** Automation reads the kill switch on its own; it needs no model and no key. */
export async function automationEnabled(tx: Tx): Promise<boolean> {
  const [row] = await tx
    .select({ on: aiOrgSettings.automationEnabled })
    .from(aiOrgSettings)
    .where(and(isNull(aiOrgSettings.deletedAt)))
    .limit(1)
  return row?.on ?? false
}
