import { TintBadge, type Tint } from '../registry/badges'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Status pills for the CRM detail surfaces — lead pipeline stages and the CRM
 *  task types the calendar legends by.
 *
 *  They render as `StatusChip`s through `TintBadge`: an advancing deal is the
 *  in-progress tone, a won one the solid "finished" tone, and the inert ends
 *  (new, lost) neutral. No green and no red (README §7). */

const STAGE_TINT: Record<string, Tint> = {
  new: 'slate',
  qualified: 'bright',
  proposal: 'blue',
  negotiation: 'blue',
  won: 'done',
  lost: 'slate',
}

const STAGE_LABEL: Record<string, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export function LeadStageBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const normalized = value.trim()
  const key = normalized.toLowerCase()
  return <TintBadge tint={STAGE_TINT[key] ?? 'slate'} label={t(STAGE_LABEL[key] ?? (normalized || 'Unknown'))} />
}

/** The task kinds the calendar tones its events by. A due document is the one
 *  that is deadline pressure, so it takes the attention tone; the rest are
 *  in-progress work. */
export const TASK_TINT: Record<string, Tint> = {
  call: 'blue',
  meeting: 'bright',
  document: 'orange',
  email: 'blue',
  followup: 'blue',
}

export function TaskTypeBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const key = value.toLowerCase()
  return <TintBadge tint={TASK_TINT[key] ?? 'slate'} label={t(key ? titleCase(value) : 'Task')} />
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
