import { useState } from 'react'
import { firstOffered, channelOffered, useOtpChannels } from '@/screens/auth/OtpChannelPicker'
import { Icon } from '@/components/ui/Icon'
import { RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** How an approval link may travel, for the two places staff send one from:
 *  the estimate board's customer panel and the customer-approval screen's card.
 *
 *  Only what the server can carry is offered (`GET /auth/providers`), and the
 *  picker starts on SMS. It asks about one-time codes on purpose: a link whose
 *  code cannot be sent is a link the customer cannot sign. */
export type LinkChannel = 'sms' | 'whatsapp'

const CHANNELS: readonly LinkChannel[] = ['sms', 'whatsapp']

export const LINK_CHANNEL_LABEL: Record<LinkChannel, string> = { sms: 'SMS', whatsapp: 'WhatsApp' }

export function useLinkChannels(enabled: boolean): {
  /** Empty when the server can send no message at all. */
  offered: readonly LinkChannel[]
  channel: LinkChannel
  setChannel: (next: LinkChannel) => void
} {
  const availability = useOtpChannels(enabled)
  const [picked, setChannel] = useState<LinkChannel>('sms')
  return {
    offered: CHANNELS.filter((channel) => channelOffered(channel, availability)),
    channel: firstOffered(CHANNELS, availability, picked),
    setChannel,
  }
}

/** Where the message is about to go: the channel and the number's last four
 *  digits, never the whole number. */
export function LinkDestination({ channel, phone }: { channel: LinkChannel; phone?: string | null }) {
  const { t } = usePreferences()
  const digits = (phone ?? '').replace(/\D/g, '').slice(-4)
  const text = digits.length === 4
    ? t('Goes by {channel} to the number ending in {digits}.').replace('{digits}', digits)
    : t('Goes by {channel} to the number on the customer’s record.')
  return <p className="m-0 text-sm text-muted">{text.replace('{channel}', t(LINK_CHANNEL_LABEL[channel]))}</p>
}

/** No channel is connected: the two ways that need no message. */
export function MessagesNotConnected() {
  const { t } = usePreferences()
  return (
    <p role="note" className="m-0 flex items-start gap-1.5 text-sm text-salis-orange-ink">
      <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
      <span>
        {t('Messages are not connected on this server. Copy the link and send it yourself, or sign on the customer’s behalf.')}
      </span>
    </p>
  )
}

/** What a draft became when its link could not be created. */
export type DraftState = 'sent' | 'draft' | 'unknown'

export const DRAFT_STATE_TEXT: Record<DraftState, string> = {
  sent: 'The estimate is marked as sent, but the customer has no link yet. Try again.',
  draft: 'The estimate is still a draft. Nothing was sent.',
  unknown: 'The estimate may already be marked as sent. Reload the page to check.',
}

/** The server marks a draft sent and creates its link together, so its refusal
 *  means neither happened. With no answer, or a gateway's, nobody can say. */
export function draftStateAfter(cause: unknown): DraftState {
  const refused = cause instanceof RepositoryError && cause.code !== 'network' && cause.code !== 'internal'
  return refused ? 'draft' : 'unknown'
}
