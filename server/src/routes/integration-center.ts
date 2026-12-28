/** The Integration Center (V5-03, checklist P0-14).
 *
 *  The reads and writes, and nothing else:
 *
 *    - GET    /integration-center                      the catalog + this tenant's state
 *    - GET    /integration-center/:key                 one integration
 *    - GET    /integration-center/:key/events          its trail, newest first
 *    - PUT    /integration-center/:key/credentials     seal and store a credential set
 *    - DELETE /integration-center/:key/credentials     remove it
 *    - POST   /integration-center/:key/health-check    run the check
 *    - PUT    /integration-center/:key/sync            turn sync on or off
 *    - POST   /integration-center/:key/sync            run a sync now
 *
 *  The card gateway is read here and written nowhere here: its accounts are
 *  the workshop owner's (`routes/card-accounts.ts`).
 *
 *  **Gated on `settings`** — read `v`, every write `e`. That is the module
 *  the `integrations` collection already uses (`registry.ts`), so the Center
 *  grants exactly what the old screen granted: owner and superadmin may
 *  write, a manager may read and edit, and no portal role holds any of it.
 *  The portal scopes are refused by name as well, the way
 *  `document-verification.ts` does, so a role that later gains a `settings`
 *  grant by accident still cannot reach a credential form.
 *
 *  **Every refusal is a refusal, not a status.** Nothing here answers a
 *  question it could not ask by moving a status, and there are two shapes of
 *  no:
 *
 *   - **An answer.** A health check or a sync run against an integration with
 *     no adapter *happened* — we asked, and there was nothing to ask — so it
 *     returns 200 with the reason in both languages and the attempt is
 *     written to the trail, `outcome: 'refused'`. An operator can see that
 *     somebody tried.
 *   - **A rejection.** A credential a tenant may not set, or sync turned on
 *     for an integration that is not connected, raises
 *     `IntegrationNotConfigured` and comes back as the contract's
 *     `external_dependency_unavailable` (503) with the reason in both
 *     languages. The transaction rolls back, so no row, no credential and no
 *     trail entry is written — nothing happened, and the trail says nothing
 *     happened.
 *
 *  Either way the reason is the server's own wording, so a screen never has
 *  to infer why a control is disabled.
 *
 *  Writes are audited twice over, on purpose: `writeAudit` for the ordinary
 *  who-changed-what trail, and `integration_events` for the integration's own
 *  history, which is the evidence behind its status. Neither carries a
 *  credential value.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  integrationCredentialsInput,
  integrationSyncInput,
  type IntegrationCatalogEntry,
  type IntegrationCenterWriteResult,
} from '@salis/contract'
import { writeAudit, type AuditAction } from '../audit/audit'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../http/errors'
import { requirePermission } from '../security/permissions'
import type { AuthConfig } from '../auth/config'
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import { cardGatewayRecord } from '../modules/payments/card-account.service'
import { shippedAdapters } from '../integrations/center/adapters'
import { IntegrationNotConfigured } from '../integrations/center/port'
import {
  clearCredentials,
  credentialSealer,
  entryOrThrow,
  listEvents,
  listIntegrations,
  readIntegration,
  runHealthCheck,
  runSync,
  saveCredentials,
  setSync,
  type WriteOutcome,
} from '../integrations/center/service'
import type { RouteDeps } from './collections'

const MODULE = 'settings'
const ENTITY = 'integration'
/** A page of the trail. One integration's history is short by nature — a
 *  credential saved, a check run — so this is a ceiling, not a paging scheme. */
const EVENT_LIMIT = 100

export interface IntegrationCenterDeps extends RouteDeps {
  config: IntegrationConfig
  authConfig: AuthConfig
  messaging: MessagingTransport
}

/** Card payment has several accounts to a workshop, each with its own keys and
 *  check (`routes/card-accounts.ts`): there is no one record here to write. */
const CARD = 'card_gateway'
const CARD_ELSEWHERE = {
  en: 'Card payment is set up account by account, under Card accounts. Nothing was changed.',
  ar: 'يُضبط الدفع بالبطاقة لكل حساب على حدة ضمن «حسابات البطاقات». لم يتغير شيء.',
}

/** Refuses the portal scopes by name. No portal role holds `settings`, so
 *  this is belt and braces — and the belt is the one that would still hold if
 *  a future matrix change granted one by accident. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'The Integration Center is an administrator view.',
      ar: 'مركز التكاملات مخصص لمسؤولي النظام.',
    })
  }
}

/** Every write on this surface needs `settings:e`. Named once so a route
 *  cannot be added with a read grant by mistake. */
function requireWrite(principal: Principal): void {
  requirePermission(principal, MODULE, 'e')
}

/** Our own refusal, as the client sees it: the contract's
 *  `external_dependency_unavailable` with both languages attached. */
