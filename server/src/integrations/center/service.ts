/** The Integration Center's service layer (V5-03).
 *
 *  Everything that decides an integration's state lives here, so there is one
 *  answer rather than one per screen:
 *
 *   - **the catalog joined with the tenant's rows** — a catalog entry with no
 *     row is `not_connected`, which is what "we have never connected this"
 *     means and what the whole catalog reads as on a fresh organization;
 *   - **sealing a credential set** with `security/secretbox.ts` under
 *     `AUTH_ENCRYPTION_KEY` (the per-tenant credential helper this task was
 *     told to reuse rather than reinvent), per organization, with the field
 *     names stored in clear and every value sealed;
 *   - **the status**, from `integrationStatusFor` in the contract and from
 *     nowhere else;
 *   - **the trail**, one `integration_events` row per act.
 *
 *  **No credential value leaves this file towards a person.** `present()`
 *  returns field names and a digest, and a credential never reaches a
 *  presenter, a log line, an audit `after` blob or an event detail. The one
 *  party a value does reach is a **tenant-scoped adapter** (Odoo), through
 *  the `openCredentials` closure on the health/sync context — that is what
 *  the credential was stored *for*, and the port binds the adapter to keep it
 *  out of every log and message.
 */
import { createHash } from 'node:crypto'
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  INTEGRATION_CATALOG,
  INTEGRATION_DEPLOYMENT_SCOPED_MESSAGE,
  INTEGRATION_NOT_AVAILABLE_MESSAGE,
  INTEGRATION_ONBOARDING_SCOPED_MESSAGE,
  integrationCatalogEntry,
  integrationStatusFor,
  type IntegrationCatalogEntry,
  type IntegrationCenterList,
  type IntegrationCenterRow,
  type IntegrationEventKind,
  type IntegrationEventOutcome,
  type IntegrationEventRow,
  type IntegrationHealth,
  type IntegrationStatusValue,
  type LocalizedMessage,
} from '@salis/contract'
import { integrationEvents, integrations } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { createSecretBox, type SecretBox } from '../../security/secretbox'
import type { IntegrationAdapter } from './port'
import { healthOf, IntegrationNotConfigured } from './port'

/** The row shape this module reads. Note what is absent: `credentialsSealed`.
 *  No read path in the Center loads the ciphertext at all — the field names
 *  (`credentialKeys`) answer "what is on record" and the digest answers "has
 *  it changed", so a credential value is never in memory on a read. */
interface IntegrationRecord {
  id: string
  providerKey: string | null
  status: string
  credentialsDigest: string | null
  credentialsUpdatedAt: Date | null
  credentialKeys: string[] | null
  healthOk: boolean | null
  healthMode: string | null
  healthCheckedAt: Date | null
  healthDetail: string | null
  healthDetailAr: string | null
  syncEnabled: boolean
  lastSyncAt: Date | null
  lastSyncOutcome: string | null
}

const RECORD_COLUMNS = {
  id: integrations.id,
  providerKey: integrations.providerKey,
  status: integrations.status,
  credentialsDigest: integrations.credentialsDigest,
  credentialsUpdatedAt: integrations.credentialsUpdatedAt,
  credentialKeys: integrations.credentialKeys,
  healthOk: integrations.healthOk,
  healthMode: integrations.healthMode,
  healthCheckedAt: integrations.healthCheckedAt,
  healthDetail: integrations.healthDetail,
  healthDetailAr: integrations.healthDetailAr,
  syncEnabled: integrations.syncEnabled,
  lastSyncAt: integrations.lastSyncAt,
  lastSyncOutcome: integrations.lastSyncOutcome,
} as const

/** Why an entry cannot be connected, or null when it can be. */
export function unavailableReasonFor(entry: IntegrationCatalogEntry): LocalizedMessage | null {
  return entry.hasAdapter ? null : INTEGRATION_NOT_AVAILABLE_MESSAGE
}

/** Why an entry refuses a typed-in credential, or null when it accepts one.
 *
 *  Only `tenant`-scoped entries accept one. A `deployment`-scoped entry's
 *  credentials are one account for everyone on the deployment and live in the
 *  environment; an `onboarding`-scoped entry mints its own. Sealing a secret
 *  that no adapter would ever read is storing a secret for nothing, so both
 *  are refused with the reason rather than accepted and ignored. */
