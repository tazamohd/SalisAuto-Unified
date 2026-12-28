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
 *    - GET|PUT /integration-center/card_gateway/card-payments
 *                                                     card payment for this workshop
 *
 *  The card gateway's keys, check and switch are the workshop owner's alone
 *  (`modules/payments/card-account.service.ts`).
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
  cardPaymentsSwitchInput,
  integrationCredentialsInput,
  integrationSyncInput,
  type IntegrationCatalogEntry,
  type IntegrationCenterWriteResult,
} from '@salis/contract'
import { writeAudit, type AuditAction } from '../audit/audit'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, externalDependencyUnavailable, forbidden, notFound } from '../http/errors'
import { requirePermission } from '../security/permissions'
import type { AuthConfig } from '../auth/config'
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import type { FetchLike } from '../integrations/http'
import * as cardAccount from '../modules/payments/card-account.service'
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
  paymentFetch?: FetchLike
  /** `APP_ENV`: which card keys are accepted here. */
  appEnv: string
}

const CARD = 'card_gateway'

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

  const cards: cardAccount.CardAccountDeps = {
    db: deps.db,
    config: deps.config,
    appEnv: deps.appEnv,
    sealer,
    fetchImpl: deps.paymentFetch,
  }

  /** The adapters, built per request because the ZATCA and card ones read the
   *  organization's own rows inside the caller's RLS context. */
  const adapterFor = (tx: Tx, key: string, checkCard: () => Promise<cardAccount.CardCheck['result']>) =>
    shippedAdapters({ config: deps.config, checkCard, messaging: deps.messaging, tx }).get(key)
  const noCardCheck = async (): Promise<never> => {
    throw new Error('only a card connection check asks the card account')
  }

  /** The card gateway's credentials and check belong to the workshop's owner. */
  const ownerFor = (request: FastifyRequest) => {
    if ((request.params as { key: string }).key !== CARD) return
    const principal = principalOf(request)
    requireStaff(principal)
    requireWrite(principal)
    cardAccount.assertWorkshopOwner(principal)
  }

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
    return withTenant(deps.db, principal, async (tx) => listIntegrations(tx, principal.orgId))
  })

  /* ---------------------------------------------------- one integration */
  app.get('/integration-center/:key', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    const entry = entryOrThrow((request.params as { key: string }).key, () => notFound('Integration'))
    return withTenant(deps.db, principal, async (tx) => readIntegration(tx, principal.orgId, entry))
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

  app.put('/integration-center/:key/credentials', async (request) => {
    ownerFor(request)
    const key = (request.params as { key: string }).key
    if (key !== CARD) {
      return write(request, 'update', async (tx, principal, entry, occurredAt) =>
        saveCredentials(tx, principal, { entry, values: valuesOf(request.body), occurredAt, sealer }),
      )
    }
    /* Which account the new keys reach is asked of Moyasar first, with no lock
     * held; the rule is applied under the row lock. */
    const values = cardAccount.assertKeysAcceptable(cards, valuesOf(request.body))
    const verdict = await cardAccount.probeAccount(cards, principalOf(request), values)
    return write(request, 'update', async (tx, principal, entry, occurredAt) => {
      const change = await cardAccount.lockForKeyChange(tx, principal, verdict)
      const saved = await saveCredentials(tx, principal, { entry, values, occurredAt, sealer })
      await cardAccount.recordKeyChange(tx, principal.orgId, change)
      return saved
    })
  })

  app.delete('/integration-center/:key/credentials', async (request) => {
    ownerFor(request)
    return write(request, 'delete', async (tx, principal, entry, occurredAt) => {
      if (entry.key !== CARD) return clearCredentials(tx, principal, { entry, occurredAt })
      await cardAccount.lockForKeyRemoval(tx, principal)
      const cleared = await clearCredentials(tx, principal, { entry, occurredAt })
      await cardAccount.recordKeyRemoval(tx, principal.orgId)
      return cleared
    })
  })

  /* ------------------------------------------------ card payment, on or off */
  app.get('/integration-center/card_gateway/card-payments', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => cardAccount.cardPaymentsSetup(cards, tx, principal))
  })

  app.put('/integration-center/card_gateway/card-payments', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requireWrite(principal)
    cardAccount.assertWorkshopOwner(principal)
    const parsed = cardPaymentsSwitchInput.safeParse(request.body)
    if (!parsed.success) throw badRequest('Say whether card payment is on: enabled true or false.', 'enabled')
    return withTenant(deps.db, principal, async (tx) => {
      const setup = await cardAccount.setCardPayments(cards, tx, principal, parsed.data.enabled)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: CARD,
        after: { cardPaymentsEnabled: setup.enabled },
        ...metaOf(request),
      })
      return setup
    })
  })

  /* ---------------------------------------------------- connection check */
  app.post('/integration-center/:key/health-check', async (request) => {
    ownerFor(request)
    if ((request.params as { key: string }).key !== CARD) {
      return write(request, 'command', async (tx, principal, entry, occurredAt) =>
        runHealthCheck(tx, principal, { entry, adapter: adapterFor(tx, entry.key, noCardCheck), occurredAt }),
      )
    }
    /* Moyasar is asked before the transaction, so its answer holds no lock. */
    const check = await cardAccount.checkCardAccount(cards, principalOf(request).orgId)
    return write(request, 'command', async (tx, principal, entry, occurredAt) => {
      await cardAccount.lockForCheck(tx, principal.orgId, check)
      const adapter = adapterFor(tx, entry.key, async () => check.result)
      const outcome = await runHealthCheck(tx, principal, { entry, adapter, occurredAt })
      await cardAccount.recordCardCheck(tx, principal.orgId, check.checkedDigest)
      return outcome
    })
  })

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
        adapter: adapterFor(tx, entry.key, noCardCheck),
        enabled: parsed.data.enabled,
        occurredAt,
      })
    }),
  )

  app.post('/integration-center/:key/sync', async (request) =>
    write(request, 'command', async (tx, principal, entry, occurredAt) =>
      runSync(tx, principal, { entry, adapter: adapterFor(tx, entry.key, noCardCheck), occurredAt }),
    ),
  )
}
