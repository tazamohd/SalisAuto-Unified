import { Badge } from '@/components/ui/Badge'
import { usePreferences } from '@/providers/PreferencesProvider'

/** CRM: pipeline, opportunities, campaigns, segments and tasks.
 *
 *  Pipeline stages run cold → won on the blue scale; `lost` is neutral slate
 *  rather than red, and `urgent` priority is the only orange (README §7). */

export const STAGE_TONE: Record<string, readonly [string, string]> = {
  new: ['var(--tint-neutral)', 'var(--text-muted)'],
  qualified: ['rgba(11,179,255,.12)', 'var(--salis-bright-ink)'],
  proposal: ['var(--tint-blue)', 'var(--salis-blue)'],
  negotiation: ['rgba(10,94,215,.16)', 'var(--salis-blue)'],
  won: ['rgba(11,31,59,.12)', 'var(--salis-navy)'],
  lost: ['var(--tint-neutral)', 'var(--text-muted)'],
}

export const PRIORITY_TONE: Record<string, readonly [string, string]> = {
  urgent: ['rgba(249,115,22,.12)', 'var(--salis-orange-ink)'],
  high: ['rgba(249,115,22,.08)', 'var(--salis-orange-ink)'],
  medium: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  low: ['var(--tint-blue)', 'var(--salis-blue)'],
}

export const STATUS_TONE: Record<string, readonly [string, string]> = {
  running: ['var(--tint-blue)', 'var(--salis-blue)'],
  scheduled: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  completed: ['var(--tint-navy)', 'var(--salis-navy)'],
  todo: ['var(--tint-neutral)', 'var(--text-muted)'],
  in_progress: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  done: ['var(--tint-blue)', 'var(--salis-blue)'],
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  paused: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
}

export function Tone({
  value,
  palette,
  label,
}: {
  value: string | null | undefined
  palette: Record<string, readonly [string, string]>
  label?: string
}) {
  const { t } = usePreferences()
  const normalized = value?.trim() || 'Unknown'
  const [bg, fg] = palette[normalized] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  const text = label ?? normalized.replace(/_/g, ' ')
  return (
    <Badge background={bg} color={fg}>
      {t(text[0].toUpperCase() + text.slice(1))}
    </Badge>
  )
}
