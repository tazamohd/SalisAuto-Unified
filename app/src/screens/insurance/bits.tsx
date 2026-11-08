import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { insuranceEn } from './en-labels'

export { StatCard, ConnectApi, ProvenanceNote } from '@/screens/hr/bits'

/** Claim, policy and loan states as the four Workshop Flow tones: told apart
 *  by lightness and by the word, never by colour alone. */
const STATUS_TONE: Record<string, StatusTone> = {
  submitted: 'neutral',
  under_review: 'progress',
  approved: 'done',
  paid: 'done',
  rejected: 'attention',
  active: 'progress',
  expired: 'attention',
  cancelled: 'neutral',
  settled: 'done',
  defaulted: 'attention',
  due: 'neutral',
  overdue: 'attention',
}

export function StatusPill({ value, label }: { value: string; label?: string }) {
  const { t } = usePreferences()
  return <StatusChip tone={STATUS_TONE[value] ?? 'neutral'}>{label ?? t(insuranceEn(value))}</StatusChip>
}