function refusal(cause: unknown): Error {
  if (cause instanceof IntegrationNotConfigured) {
    return externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
  }
  return cause as Error
}

export function registerIntegrationCenterRoutes(app: FastifyInstance, deps: IntegrationCenterDeps): void {
  const sealer = credentialSealer(deps.authConfig.AUTH_ENCRYPTION_KEY, deps.authConfig.encryptionConfigured)

  /** The adapters, built per request because the ZATCA one reads the
   *  organization's own rows inside the caller's RLS context. */
  const adapterFor = (tx: Tx, key: string) =>
    shippedAdapters({ config: deps.config, messaging: deps.messaging, tx }).get(key)

  /** The shape every write shares: resolve the entry, do the act in one
   *  transaction, audit it, answer with the row and the event it recorded. */
  const write = async (
    request: FastifyRequest,
    action: AuditAction,
    act: (tx: Tx, principal: Principal, entry: IntegrationCatalogEntry, occurredAt: string) => Promise<WriteOutcome>,
  ): Promise<IntegrationCenterWriteResult> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requireWrite(principal)
    const key = (request.params as { key: string }).key
    const entry = entryOrThrow(key, () => notFound('Integration'))
    if (entry.key === CARD) throw ruleViolated(CARD_ELSEWHERE.en, 'key', CARD_ELSEWHERE)
    const occurredAt = new Date().toISOString()

    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const outcome = await act(tx, principal, entry, occurredAt)
        await writeAudit(tx, {
          actor: principal,
          action,
          entity: ENTITY,
          entityId: entry.key,
          /* The row as the Center presents it — field names, a status and a
           * reason. There is no credential value in it to leak into an audit
           * blob, because `present()` cannot produce one. */
          after: outcome.integration,
          ...metaOf(request),
        })
        return outcome
      })
    } catch (error) {
      throw refusal(error)
    }
  }

  /* --------------------------------------------------- the catalog + state */
  app.get('/integration-center', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) =>
      listIntegrations(tx, principal.orgId, await cardGatewayRecord(tx, principal.orgId)),
    )
  })

  /* ---------------------------------------------------- one integration */
  app.get('/integration-center/:key', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const entry = entryOrThrow((request.params as { key: string }).key, () => notFound('Integration'))
    return withTenant(deps.db, principal, async (tx) =>
      readIntegration(tx, principal.orgId, entry, entry.key === CARD ? await cardGatewayRecord(tx, principal.orgId) : undefined),
    )
  })

  /* ------------------------------------------------------------- the trail */
  app.get('/integration-center/:key/events', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const entry = entryOrThrow((request.params as { key: string }).key, () => notFound('Integration'))
    return withTenant(deps.db, principal, async (tx) => ({
      providerKey: entry.key,
      events: await listEvents(tx, principal.orgId, entry.key, EVENT_LIMIT),
    }))
  })

  /* ------------------------------------------------------ credentials */
  const valuesOf = (body: unknown): Record<string, string> => {
    const parsed = integrationCredentialsInput.safeParse(body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid credentials.', issue?.path.join('.'))
    }
    if (Object.keys(parsed.data.values).length === 0) {
      throw badRequest('Give at least one credential field, or remove the credentials instead.', 'values')
    }
    return parsed.data.values
  }

  app.put('/integration-center/:key/credentials', async (request) =>
    write(request, 'update', async (tx, principal, entry, occurredAt) =>
      saveCredentials(tx, principal, { entry, values: valuesOf(request.body), occurredAt, sealer }),
    ),
  )

  app.delete('/integration-center/:key/credentials', async (request) =>
    write(request, 'delete', async (tx, principal, entry, occurredAt) =>
      clearCredentials(tx, principal, { entry, occurredAt }),
    ),
  )

  /* ---------------------------------------------------- connection check */
  app.post('/integration-center/:key/health-check', async (request) =>
    write(request, 'command', async (tx, principal, entry, occurredAt) =>
      runHealthCheck(tx, principal, { entry, adapter: adapterFor(tx, entry.key), occurredAt }),
    ),
  )

  /* ---------------------------------------------------------- sync controls */
  app.put('/integration-center/:key/sync', async (request) =>
    write(request, 'update', async (tx, principal, entry, occurredAt) => {
      const parsed = integrationSyncInput.safeParse(request.body)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        throw badRequest(issue?.message ?? 'Invalid sync setting.', issue?.path.join('.'))
      }
      return setSync(tx, principal, {
        entry,
        adapter: adapterFor(tx, entry.key),
        enabled: parsed.data.enabled,
        occurredAt,
      })
    }),
  )

  app.post('/integration-center/:key/sync', async (request) =>
    write(request, 'command', async (tx, principal, entry, occurredAt) =>
      runSync(tx, principal, { entry, adapter: adapterFor(tx, entry.key), occurredAt }),
    ),
  )
}
