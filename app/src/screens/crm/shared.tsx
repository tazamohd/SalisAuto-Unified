import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'

/** CRM: pipeline, opportunities, campaigns, segments and tasks.
 *
 *  Every pill is a `StatusChip`, so the pipeline reads like the job board
 *  (MASTER §2): a deal that is still warming up is `neutral`, one being worked
 *  is `progress`, a won or finished one is `done`, and the only `attention`
 *  tones are an urgent task and a paused campaign. `lost` is neutral rather
 *  than alarming — the product has no red. Meaning is also carried by the
 *  pill's text, never by colour alone. */

export type TonePalette = Record<string, StatusTone>

export const STAGE_TONE: TonePalette = {
  new: 'neutral',
  qualified: 'progress',
  proposal: 'progress',
  negotiation: 'progress',
  won: 'done',
  lost: 'neutral',
}

export const PRIORITY_TONE: TonePalette = {
  urgent: 'attention',
  high: 'attention',
  medium: 'progress',
  low: 'neutral',
}

export const STATUS_TONE: TonePalette = {
  running: 'progress',
  scheduled: 'progress',
  completed: 'done',
  todo: 'neutral',
  in_progress: 'progress',
  done: 'done',
  active: 'progress',
  paused: 'attention',
  draft: 'neutral',
  cancelled: 'neutral',
  failed: 'attention',
}

export function Tone({
  value,
  palette,
  label,
}: {
  value: string | null | undefined
  palette: TonePalette
  label?: string
}) {
  const { t } = usePreferences()
  const normalized = value?.trim() || 'Unknown'
  const text = label ?? normalized.replace(/_/g, ' ')
  return <StatusChip tone={palette[normalized] ?? 'neutral'}>{t(text[0].toUpperCase() + text.slice(1))}</StatusChip>
}
