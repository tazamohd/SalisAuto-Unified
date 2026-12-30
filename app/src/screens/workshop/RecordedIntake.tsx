import { FUEL_LEVELS, FUEL_LEVEL_EIGHTHS, type CheckInBelonging } from '@contract'
import { BiLabel } from '@/components/ui/BiLabel'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BELONGING_KEYS, BELONGING_LABEL, FUEL_LABEL } from './check-in-options'
import { DATE_TIME, formatDate } from '@/lib/format'
import { RecordedArrivalSignature } from './ArrivalSignature'
import { ComplaintFields } from './ComplaintPanel'
import { InfoField, StagePanel } from './StageFrame'
import type { JobRow } from './stages'

/** What the check-in recorded, read back from the card. A field nobody filled
 *  in says so: a null is "not recorded", never a zero or an empty tank. */
export function RecordedIntake({ job }: { job: JobRow }) {
  const { t, language } = usePreferences()
  const none = t('Not recorded')
  const fuel = FUEL_LEVELS.find((level) => FUEL_LEVEL_EIGHTHS[level] === job.fuelEighths)
  const belongings = (job.belongings ?? []).map((key) =>
    BELONGING_KEYS.has(key) ? t(BELONGING_LABEL[key as CheckInBelonging]) : key,
  )
  return (
    <StagePanel icon="ClipboardList" title="Condition on Arrival" dual data-testid="recorded-intake">
      <p className="m-0 text-xs text-muted">{t('Check-in is complete. This is what was recorded.')}</p>
      <div className="flex flex-col gap-4">
        <InfoField
          label={<BiLabel label="Odometer Reading" inline />}
          value={job.odometerKm == null ? none : `${job.odometerKm.toLocaleString('en-US')} km`}
          code={job.odometerKm != null}
        />
        <InfoField
          label={<BiLabel label="Fuel Level" inline />}
          value={fuel ? t(FUEL_LABEL[fuel]) : job.fuelEighths == null ? none : `${job.fuelEighths}/8`}
        />
        <ComplaintFields complaint={job.complaint} reportedIssues={job.reportedIssues} />
        <InfoField label={<BiLabel label="Personal Belongings" inline />} value={belongings.length ? belongings.join(' · ') : none} />
        {job.addOnsAccepted?.length ? (
          <InfoField label={<BiLabel label="Add-On Suggestions" inline />} value={job.addOnsAccepted.join(' · ')} />
        ) : null}
        <InfoField
          label={<BiLabel label="Promised time" inline />}
          value={job.promisedAt ? formatDate(job.promisedAt, language, DATE_TIME) : t('Nothing promised yet')}
        />
        <RecordedArrivalSignature jobId={job._id ?? ''} />
      </div>
    </StagePanel>
  )
}