export function credentialRefusalFor(entry: IntegrationCatalogEntry): LocalizedMessage | null {
  if (entry.scope === 'deployment') return INTEGRATION_DEPLOYMENT_SCOPED_MESSAGE
  if (entry.scope === 'onboarding') return INTEGRATION_ONBOARDING_SCOPED_MESSAGE
  if (!entry.hasAdapter) return INTEGRATION_NOT_AVAILABLE_MESSAGE
  return null
}

/** The health recorded on a row, or null when none has been run. */
function recordedHealth(record: IntegrationRecord | null): IntegrationHealth | null {
  if (!record || record.healthOk === null || !record.healthCheckedAt) return null
  return {
    ok: record.healthOk,
    mode: record.healthMode === 'sandbox' || record.healthMode === 'live' ? record.healthMode : null,
    checkedAt: record.healthCheckedAt.toISOString(),
    detail: {
      en: record.healthDetail ?? 'No reason was recorded for this check.',
      ar: record.healthDetailAr ?? 'لم تُسجّل أي أسباب لهذا الفحص.',
    },
  }
}

/** The declared fields a record's sealed set does *not* hold.
 *
 *  Read from `credentialKeys` — the names, stored in clear beside the
 *  ciphertext precisely so a list read never has to decrypt. A record with no
 *  credentials is missing all of them, which is how a `not_connected` row
 *  reports what it would need. */
function missingKeys(entry: IntegrationCatalogEntry, record: IntegrationRecord | null): string[] {
  const held = new Set(record?.credentialKeys ?? [])
  return entry.credentialKeys.filter((key) => !held.has(key))
}

/** One catalog entry plus the tenant's record of it, in the contract's shape. */
export function present(entry: IntegrationCatalogEntry, record: IntegrationRecord | null): IntegrationCenterRow {
  const health = entry.hasAdapter ? recordedHealth(record) : null
  const credentialsPresent = Boolean(record?.credentialsDigest)
  const missing = missingKeys(entry, record)
  return {
    providerKey: entry.key,
    nameEn: entry.nameEn,
    nameAr: entry.nameAr,
    category: entry.category,
    icon: entry.icon,
    scope: entry.scope,
    /* Recomputed on every read from the stored evidence, never echoed from
     * the column. A row whose column drifted — a repair script, a restore —
     * reads as what its evidence supports, not as what it says. An entry
     * with no adapter can never read as connected, whatever stale evidence a
     * restore left in the row. */
    status: integrationStatusFor({ hasAdapter: entry.hasAdapter, credentialsPresent, missingCredentialKeys: missing, health }),
    hasAdapter: entry.hasAdapter,
    unavailableReason: unavailableReasonFor(entry),
    credentialKeys: [...entry.credentialKeys],
    missingCredentialKeys: missing,
    credentialsPresent,
    credentialsUpdatedAt: record?.credentialsUpdatedAt ? record.credentialsUpdatedAt.toISOString() : null,
    health,
    /* Without an adapter there is nothing to sync, so a restored row that
     * claims sync history reads as switched off. */
    syncEnabled: entry.hasAdapter ? (record?.syncEnabled ?? false) : false,
    lastSyncAt: entry.hasAdapter ? record?.lastSyncAt ? record.lastSyncAt.toISOString() : null : null,
    lastSyncOutcome: entry.hasAdapter
      ? record?.lastSyncOutcome === 'ok' || record?.lastSyncOutcome === 'refused' || record?.lastSyncOutcome === 'failed'
        ? record.lastSyncOutcome
        : null
      : null,
  }
}

/** Every catalog entry with this tenant's state on it.
 *
 *  `orgId` is passed and matched explicitly even though RLS already scopes the
 *  read. Two reasons, and the second is the load-bearing one: it is the house
 *  style for a query helper, and a `platform`-scoped principal — the super
 *  admin console — is *not* narrowed by RLS, so a lookup keyed on
 *  `provider_key` alone would match one arbitrary organization's row out of
 *  however many have it. The Center always answers for the caller's own
 *  organization. */
