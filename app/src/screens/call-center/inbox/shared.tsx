import { Icon } from '@/components/ui/Icon'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError, type CallLogRow } from '@/data/repository'

/** The Inbox's shared vocabulary: channels, cache keys, the conversation
 *  shape and the two small display pieces every pane uses. The composition
 *  and the screen's notes live in ../Inbox.tsx. */

/** No push channel exists; conversations are re-read on this interval. */
export const POLL_MS = 15_000
export const INBOX_ROUTE = '/inbox'
export const KEYS = {
  chat: ['inbox', 'chat'] as const,
  portal: ['inbox', 'portal'] as const,
  followUps: ['inbox', 'follow-ups'] as const,
}

export type Channel = 'chat' | 'portal' | 'call'
export type ChannelFilter = 'all' | Channel

export interface Conversation {
  key: string
  channel: Channel
  customerId: string | null
  customerName: string
  preview: string
  at: string | null
  status: { tone: StatusTone; label: string }
  /** A job card the record itself names — never one inferred from a name. */
  jobCode: string | null
}

export const CHANNEL_ICON: Record<Channel, string> = { chat: 'MessageSquare', portal: 'Globe', call: 'Phone' }
export const CHANNEL_LABEL: Record<Channel, string> = { chat: 'Chat', portal: 'Portal', call: 'Call' }
export const CHANNEL_FAILURE: Record<Channel, string> = {
  chat: 'Could not read chat conversations',
  portal: 'Could not read portal messages',
  call: 'Could not read logged calls',
}

/** Stages and statuses after which a job card is off the floor. */
export const CLOSED_STAGES = new Set(['invoiced', 'closed', 'delivered', 'cancelled'])
export const CLOSED_STATUSES = new Set(['delivered', 'cancelled', 'completed'])

export const CALL_TONE: Record<CallLogRow['status'], StatusTone> = {
  logged: 'neutral',
  follow_up_required: 'attention',
  resolved: 'done',
}

export function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

export function isForbidden(cause: unknown): boolean {
  return cause instanceof RepositoryError && cause.code === 'forbidden'
}

export function encodeKey(channel: Channel, id: string): string {
  return `${channel}:${id}`
}

export function decodeKey(pathname: string): { channel: Channel; id: string; key: string } | null {
  if (!pathname.startsWith(`${INBOX_ROUTE}/`)) return null
  const key = decodeURIComponent(pathname.slice(INBOX_ROUTE.length + 1))
  const split = key.indexOf(':')
  if (split < 1) return null
  const channel = key.slice(0, split)
  if (channel !== 'chat' && channel !== 'portal' && channel !== 'call') return null
  return { channel, id: key.slice(split + 1), key }
}

export function newestFirst(a: Conversation, b: Conversation): number {
  return (b.at ?? '').localeCompare(a.at ?? '')
}

export function ChannelChip({ channel }: { channel: Channel }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone="neutral" icon={<Icon name={CHANNEL_ICON[channel]} size={12} />}>
      {t(CHANNEL_LABEL[channel])}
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

