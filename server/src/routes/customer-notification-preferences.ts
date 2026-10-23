/** The customer's own notification preferences, per channel and per event,
 *  and the marketing-consent decision that is the PDPL evidence for them (MM-08).
 *
 *  **Who may call what.** These routes are the customer's own and nobody
 *  else's, exactly as the inbox beside them are (`routes/customer-app.ts`):
 *  `portalcustomer:v` *and* the `self` scope. A member of staff holding
 *  `portalcustomer:v` is refused with 403 rather than served the whole tenant's
 *  preferences, because their scope is not narrowed by a customer — RLS alone
 *  would hand them every customer's switches. Reading them for dispatch is a
 *  different act and lives in `notify/customer-preferences.ts`, under the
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
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CONSENT_EVENT,
  MARKETING_CONSENT_POLICY_VERSION,
  customerNotificationChannel,
  customerNotificationEvent,
  customerNotificationPreferenceUpsert,
  marketingConsentDecision,
  type CustomerNotificationChannel,
  type CustomerNotificationEvent,
  type CustomerNotificationPreferenceView,
  type CustomerNotificationPreferencesView,
  type MarketingConsentView,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { customerNotificationPreferences, marketingConsentRecords } from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { ApiError, badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export interface CustomerNotificationPreferencesDeps {
  db: Database
}

/** The portal grant *and* the self scope — the customer's own account, never a
 *  staff member's view of every customer's. */
function requireCustomer(principal: Principal): void {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden('Notification preferences belong to the customer and are not readable by staff.')
  }
}

/** A self-scoped account with no customer record owns no preferences at all —
 *  it may read (an empty grid, which is what there is) but not write one,
 *  because there is no customer row to hang it on. */
