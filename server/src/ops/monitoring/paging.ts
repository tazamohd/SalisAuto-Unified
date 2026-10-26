/** Paging a named responder (MVP-26 · C050) — an ops alert email on the one
 *  transport this deployment already has.
 *
 *  No new channel is built. The SMTP sender `app.ts` constructs for
 *  transactional mail (`integrations/email.ts`) is the port, exactly as
 *  `integrations/security-alerts.ts` reuses it for new-device alerts: same
 *  relay, same `message_deliveries` ledger, same per-recipient hourly budget
 *  — which for paging is a feature, not a limitation, because an alert storm
 *  that cannot mail-bomb the on-call address is a storm that still gets read.
 *
 *  The boundary is honest in both directions:
 *    - unconfigured → `PagingUnavailable` naming the keys that would turn it
 *      on, and the drill records `refused`, never a delivery that did not
 *      happen;
 *    - mock → the message is rendered and kept, `mock: true` is reported, and
 *      no mailbox is reached — a drill against the mock proves the routing,
 *      not the relay.
 */
import type { EmailSender } from '../../integrations/email'
import type { Locale } from '../../integrations/templates'
import type { CatalogueAlert } from './catalogue'
import type { Responder, Rung } from './oncall'

export interface PageInput {
  responder: Responder
  rung: Rung
  alert: CatalogueAlert
  locale: Locale
  at: Date
  /** True when the page is a drill: the subject and body say so, so a test
   *  page can never be mistaken for a real incident. */
  drill: boolean
}

export type PageResult =
  | { outcome: 'delivered'; transport: string; mock: boolean; messageId: string | null; to: Responder }
  /** No transport at all: the keys name what would turn paging on. */
  | { outcome: 'refused'; transport: string; requires: readonly string[]; to: Responder }
  /** A configured relay refused the message: the transport is set, the send
   *  failed. Distinct from `refused` so the remedy is not "set the keys you
   *  already set". */
  | { outcome: 'failed'; transport: string; reason: string; to: Responder }

export async function pageResponder(sender: EmailSender, input: PageInput): Promise<PageResult> {
  const { responder: who, alert, at } = input
  try {
    const result = await sender.send({
      to: who.email,
      locale: input.locale,
      template: {
        kind: 'ops_alert',
        alertId: alert.id,
        severity: alert.severity,
        /* The summary the catalogue carries, already in the recipient's
         * language — the body never falls back to the other one. */
        summary: input.locale === 'ar' ? alert.summary.ar : alert.summary.en,
        rung: input.rung,
        runbook: 'docs/29_OPERATIONS_DEVOPS/ON_CALL.md',
        at: at.toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
        drill: input.drill,
      },
    })
    return { outcome: 'delivered', transport: sender.name, mock: result.mock, messageId: result.messageId, to: who }
  } catch (error) {
    /* An unconfigured sender throws with `requires` (EmailUnavailable): that
     * refusal is the honest "paging absent" state the posture endpoint and
     * the drill both report. A relay refusal carries no `requires` — the
     * transport exists and the send failed, which is a different remedy. */
    if (error && typeof error === 'object' && 'requires' in error && Array.isArray((error as { requires: unknown }).requires)) {
      return {
        outcome: 'refused',
        transport: sender.name,
        requires: (error as { requires: string[] }).requires as readonly string[],
        to: who,
      }
    }
    return { outcome: 'failed', transport: sender.name, reason: error instanceof Error ? error.message : String(error), to: who }
  }
}
