import type { InboxChannel, InboxConversation } from '@contract'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { CallLogRow } from '@/data/repository'
import { inboxApi } from '@/data/repository/apis-inbox'
import { repositoryMessage } from '@/screens/registry/writes'

/** The Inbox's shared vocabulary: channels, cache keys, the reads more than
 *  one pane uses and two small display pieces. The composition and the
 *  screen's notes live in ../Inbox.tsx. */

/** No push channel exists; conversations are re-read on this interval. */
export const POLL_MS = 15_000
export const INBOX_ROUTE = '/inbox'
export const KEYS = {
  all: ['inbox'] as const,
  list: ['inbox', 'conversations'] as const,
  one: ['inbox', 'conversation'] as const,
  customer: ['inbox', 'customer'] as const,
  quickReplies: ['inbox', 'quick-replies'] as const,
  followUps: ['inbox', 'follow-ups'] as const,
}

export const CHANNEL_ICON: Record<InboxChannel, string> = { chat: 'MessageSquare', portal: 'Globe', call: 'Phone' }
export const CHANNEL_LABEL: Record<InboxChannel, string> = { chat: 'Chat', portal: 'Portal', call: 'Call' }

export const CALL_TONE: Record<CallLogRow['status'], StatusTone> = {
  logged: 'neutral',
  follow_up_required: 'attention',
  resolved: 'done',
}

/** The customer rang and nobody spoke to them. */
export function isMissedCall({ call }: Pick<InboxConversation, 'call'>): boolean {
  return call?.direction === 'inbound' && (call.disposition === 'no_answer' || call.disposition === 'voicemail')
}

export interface Selected {
  channel: InboxChannel
  id: string
  key: string
}

export function encodeKey({ channel, id }: { channel: InboxChannel; id: string }): string {
  return `${channel}:${id}`
}

export function decodeKey(pathname: string): Selected | null {
  if (!pathname.startsWith(`${INBOX_ROUTE}/`)) return null
  const key = decodeURIComponent(pathname.slice(INBOX_ROUTE.length + 1))
  const split = key.indexOf(':')
  if (split < 1) return null
  const channel = key.slice(0, split)
  if (channel !== 'chat' && channel !== 'portal' && channel !== 'call') return null
  return { channel, id: key.slice(split + 1), key }
}

/** Says a write failed, in the server's own words. */
export function useWriteFailed() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  return (cause: unknown) =>
    toast.show({ title: t('That did not go through'), description: repositoryMessage(cause, t, rtl), error: true })
}

/** Their open jobs, how to reach them, and what they can be sent. */
export function useInboxCustomer(customerId: string | null | undefined) {
  const { can } = useSession()
  return useQuery({
    queryKey: [...KEYS.customer, customerId ?? ''],
    queryFn: () => inboxApi!.customer(customerId!),
    enabled: inboxApi !== null && Boolean(customerId) && can('customers', 'v'),
    retry: false,
  })
}

export function ChannelChip({ channel, missed }: { channel: InboxChannel; missed?: boolean }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone="neutral" icon={<Icon name={missed ? 'PhoneMissed' : CHANNEL_ICON[channel]} size={12} />}>
      {t(missed ? 'Missed call' : CHANNEL_LABEL[channel])}
    </StatusChip>
  )
}

export function When({ at }: { at: string | null }) {
  const { language } = usePreferences()
  if (!at) return null
  return (
    <span dir="ltr" className="whitespace-nowrap font-mono text-xs text-muted">
      {formatDate(at, language, DATE_TIME)}
    </span>
  )
}
