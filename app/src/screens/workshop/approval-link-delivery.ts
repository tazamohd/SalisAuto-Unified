import type { ApprovalLinkDeliveryOutcome } from '@/data/repository'

/** What staff are told after an approval link is sent, and what they can do
 *  next (FIX-011). One table for both places the link is sent from — the
 *  estimate board's customer panel and the customer-approval screen's card —
 *  which used to keep two copies and colour the same failure differently.
 *
 *  Never "delivered": the provider accepting the message is the most this
 *  deployment learns at send time. The provider's later delivery report lands
 *  in `message_deliveries` but is not tied back to the link, so no screen can
 *  claim the customer received it. */
export const APPROVAL_LINK_OUTCOME_TEXT: Record<ApprovalLinkDeliveryOutcome, string> = {
  accepted: 'Sent. The provider accepted the message.',
  sent_mock: 'Sent through the test messaging transport; no real message left the system.',
  unavailable: 'Messaging is not set up for this garage. Copy the link and send it yourself.',
  channel_unavailable: 'WhatsApp is not connected for this garage. Send by SMS instead.',
  test_blocked:
    'Nothing was sent: this is a test environment, and this number is not one of its approved test numbers.',
  opted_out: 'The customer turned off estimate messages on this channel. Copy the link instead.',
  no_phone: 'The customer record has no phone number. Copy the link instead.',
  failed: 'The message could not be sent. Try again, or copy the link and send it yourself.',
}

/** Shown with a link the customer can read but not sign, because the one-time
 *  code it asks for cannot be texted. Without it staff copy the link over and
 *  wait for a signature that cannot come. */
export const CODE_UNAVAILABLE_TEXT =
  "The customer can read the estimate on this link but cannot sign it, because one-time codes cannot be texted from here yet. Take their answer in person or by phone, then use “Sign on the customer's behalf”."

/** - `sent`: the provider (or the test transport) took the message — blue.
 *  - `retry`: the provider refused or could not be reached. Sending again may
 *    work, so a Try again control is offered — orange.
 *  - `manual`: no message went out and sending again will not change that
 *    (no number, the customer opted out on this channel, messaging is not set
 *    up, a test environment held it back). The link is still there to copy —
 *    orange, with no retry. For an opt-out, or a channel the provider does not
 *    carry, the other channel is still on the Send by picker. */
export type ApprovalLinkDeliveryKind = 'sent' | 'retry' | 'manual'

export function approvalLinkDeliveryKind(outcome: ApprovalLinkDeliveryOutcome): ApprovalLinkDeliveryKind {
  switch (outcome) {
    case 'accepted':
    case 'sent_mock':
      return 'sent'
    case 'failed':
      return 'retry'
    case 'unavailable':
    case 'channel_unavailable':
    case 'test_blocked':
    case 'opted_out':
    case 'no_phone':
      return 'manual'
  }
}