export async function listIntegrations(tx: Tx, orgId: string): Promise<IntegrationCenterList> {
  /* Only the Center's own rows. The same table also holds the design
   * bundle's provider list, which carries no `provider_key` and is served by
   * the `integrations` collection as it always was. */
  const rows = (await tx
    .select(RECORD_COLUMNS)
    .from(integrations)
    .where(
      and(eq(integrations.orgId, orgId), isNotNull(integrations.providerKey), isNull(integrations.deletedAt)),
    )) as IntegrationRecord[]
  const byKey = new Map(rows.map((row) => [row.providerKey as string, row]))

  const presented = INTEGRATION_CATALOG.map((entry) => present(entry, byKey.get(entry.key) ?? null))
  const byStatus = { not_connected: 0, needs_credentials: 0, sandbox: 0, live: 0 }
  for (const row of presented) byStatus[row.status] += 1

  return {
    integrations: presented,
    byStatus,
    withAdapter: INTEGRATION_CATALOG.filter((entry) => entry.hasAdapter).length,
  }
}

/** This organization's record for a key, or null. Explicitly scoped — see
 *  `listIntegrations` for why the org predicate is not left to RLS. */
async function loadRecord(tx: Tx, orgId: string, key: string): Promise<IntegrationRecord | null> {
  const [row] = await tx
    .select(RECORD_COLUMNS)
    .from(integrations)
    .where(
      and(eq(integrations.orgId, orgId), eq(integrations.providerKey, key), isNull(integrations.deletedAt)),
    )
    .limit(1)
  return (row as IntegrationRecord | undefined) ?? null
}

/** The opener a tenant-scoped adapter unseals its own credentials with.
 *
 *  Scoped three ways before a value exists at all: only a `tenant` entry
 *  opens anything (the deployment adapters' keys are in the environment and
 *  ZATCA's are its own), only this organization's row is read, and nothing is
 *  returned when no sealing key is configured or the ciphertext does not
 *  parse. The value goes to the adapter and nowhere else. */
function sealedCredentialOpener(
  tx: Tx,
  orgId: string,
  entry: IntegrationCatalogEntry,
  sealer: () => SecretBox | null,
): () => Promise<Record<string, string> | null> {
  return async () => {
    if (entry.scope !== 'tenant') return null
    const box = sealer()
    if (!box) return null
    const [row] = await tx
      .select({ sealed: integrations.credentialsSealed })
      .from(integrations)
      .where(
        and(eq(integrations.orgId, orgId), eq(integrations.providerKey, entry.key), isNull(integrations.deletedAt)),
      )
      .limit(1)
    if (!row?.sealed) return null
    try {
      const opened: unknown = JSON.parse(box.open(row.sealed))
      return opened && typeof opened === 'object' ? (opened as Record<string, string>) : null
    } catch {
      return null
    }
  }
}

/** The catalog entry for a key. Throws the caller's 404 shape through the
 *  `notFound` it passes in — the service does not know about HTTP. */
export function entryOrThrow(key: string, notFound: () => Error): IntegrationCatalogEntry {
  const entry = integrationCatalogEntry(key)
  if (!entry) throw notFound()
  return entry
}

/** A digest over the field names and values — enough to notice a credential
 *  changed, and not enough to recover one. */
function digestOf(values: Record<string, string>): string {
  const canonical = Object.keys(values)
    .sort()
    .map((key) => `${key}=${createHash('sha256').update(values[key] as string).digest('hex')}`)
    .join('\n')
  return createHash('sha256').update(canonical).digest('hex')
}

/** Creates the tenant's row for a catalog entry the first time it is touched,
 *  and returns its id. The row carries the catalog's own name and category so
 *  the `integrations` collection — which still serves this table — shows the
 *  same provider under the same name as the Center. */
async function ensureRow(tx: Tx, principal: Principal, entry: IntegrationCatalogEntry): Promise<string> {
  const existing = await loadRecord(tx, principal.orgId, entry.key)
  if (existing) return existing.id
  const id = ulid()
  /* `onConflictDoNothing` on the (org, provider) unique index, then re-read.
   * Two administrators running the first health check for the same provider
   * at once would otherwise both see no row, both insert, and the loser would
   * get a 409 for a request that was perfectly valid. The winner's row is
   * reused instead. */
  await tx.insert(integrations).values({
    id,
    orgId: principal.orgId,
    /* Organization-owned, not branch-owned: an integration is the workshop's
     * account with a provider, and a branch does not hold its own. */
    branchId: null,
    name: entry.nameEn,
    nameAr: entry.nameAr,
    category: entry.category,
    icon: entry.icon,
    status: 'not_connected',
    providerKey: entry.key,
    syncEnabled: false,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }).onConflictDoNothing()
  const stored = await loadRecord(tx, principal.orgId, entry.key)
  return stored?.id ?? id
}

