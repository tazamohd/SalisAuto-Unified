import { BiLabel } from '@/components/ui/BiLabel'
import { usePreferences } from '@/providers/PreferencesProvider'
import { InfoField, StagePanel } from './StageFrame'

/** What the customer said is wrong with the car.
 *
 *  A card holds it twice: `complaint`, typed when the card was opened, and
 *  `reportedIssues`, typed at the check-in counter. Either may be the only one.
 *  Both are shown when they differ, so neither reads as "not recorded" while
 *  the other holds the answer. */
export interface ComplaintFieldsProps {
  complaint?: string | null
  reportedIssues?: string | null
}

export function ComplaintFields({ complaint, reportedIssues }: ComplaintFieldsProps) {
  const { t } = usePreferences()
  const opened = complaint?.trim() ?? ''
  const counter = reportedIssues?.trim() ?? ''
  const words = (text: string) => (
    <span dir="auto" className="block whitespace-pre-wrap break-words">
      {text}
    </span>
  )
  if (opened && counter && opened !== counter) {
    return (
      <>
        <InfoField label={<BiLabel label="When the card was opened" inline />} value={words(opened)} />
        <InfoField label={<BiLabel label="At check-in" inline />} value={words(counter)} />
      </>
    )
  }
  const only = counter || opened
  return (
    <InfoField
      label={<BiLabel label="Customer's complaint" inline />}
      value={only ? words(only) : t('Not recorded')}
    />
  )
}

/** The same, as a panel of its own. */
export function ComplaintPanel(props: ComplaintFieldsProps) {
  return (
    <StagePanel icon="MessageSquare" title="Customer's complaint" dual data-testid="complaint-panel">
      <div className="flex flex-col gap-4">
        <ComplaintFields {...props} />
      </div>
    </StagePanel>
  )
}
