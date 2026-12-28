/** The customer's own notification preferences, per channel and per event,
 *  and the marketing-consent decision that is the PDPL evidence for them (MM-08).
 *
 *  **Who may call what.** These routes are the customer's own and nobody
 *  else's, exactly as the inbox beside them are (`routes/customer-app.ts`):
 *  `portalcustomer:v` *and* the `self` scope. A member of staff holding
 *  `portalcustomer:v` is refused with 403 rather than served the whole tenant's
 *  preferences, because their scope is not narrowed by a customer — RLS alone
 *  would hand them every customer's switches. Reading them for dispatch is a
 *  different act and lives in `notifications/customer-preferences.ts`, under the
 *  caller's own scope, where a marketing run needs it.
 *
 *  **Marketing is not a preference, it is a consent.** `PUT …/marketing/sms`
 *  with `{ "enabled": true }` is refused: the opt-in is
 *  `POST …/marketing-consent`, which writes the append-only evidence row and
 *  the preference row in one transaction. That is also enforced in the database
 *  (`customer_notification_preferences_guard`, `drizzle/0088`), so a second
 *  route cannot skip the evidence step either.
 *
 *  Everything else is an ordinary preference: the customer switches a channel
 *  off for one event and the sender stops using it. No row at all means the
 *  event's default, which the response states per row rather than leaving the
 *  client to re-derive.
 *
 *  The rules live in `modules/customer-notification-preferences/…service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerNotificationChannel,
  customerNotificationEvent,
  customerNotificationPreferenceUpsert,
  marketingConsentDecision,
  type CustomerNotificationChannel,
  type CustomerNotificationEvent,
  type CustomerNotificationPreferenceView,
  type MarketingConsentView,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { NOT_LINKED_TO_CUSTOMER } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as preferences from '../modules/customer-notification-preferences/customer-notification-preferences.service'
import { defaultEnabled } from '../modules/customer-notification-preferences/customer-notification-preferences.service'

export interface CustomerNotificationPreferencesDeps {
  db: Database
}

/** The portal grant *and* the self scope — the customer's own account, never a
 *  staff member's view of every customer's. */
function requireCustomer(principal: Principal): void {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden({
      en: 'Notification preferences belong to the customer and are not readable by staff.',
      ar: 'تفضيلات الإشعارات تخص العميل، ولا يمكن للموظفين الاطلاع عليها.',
    })
  }
}

/** A self-scoped account with no customer record owns no preferences at all —
 *  it may read (an empty grid, which is what there is) but not write one,
 *  because there is no customer row to hang it on. */
function requireLinkedCustomer(principal: Principal): string {
  if (!principal.customerId) {
    throw forbidden(NOT_LINKED_TO_CUSTOMER)
  }
  return principal.customerId
}

function parse<T>(
  schema: {
    safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

/** `:channel` and `:event` are path segments, so they are parsed by the same
 *  enums the body uses rather than trusted as strings. */
function parseChannel(raw: string): CustomerNotificationChannel {
  const parsed = customerNotificationChannel.safeParse(raw)
  if (!parsed.success) throw badRequest('Unknown notification channel.', 'channel')
  return parsed.data
}

function parseEvent(raw: string): CustomerNotificationEvent {
  const parsed = customerNotificationEvent.safeParse(raw)
  if (!parsed.success) throw badRequest('Unknown notification event.', 'event')
  return parsed.data
}

export function registerCustomerNotificationPreferenceRoutes(
  app: FastifyInstance,
  deps: CustomerNotificationPreferencesDeps,
): void {
  /* ─────────────────────────────────────────────────────────── read them all */

  app.get('/customer-app/notification-preferences', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal)

    const customerId = principal.customerId
    /* No customer record: the grid of defaults, without opening a transaction. */
    if (!customerId) return preferences.unlinkedGrid()

    const stored = await withTenant(deps.db, principal, (tx) => preferences.storedPreferences(tx, customerId))
    return preferences.presentGrid(stored)
  })

  /* ─────────────────────────────────────────────────── one transactional switch */

  app.put('/customer-app/notification-preferences/:channel/:event', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal)
    const customerId = requireLinkedCustomer(principal)
    const { channel: rawChannel, event: rawEvent } = request.params as { channel: string; event: string }
    const channel = parseChannel(rawChannel)
    const event = parseEvent(rawEvent)
    const body = parse(customerNotificationPreferenceUpsert, request.body, 'Invalid preference.')
    preferences.checkPreferenceSwitch(event, body.enabled)

    const row = await withTenant(deps.db, principal, (tx) =>
      preferences.setPreference(tx, principal, customerId, channel, event, body.enabled, metaOf(request)),
    )

    return {
      channel,
      event,
      enabled: row.row.enabled,
      defaultEnabled: defaultEnabled(event),
      updatedAt: new Date(row.row.updatedAt).toISOString(),
      changed: row.changed,
    } satisfies CustomerNotificationPreferenceView & { changed: boolean }
  })

  /* ─────────────────────────────────────────────────────── consent, with proof */

  app.post('/customer-app/notification-preferences/marketing-consent', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal)
    const customerId = requireLinkedCustomer(principal)
    const input = parse(marketingConsentDecision, request.body, 'Invalid consent decision.')
    const channel = input.channel

    const result = await withTenant(deps.db, principal, (tx) =>
      preferences.decideMarketingConsent(tx, principal, customerId, input, metaOf(request)),
    )

    return {
      channel,
      granted: result.decision === 'granted',
      decidedAt: new Date(result.createdAt).toISOString(),
      policyVersion: result.policyVersion,
      source: result.source,
    } satisfies MarketingConsentView
  })
}