/** Writes one trail row. Called inside the same transaction as the act it
 *  records, so an act cannot land without its evidence. */
async function recordEvent(
  tx: Tx,
  principal: Principal,
  input: {
    providerKey: string
    kind: IntegrationEventKind
    outcome: IntegrationEventOutcome
    statusBefore: IntegrationStatusValue | null
    statusAfter: IntegrationStatusValue
    detail: LocalizedMessage
    occurredAt: string
  },
): Promise<IntegrationEventRow> {
  const id = ulid()
  await tx.insert(integrationEvents).values({
    id,
    orgId: principal.orgId,
    branchId: null,
    providerKey: input.providerKey,
    kind: input.kind,
    outcome: input.outcome,
    statusBefore: input.statusBefore,
    statusAfter: input.statusAfter,
    detail: input.detail.en,
    detailAr: input.detail.ar,
    actorId: principal.userId,
    occurredAt: new Date(input.occurredAt),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  return {
    id,
    providerKey: input.providerKey,
    kind: input.kind,
    outcome: input.outcome,
    statusBefore: input.statusBefore,
    statusAfter: input.statusAfter,
    detail: input.detail,
    actorId: principal.userId,
    occurredAt: input.occurredAt,
  }
}

/** The status a record currently supports, for the `statusBefore` of an
 *  event. Null when the tenant has no row at all — nothing was ever
 *  recorded, which is different from "recorded as not connected". */
function statusBefore(entry: IntegrationCatalogEntry, record: IntegrationRecord | null): IntegrationStatusValue | null {
  if (!record) return null
  return present(entry, record).status
}

/** What a write answers with. */
export interface WriteOutcome {
  integration: IntegrationCenterRow
  event: IntegrationEventRow
}

/** Seals and stores a credential set for a tenant-scoped integration.
 *
 *  Refuses, loudly and without writing, when:
 *
 *   - the entry's credentials are not the tenant's to set (deployment- or
 *     onboarding-scoped), or it has no adapter;
 *   - the body names a field the entry does not declare — a field no adapter
 *     reads is a secret kept for nothing, and accepting it silently is how a
 *     form comes to collect something no provider ever issues;
 *   - this deployment has no `AUTH_ENCRYPTION_KEY`. A credential cannot be
 *     stored in clear, so it is not stored at all.
 *
 *  Saving credentials never sets `sandbox` or `live`: the row goes to
 *  `needs_credentials` and stays there until a health check passes. */
export async function saveCredentials(
  tx: Tx,
  principal: Principal,
  input: {
    entry: IntegrationCatalogEntry
    values: Record<string, string>
    occurredAt: string
    sealer: () => SecretBox | null
  },
): Promise<WriteOutcome> {
  const { entry, values, occurredAt } = input
  const refusal = credentialRefusalFor(entry)
  if (refusal) throw new IntegrationNotConfigured({ providerKey: entry.key, message: refusal })

  const declared = new Set(entry.credentialKeys)
  const undeclared = Object.keys(values).filter((key) => !declared.has(key))
  if (undeclared.length > 0) {
    throw new IntegrationNotConfigured({
      providerKey: entry.key,
      message: {
        en: `This integration does not declare ${undeclared.join(', ')}. Nothing was stored: a credential no adapter reads would be a secret kept for no reason.`,
        ar: `هذا التكامل لا يعرّف الحقول التالية: ${undeclared.join(', ')}. لم يُخزَّن أي شيء: بيانات اعتماد لا يقرأها أي مهايئ تبقى سرًّا محفوظًا بلا سبب.`,
      },
    })
  }

  const box = input.sealer()
  if (!box) {
    throw new IntegrationNotConfigured({
      providerKey: entry.key,
      message: {
        en: 'This deployment has no credential encryption key set, so a credential cannot be stored sealed — and it will not be stored in clear. Set AUTH_ENCRYPTION_KEY first.',
        ar: 'لا يوجد مفتاح تشفير لبيانات الاعتماد في هذا النظام، لذلك لا يمكن تخزينها مشفّرة — ولن تُخزَّن بشكل مكشوف. اضبط AUTH_ENCRYPTION_KEY أولًا.',
      },
    })
  }

  const before = await loadRecord(tx, principal.orgId, entry.key)
  const id = await ensureRow(tx, principal, entry)
  const keys = Object.keys(values).sort()

  await tx
    .update(integrations)
    .set({
      credentialsSealed: box.seal(JSON.stringify(values)),
      credentialsDigest: digestOf(values),
      credentialsUpdatedAt: new Date(occurredAt),
      credentialKeys: keys,
      /* A new credential set invalidates the old verdict: whatever the last
       * check established, it established it about different credentials. */
      healthOk: null,
      healthMode: null,
      healthCheckedAt: null,
      healthDetail: null,
      healthDetailAr: null,
      status: integrationStatusFor({
        credentialsPresent: true,
        missingCredentialKeys: entry.credentialKeys.filter((key) => !keys.includes(key)),
        health: null,
      }),
      updatedBy: principal.userId,
      updatedAt: new Date(occurredAt),
    })
    .where(eq(integrations.id, id))

  const after = await loadRecord(tx, principal.orgId, entry.key)
  const row = present(entry, after)
  const event = await recordEvent(tx, principal, {
    providerKey: entry.key,
    kind: 'credentials_saved',
    outcome: 'ok',
    statusBefore: statusBefore(entry, before),
    statusAfter: row.status,
    detail: {
      en: `Credentials stored sealed for ${keys.length} field(s): ${keys.join(', ')}. A health check has to pass before this integration can be used.`,
      ar: `تم تخزين بيانات الاعتماد مشفّرة لعدد ${keys.length} من الحقول: ${keys.join(', ')}. يجب أن ينجح فحص الاتصال قبل استخدام هذا التكامل.`,
    },
    occurredAt,
  })
  return { integration: row, event }
}

/** Removes a credential set. The status falls back to `not_connected` and the
 *  last health verdict goes with it — it was a verdict about credentials that
 *  are no longer there. */
export async function clearCredentials(
  tx: Tx,
  principal: Principal,
  input: { entry: IntegrationCatalogEntry; occurredAt: string },
): Promise<WriteOutcome> {
  const { entry, occurredAt } = input
  /* The same refusal `saveCredentials` applies, and for the same reason. A
   * deployment-scoped entry's credentials are environment variables and an
   * onboarding-scoped entry's are ZATCA's own sealed key material: this code
   * cannot remove either. Clearing the Center's row and recording
   * "Credentials removed" would leave payments and signing working exactly as
   * before while the trail claimed otherwise — a false entry in the one
   * record that exists to be trusted. */
  const refusal = credentialRefusalFor(entry)
  if (refusal) throw new IntegrationNotConfigured({ providerKey: entry.key, message: refusal })

  const before = await loadRecord(tx, principal.orgId, entry.key)
  const id = await ensureRow(tx, principal, entry)

  await tx
    .update(integrations)
    .set({
      credentialsSealed: null,
      credentialsDigest: null,
      credentialsUpdatedAt: null,
      credentialKeys: null,
      healthOk: null,
      healthMode: null,
      healthCheckedAt: null,
      healthDetail: null,
      healthDetailAr: null,
      status: 'not_connected',
      /* Sync cannot stay on for an integration with nothing to sync with. */
      syncEnabled: false,
      updatedBy: principal.userId,
      updatedAt: new Date(occurredAt),
    })
    .where(eq(integrations.id, id))

  const after = await loadRecord(tx, principal.orgId, entry.key)
  const row = present(entry, after)
  const event = await recordEvent(tx, principal, {
    providerKey: entry.key,
    kind: 'credentials_cleared',
    outcome: 'ok',
    statusBefore: statusBefore(entry, before),
    statusAfter: row.status,
    detail: {
      en: 'Credentials removed. This integration is not connected and syncs nothing.',
      ar: 'تمت إزالة بيانات الاعتماد. هذا التكامل غير مرتبط ولا يُزامن أي شيء.',
    },
    occurredAt,
  })
  return { integration: row, event }
}

/** Runs a health check and records what it concluded.
 *
 *  An entry with no adapter refuses — and the refusal is recorded, because
 *  "we asked and there was nothing to ask" is part of an integration's
 *  history.
 *
 *  A check that fails never leaves the row claiming what it claimed before: a
 *  `live` or `sandbox` status survives exactly as long as the last check that
 *  supports it. Where it lands instead is the scope rule below — a tenant
 *  entry with a sealed set falls to `needs_credentials`, a deployment or
 *  onboarding entry to `not_connected`, since for those the check was the
 *  only evidence there was. */
export async function runHealthCheck(
  tx: Tx,
  principal: Principal,
  input: {
    entry: IntegrationCatalogEntry
    adapter: IntegrationAdapter | undefined
    occurredAt: string
    /** Unseals a tenant-scoped entry's credentials for its adapter. */
    sealer: () => SecretBox | null
  },
): Promise<WriteOutcome> {
  const { entry, adapter, occurredAt } = input
  const before = await loadRecord(tx, principal.orgId, entry.key)

  if (!adapter) {
    const reason = unavailableReasonFor(entry) ?? INTEGRATION_NOT_AVAILABLE_MESSAGE
    await ensureRow(tx, principal, entry)
    const row = present(entry, await loadRecord(tx, principal.orgId, entry.key))
    const event = await recordEvent(tx, principal, {
      providerKey: entry.key,
      kind: 'health_check',
      outcome: 'refused',
      statusBefore: statusBefore(entry, before),
      statusAfter: row.status,
      detail: reason,
      occurredAt,
    })
    return { integration: row, event }
  }

  const result = await adapter.health({
    orgId: principal.orgId,
    checkedAt: occurredAt,
    storedCredentialKeys: before?.credentialKeys ?? [],
    openCredentials: sealedCredentialOpener(tx, principal.orgId, entry, input.sealer),
  })
  const health = healthOf(result, occurredAt)
  const id = await ensureRow(tx, principal, entry)

  /* For a deployment- or onboarding-scoped entry the adapter's verdict *is*
   * the credential evidence: there is no sealed set to point at — the
   * credentials are the environment's, or ZATCA's own key material — so a
   * passing check with nothing outstanding is what "credentials are on record"
   * means for it, and a failing one leaves the entry `not_connected` with the
   * outstanding requirements named. For a tenant-scoped entry the sealed set
   * is the evidence and the check only confirms it, which is why a partial set
   * there reads `needs_credentials`. Either way `integrationStatusFor`
   * decides; this only answers what it is deciding about. */
  const credentialsPresent =
    entry.scope === 'tenant' ? Boolean(before?.credentialsDigest) : result.ok && result.missingCredentialKeys.length === 0
  const digest =
    entry.scope === 'tenant'
      ? (before?.credentialsDigest ?? null)
      : credentialsPresent
        ? createHash('sha256').update(`deployment:${entry.key}:${result.mode ?? ''}`).digest('hex')
        : null

  const status = integrationStatusFor({
    credentialsPresent,
    missingCredentialKeys: result.missingCredentialKeys,
    health,
  })

  await tx
    .update(integrations)
    .set({
      healthOk: health.ok,
      healthMode: health.mode,
      healthCheckedAt: new Date(occurredAt),
      healthDetail: health.detail.en,
      healthDetailAr: health.detail.ar,
      credentialsDigest: digest,
      credentialKeys:
        entry.scope === 'tenant'
          ? (before?.credentialKeys ?? null)
          : entry.credentialKeys.filter((key) => !result.missingCredentialKeys.includes(key)),
      status,
      updatedBy: principal.userId,
      updatedAt: new Date(occurredAt),
    })
    .where(eq(integrations.id, id))

  const row = present(entry, await loadRecord(tx, principal.orgId, entry.key))
  const event = await recordEvent(tx, principal, {
    providerKey: entry.key,
    kind: 'health_check',
    outcome: health.ok ? 'ok' : 'failed',
    statusBefore: statusBefore(entry, before),
    statusAfter: row.status,
    detail: health.detail,
    occurredAt,
  })
  return { integration: row, event }
}

/** Turns sync on or off.
 *
 *  Refuses to turn it on for an integration that is not reachable: a toggle
 *  that stays on while nothing syncs is a control that reports a state the
 *  system is not in. Turning it off always works — including for an
 *  integration that has since stopped being reachable. */
export async function setSync(
  tx: Tx,
  principal: Principal,
  input: {
    entry: IntegrationCatalogEntry
    adapter: IntegrationAdapter | undefined
    enabled: boolean
    occurredAt: string
  },
): Promise<WriteOutcome> {
  const { entry, adapter, enabled, occurredAt } = input
  const before = await loadRecord(tx, principal.orgId, entry.key)
  const current = present(entry, before)

  /* Turning sync *on* for an adapter that has no sync would store a promise
   * nothing can keep: `runSync` refuses the same adapter every time, and no
   * scheduler exists to call it. The toggle would sit on, reporting work that
   * never happens. Turning it off is always allowed — including for an
   * integration that has since stopped supporting it. */
  if (enabled && (!adapter || !adapter.supportsSync)) {
    throw new IntegrationNotConfigured({
      providerKey: entry.key,
      message: {
        en: 'This integration has no sync to turn on: it acts when something happens — an invoice is issued, a payment is taken, a message is sent — rather than on a schedule.',
        ar: 'لا توجد مزامنة لتشغيلها في هذا التكامل: فهو يعمل عند حدوث شيء — إصدار فاتورة أو تحصيل دفعة أو إرسال رسالة — لا وفق جدول زمني.',
      },
    })
  }

  if (enabled && current.status !== 'live' && current.status !== 'sandbox') {
    throw new IntegrationNotConfigured({
      providerKey: entry.key,
      message: {
        en: 'Sync cannot be turned on for an integration that is not connected. Save its credentials and run a health check first.',
        ar: 'لا يمكن تشغيل المزامنة لتكامل غير مرتبط. احفظ بيانات اعتماده ونفّذ فحص اتصال أولًا.',
      },
    })
  }

  const id = await ensureRow(tx, principal, entry)
  await tx
    .update(integrations)
    .set({ syncEnabled: enabled, updatedBy: principal.userId, updatedAt: new Date(occurredAt) })
    .where(eq(integrations.id, id))

  const row = present(entry, await loadRecord(tx, principal.orgId, entry.key))
  const event = await recordEvent(tx, principal, {
    providerKey: entry.key,
    kind: enabled ? 'sync_enabled' : 'sync_disabled',
    outcome: 'ok',
    statusBefore: current.status,
    statusAfter: row.status,
    detail: enabled
      ? {
          en: 'Sync turned on. This integration will sync while it stays connected.',
          ar: 'تم تشغيل المزامنة. سيُزامن هذا التكامل طالما بقي مرتبطًا.',
        }
      : { en: 'Sync turned off.', ar: 'تم إيقاف المزامنة.' },
    occurredAt,
  })
  return { integration: row, event }
}

/** Runs a sync now.
 *
 *  The three deployment-scoped adapters answer `supportsSync: false`, and
 *  this refuses for them — in writing, with the reason. ZATCA clears an
 *  invoice as it is issued, the gateway is driven by checkouts and webhooks,
 *  and a message goes out when something sends one: none of the three has a
 *  batch to pull, and a sync button that pulled nothing while reporting
 *  success is the fabricated result this repository forbids.
 *
 *  An adapter with a real sync (Odoo) runs it — against a connected
 *  integration only — and the run's own verdict, counts and all, is what the
 *  trail records. A run that could not reach its provider records `failed`
 *  with the reason; nothing maps it to success. */
export async function runSync(
  tx: Tx,
  principal: Principal,
  input: {
    entry: IntegrationCatalogEntry
    adapter: IntegrationAdapter | undefined
    occurredAt: string
    /** Unseals a tenant-scoped entry's credentials for its adapter. */
    sealer: () => SecretBox | null
  },
): Promise<WriteOutcome> {
  const { entry, adapter, occurredAt } = input
  const before = await loadRecord(tx, principal.orgId, entry.key)
  const current = present(entry, before)

  const refusal: LocalizedMessage | null = !adapter
    ? (unavailableReasonFor(entry) ?? INTEGRATION_NOT_AVAILABLE_MESSAGE)
    : !adapter.supportsSync || !adapter.sync
      ? {
          en: 'This integration has no batch to sync: it acts when something happens — an invoice is issued, a payment is taken, a message is sent — rather than on a schedule. Nothing was sent to the provider.',
          ar: 'لا يوجد لهذا التكامل دفعة للمزامنة: يعمل عند حدوث شيء — إصدار فاتورة أو تحصيل دفعة أو إرسال رسالة — لا وفق جدول زمني. لم يُرسل أي شيء إلى المزوّد.',
        }
      : current.status !== 'live' && current.status !== 'sandbox'
        ? {
            en: 'This integration is not connected, so there is nothing to sync with.',
            ar: 'هذا التكامل غير مرتبط، فلا يوجد ما يُزامن معه.',
          }
        : null

  /* The run itself, when nothing refused it. The adapter answers what
   * happened rather than throwing for an unreachable provider, so a failed
   * run is recorded evidence, not a rolled-back transaction that forgets the
   * attempt was made. */
  const run: { outcome: IntegrationEventOutcome; detail: LocalizedMessage } | null =
    refusal || !adapter?.sync
      ? null
      : await adapter
          .sync({
            orgId: principal.orgId,
            checkedAt: occurredAt,
            storedCredentialKeys: before?.credentialKeys ?? [],
            openCredentials: sealedCredentialOpener(tx, principal.orgId, entry, input.sealer),
          })
          .then((result) => ({ outcome: (result.ok ? 'ok' : 'failed') as IntegrationEventOutcome, detail: result.detail }))

  const id = await ensureRow(tx, principal, entry)
  const outcome: IntegrationEventOutcome = refusal ? 'refused' : (run?.outcome ?? 'ok')
  await tx
    .update(integrations)
    .set({
      lastSyncAt: new Date(occurredAt),
      lastSyncOutcome: outcome,
      updatedBy: principal.userId,
      updatedAt: new Date(occurredAt),
    })
    .where(eq(integrations.id, id))

  const row = present(entry, await loadRecord(tx, principal.orgId, entry.key))
  const event = await recordEvent(tx, principal, {
    providerKey: entry.key,
    kind: 'sync_run',
    outcome,
    statusBefore: current.status,
    statusAfter: row.status,
    detail: refusal ?? run?.detail ?? { en: 'Sync completed.', ar: 'اكتملت المزامنة.' },
    occurredAt,
  })
  return { integration: row, event }
}

/** One integration's trail, newest first. Explicitly scoped, as above. */
export async function listEvents(
  tx: Tx,
  orgId: string,
  providerKey: string,
  limit: number,
): Promise<IntegrationEventRow[]> {
  const rows = await tx
    .select({
      id: integrationEvents.id,
      providerKey: integrationEvents.providerKey,
      kind: integrationEvents.kind,
      outcome: integrationEvents.outcome,
      statusBefore: integrationEvents.statusBefore,
      statusAfter: integrationEvents.statusAfter,
      detail: integrationEvents.detail,
      detailAr: integrationEvents.detailAr,
      actorId: integrationEvents.actorId,
      occurredAt: integrationEvents.occurredAt,
    })
    .from(integrationEvents)
    .where(
      and(
        eq(integrationEvents.orgId, orgId),
        eq(integrationEvents.providerKey, providerKey),
        isNull(integrationEvents.deletedAt),
      ),
    )
    .orderBy(desc(integrationEvents.occurredAt), desc(integrationEvents.id))
    .limit(limit)

  return rows.map((row) => ({
    id: row.id,
    providerKey: row.providerKey,
    kind: row.kind as IntegrationEventKind,
    outcome: row.outcome as IntegrationEventOutcome,
    statusBefore: (row.statusBefore as IntegrationStatusValue | null) ?? null,
    statusAfter: row.statusAfter as IntegrationStatusValue,
    detail: { en: row.detail, ar: row.detailAr },
    actorId: row.actorId,
    occurredAt: row.occurredAt.toISOString(),
  }))
}

/** One integration's row for the detail read. */
export async function readIntegration(
  tx: Tx,
  orgId: string,
  entry: IntegrationCatalogEntry,
): Promise<IntegrationCenterRow> {
  return present(entry, await loadRecord(tx, orgId, entry.key))
}

/** The lazy credential sealer, the shape `auth/sso.ts` settled on: a box is
 *  made on first use and only when a key is configured, so an unconfigured
 *  deployment refuses rather than throwing at boot. */
export function credentialSealer(rawKey: string, configured: boolean): () => SecretBox | null {
  let box: SecretBox | null = null
  return () => {
    if (!configured) return null
    box ??= createSecretBox(rawKey)
    return box
  }
}