function requireLinkedCustomer(principal: Principal): string {
  if (!principal.customerId) {
    throw forbidden('This account is not linked to a customer record.')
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

/** The default when a customer has expressed no preference: on for every
 *  transactional event, off for marketing. Read from the contract rather than
 *  repeated here, so the screen and the sender cannot disagree about it. */
function defaultEnabled(event: CustomerNotificationEvent): boolean {
  return event !== CONSENT_EVENT
}

/** One consent decision, or the absence of one, as the screen shows it. */
function presentConsent(
  channel: CustomerNotificationChannel,
  row: { decision: string; policyVersion: string; source: string; createdAt: Date } | undefined,
): MarketingConsentView {
  return {
    channel,
    granted: row?.decision === 'granted',
    decidedAt: row ? new Date(row.createdAt).toISOString() : null,
    policyVersion: row?.policyVersion ?? null,
    source: row?.source ?? null,
  }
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
    /* No customer record: there is nothing stored and nothing that could be,
     * so the grid comes back with every default rather than an error — the same
     * fail-closed answer `r_self` gives an unlinked account elsewhere. */
    if (!customerId) {
      const rows: CustomerNotificationPreferenceView[] = customerNotificationEvent.options.flatMap((event) =>
        customerNotificationChannel.options.map((channel) => ({
          channel,
          event,
          enabled: defaultEnabled(event),
          defaultEnabled: defaultEnabled(event),
          updatedAt: null,
        })),
      )
      return {
        rows,
        consent: customerNotificationChannel.options.map((channel) => presentConsent(channel, undefined)),
        policyVersion: MARKETING_CONSENT_POLICY_VERSION,
        marketingRequiresConsent: true,
        unconfigured: [...customerNotificationChannel.options],
        linked: false,
      } satisfies CustomerNotificationPreferencesView
    }

    const { stored: prefs, latest: consents } = await withTenant(deps.db, principal, async (tx) => {
      const stored = await tx
        .select({
          channel: customerNotificationPreferences.channel,
          event: customerNotificationPreferences.event,
          enabled: customerNotificationPreferences.enabled,
          updatedAt: customerNotificationPreferences.updatedAt,
        })
        .from(customerNotificationPreferences)
        .where(
          and(
            eq(customerNotificationPreferences.customerId, customerId),
            isNull(customerNotificationPreferences.deletedAt),
          ),
        )
      const latest = await tx
        .select({
          channel: marketingConsentRecords.channel,
          decision: marketingConsentRecords.decision,
          policyVersion: marketingConsentRecords.policyVersion,
          source: marketingConsentRecords.source,
          createdAt: marketingConsentRecords.createdAt,
        })
        .from(marketingConsentRecords)
        .where(eq(marketingConsentRecords.customerId, customerId))
        .orderBy(desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))
      return { stored, latest }
    })

    const byKey = new Map(prefs.map((row) => [`${row.channel}:${row.event}`, row]))
    /* Newest decision per channel; the list is newest-first, so the first row
     * seen for a channel is the one that counts. */
    const latestByChannel = new Map<string, (typeof consents)[number]>()
    for (const row of consents) {
      if (!latestByChannel.has(row.channel)) latestByChannel.set(row.channel, row)
    }

    const rows: CustomerNotificationPreferenceView[] = customerNotificationEvent.options.flatMap((event) =>
      customerNotificationChannel.options.map((channel) => {
        const stored = byKey.get(`${channel}:${event}`)
        return {
          channel,
          event,
          enabled: stored?.enabled ?? defaultEnabled(event),
          defaultEnabled: defaultEnabled(event),
          updatedAt: stored?.updatedAt ? new Date(stored.updatedAt).toISOString() : null,
        }
      }),
    )

    return {
      rows,
      consent: customerNotificationChannel.options.map((channel) =>
        presentConsent(channel, latestByChannel.get(channel)),
      ),
      policyVersion: MARKETING_CONSENT_POLICY_VERSION,
      marketingRequiresConsent: true,
      /* A channel with no preference row and no consent decision: the customer
       * has not expressed anything on it, which the screen says rather than
       * showing a switch that looks deliberately set. */
      unconfigured: customerNotificationChannel.options.filter(
        (channel) => !prefs.some((row) => row.channel === channel) && !latestByChannel.has(channel),
      ),
      linked: true,
    } satisfies CustomerNotificationPreferencesView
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

    /* Marketing cannot be switched on through the preference route: that is a
     * consent decision, it needs the evidence row, and it is refused here in
     * words rather than accepted and silently upgraded by the trigger. */
    if (event === CONSENT_EVENT && body.enabled) {
      throw new ApiError(
        'rule_violated',
        'Marketing contact is turned on by giving consent, which is recorded. Use the marketing consent endpoint.',
        { field: 'enabled' },
      )
    }

    const row = await withTenant(deps.db, principal, async (tx) => {
      const existing = await tx
        .select()
        .from(customerNotificationPreferences)
        .where(
          and(
            eq(customerNotificationPreferences.customerId, customerId),
            eq(customerNotificationPreferences.channel, channel),
            eq(customerNotificationPreferences.event, event),
            isNull(customerNotificationPreferences.deletedAt),
          ),
        )
        .limit(1)
      const found = existing[0]

      if (found) {
        /* Setting a switch to what it already says is not a change: no write,
         * no audit row, no version bump — otherwise every screen re-save would
         * fill the audit log with noise that looks like decisions. */
        if (found.enabled === body.enabled) return { row: found, changed: false as const }
        const [updated] = await tx
          .update(customerNotificationPreferences)
          .set({ enabled: body.enabled, updatedBy: principal.userId })
          .where(eq(customerNotificationPreferences.id, found.id))
          .returning()
        if (!updated) throw badRequest('Could not save the preference.')
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'customer_notification_preference',
          entityId: updated.id,
          before: { channel: updated.channel, event: updated.event, enabled: found.enabled },
          after: { channel: updated.channel, event: updated.event, enabled: updated.enabled },
          reason: 'customer changed a notification preference',
          ...metaOf(request),
        })
        return { row: updated, changed: true as const }
      }

      const [created] = await tx
        .insert(customerNotificationPreferences)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          customerId,
          channel,
          event,
          enabled: body.enabled,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not save the preference.')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'customer_notification_preference',
        entityId: created.id,
        after: { channel, event, enabled: created.enabled },
        reason: 'customer changed a notification preference',
        ...metaOf(request),
      })
      return { row: created, changed: true as const }
    })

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

    /* The evidence row and the preference row are written together, consent
     * first: the database guard only lets a marketing preference be switched ON
     * once a grant exists, so writing them in this order is what makes the
     * transaction succeed, and writing them in one transaction is what makes
     * them impossible to disagree about. */
    const result = await withTenant(deps.db, principal, async (tx) => {
      const [record] = await tx
        .insert(marketingConsentRecords)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          customerId,
          channel,
          decision: input.granted ? 'granted' : 'withdrawn',
          policyVersion: MARKETING_CONSENT_POLICY_VERSION,
          locale: input.locale,
          source: 'portal_toggle',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!record) throw badRequest('Could not record the consent decision.')

      const existing = await tx
        .select()
        .from(customerNotificationPreferences)
        .where(
          and(
            eq(customerNotificationPreferences.customerId, customerId),
            eq(customerNotificationPreferences.channel, channel),
            eq(customerNotificationPreferences.event, CONSENT_EVENT),
            isNull(customerNotificationPreferences.deletedAt),
          ),
        )
        .limit(1)
      const found = existing[0]

      if (found) {
        if (found.enabled !== input.granted) {
          await tx
            .update(customerNotificationPreferences)
            .set({ enabled: input.granted, updatedBy: principal.userId })
            .where(eq(customerNotificationPreferences.id, found.id))
        }
      } else {
        await tx.insert(customerNotificationPreferences).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          customerId,
          channel,
          event: CONSENT_EVENT,
          enabled: input.granted,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
      }

      /* The audit entry names the decision, the channel and the policy version
       * — the same three facts as the evidence row, and no more: nothing here
       * records the customer's phone number or the notice's text. */
      await writeAudit(tx, {
        actor: principal,
        action: input.granted ? 'create' : 'update',
        entity: 'marketing_consent',
        entityId: record.id,
        before: { enabled: found?.enabled ?? null },
        after: {
          channel,
          decision: record.decision,
          policyVersion: record.policyVersion,
          locale: record.locale,
          enabled: input.granted,
        },
        reason: input.granted
          ? 'customer gave consent to marketing contact'
          : 'customer withdrew consent to marketing contact',
        ...metaOf(request),
      })
      return record
    })

    return {
      channel,
      granted: result.decision === 'granted',
      decidedAt: new Date(result.createdAt).toISOString(),
      policyVersion: result.policyVersion,
      source: result.source,
    } satisfies MarketingConsentView
  })
}