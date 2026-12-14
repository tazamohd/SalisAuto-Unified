/** Customer notification preference rules (MM-08): the per-channel,
 *  per-event grid with its defaults, one transactional switch, and the
 *  marketing-consent decision that is the PDPL evidence for the marketing row.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `customer-notification-preferences.repository.ts`. Who may call what — the
 *  portal grant *and* the `self` scope, and a linked customer record for a
 *  write — is checked in the route before any of this runs; the "why" is
 *  written at the top of `routes/customer-notification-preferences.ts`.
 */
import { ulid } from 'ulid'
import {
  CONSENT_EVENT,
  MARKETING_CONSENT_POLICY_VERSION,
  customerNotificationChannel,
  customerNotificationEvent,
  type CustomerNotificationChannel,
  type CustomerNotificationEvent,
  type CustomerNotificationPreferenceView,
  type CustomerNotificationPreferencesView,
  type MarketingConsentDecision,
  type MarketingConsentView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, badRequest } from '../../http/errors'
import * as repo from './customer-notification-preferences.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The default when a customer has expressed no preference: on for every
 *  transactional event, off for marketing. Read from the contract rather than
 *  repeated here, so the screen and the sender cannot disagree about it. */
export function defaultEnabled(event: CustomerNotificationEvent): boolean {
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

/* ─────────────────────────────────────────────────────────── read them all */

/** No customer record: there is nothing stored and nothing that could be,
 *  so the grid comes back with every default rather than an error — the same
 *  fail-closed answer `r_self` gives an unlinked account elsewhere. */
export function unlinkedGrid(): CustomerNotificationPreferencesView {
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

/** The stored preferences and consent decisions of a linked customer. Read
 *  inside the transaction; `presentGrid` turns them into the screen's grid. */
export async function storedPreferences(tx: Tx, customerId: string) {
  const stored = await repo.listPreferences(tx, customerId)
  const latest = await repo.listConsentDecisions(tx, customerId)
  return { stored, latest }
}

export function presentGrid({
  stored: prefs,
  latest: consents,
}: Awaited<ReturnType<typeof storedPreferences>>): CustomerNotificationPreferencesView {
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
}

/* ─────────────────────────────────────────────────── one transactional switch */

/** Marketing cannot be switched on through the preference route: that is a
 *  consent decision, it needs the evidence row, and it is refused here in
 *  words rather than accepted and silently upgraded by the trigger. Checked
 *  before the transaction opens, as it always was. */
export function checkPreferenceSwitch(event: CustomerNotificationEvent, enabled: boolean): void {
  if (event === CONSENT_EVENT && enabled) {
    throw new ApiError(
      'rule_violated',
      'Marketing contact is turned on by giving consent, which is recorded. Use the marketing consent endpoint.',
      { field: 'enabled' },
    )
  }
}

export async function setPreference(
  tx: Tx,
  principal: Principal,
  customerId: string,
  channel: CustomerNotificationChannel,
  event: CustomerNotificationEvent,
  enabled: boolean,
  meta: AuditMeta = {},
): Promise<{ row: repo.PreferenceRow; changed: boolean }> {
  const found = await repo.findPreference(tx, customerId, channel, event)

  if (found) {
    /* Setting a switch to what it already says is not a change: no write,
     * no audit row, no version bump — otherwise every screen re-save would
     * fill the audit log with noise that looks like decisions. */
    if (found.enabled === enabled) return { row: found, changed: false as const }
    const updated = await repo.updatePreferenceEnabled(tx, found.id, enabled, principal.userId)
    if (!updated) throw badRequest('Could not save the preference.')
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'customer_notification_preference',
      entityId: updated.id,
      before: { channel: updated.channel, event: updated.event, enabled: found.enabled },
      after: { channel: updated.channel, event: updated.event, enabled: updated.enabled },
      reason: 'customer changed a notification preference',
      ...meta,
    })
    return { row: updated, changed: true as const }
  }

  const created = await repo.insertPreference(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    customerId,
    channel,
    event,
    enabled,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!created) throw badRequest('Could not save the preference.')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'customer_notification_preference',
    entityId: created.id,
    after: { channel, event, enabled: created.enabled },
    reason: 'customer changed a notification preference',
    ...meta,
  })
  return { row: created, changed: true as const }
}

/* ─────────────────────────────────────────────────────── consent, with proof */

/** The evidence row and the preference row are written together, consent
 *  first: the database guard only lets a marketing preference be switched ON
 *  once a grant exists, so writing them in this order is what makes the
 *  transaction succeed, and writing them in one transaction is what makes
 *  them impossible to disagree about. */
export async function decideMarketingConsent(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: MarketingConsentDecision,
  meta: AuditMeta = {},
): Promise<repo.ConsentRow> {
  const channel = input.channel
  const record = await repo.insertConsentRecord(tx, {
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
  })
  if (!record) throw badRequest('Could not record the consent decision.')

  const found = await repo.findPreference(tx, customerId, channel, CONSENT_EVENT)

  if (found) {
    if (found.enabled !== input.granted) {
      await repo.setPreferenceEnabled(tx, found.id, input.granted, principal.userId)
    }
  } else {
    await repo.addPreference(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      customerId,
      channel,
      event: CONSENT_EVENT,
      enabled: input.granted,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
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
    ...meta,
  })
  return record
}
