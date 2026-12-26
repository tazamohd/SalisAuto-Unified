import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { isLive } from '@/data/repository'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ConnectApi } from './bits'
import { ATTENDANCE_LABEL, CertificateLine, SESSION_STATUS } from './certification-parts'
import { useMyCertificates, useMyTraining } from './certifications-api'
import { sessionTime } from './session-time'

const ENROLMENT_LABEL = {
  enrolled: 'Enrolled',
  in_progress: 'In Progress',
  completed: 'Completed',
  withdrawn: 'Withdrawn',
} as const

/** The signed-in person's own certificates and training. Read only: HR records
 *  both. */
export function MyTraining() {
  const { t } = usePreferences()
  return (
    <div className="flex min-w-0 max-w-[860px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Award" title={t('My certificates and training')} subtitle={t('Recorded by HR')} />
      {isLive ? (
        <>
          <Certificates />
          <Training />
        </>
      ) : (
        <ConnectApi
          icon="Award"
          title="No certificates to show"
          description="Certificates are read from the API. None is shown rather than an invented one."
          collection="certifications/mine"
        />
      )}
    </div>
  )
}

const NOT_LINKED = 'Your login is not linked to an employee record. Ask HR to link it.'

function Certificates() {
  const { t } = usePreferences()
  const mine = useMyCertificates()
  return (
    <section className="flex flex-col gap-3" aria-label={t('My certificates')}>
      <h2 className="m-0 font-display text-lg font-black text-heading">{t('My certificates')}</h2>
      {mine.isError ? (
        <ErrorState description={mine.error.message} onRetry={() => void mine.refetch()} />
      ) : mine.isLoading || !mine.data ? (
        <Loading label="Loading certificates..." />
      ) : mine.data.rows.length === 0 ? (
        <Card padded>
          <EmptyState icon="Award" title={t('No certificates recorded')} description={t(mine.data.linked ? 'Certificates HR records for you appear here.' : NOT_LINKED)} />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {mine.data.rows.map((row) => (
            <CertificateLine key={row._id} row={row} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Training() {
  const { t, rtl, language } = usePreferences()
  const zone = useWorkshopTimeZone()
  const mine = useMyTraining()
  return (
    <section className="flex flex-col gap-3" aria-label={t('My training')}>
      <h2 className="m-0 font-display text-lg font-black text-heading">{t('My training')}</h2>
      {mine.isError ? (
        <ErrorState description={mine.error.message} onRetry={() => void mine.refetch()} />
      ) : mine.isLoading || !mine.data ? (
        <Loading label="Loading training..." />
      ) : mine.data.rows.length === 0 ? (
        <Card padded>
          <EmptyState icon="BookOpen" title={t('No training recorded')} description={t(mine.data.linked ? 'Training sessions HR adds you to appear here.' : NOT_LINKED)} />
        </Card>
      ) : (
        mine.data.rows.map((row) => (
          <Card key={row.enrolmentId} padded className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-heading">
                {(rtl && row.courseTitleAr) || row.courseTitle || row.courseCode}
              </span>
              <StatusChip tone={row.status === 'completed' ? 'done' : 'progress'}>
                {t(ENROLMENT_LABEL[row.status])}
              </StatusChip>
            </div>
            {row.session ? (
              <p className="m-0 text-xs text-muted">
                <span dir="ltr">{sessionTime(row.session.startsAt, language, zone)}</span>
                {' · '}
                {row.session.location}
                {' · '}
                {row.session.trainerName}
                {' · '}
                {t(SESSION_STATUS[row.session.status].label)}
                {row.session.status === 'held' ? ` · ${t(ATTENDANCE_LABEL[row.attendance])}` : ''}
              </p>
            ) : null}
          </Card>
        ))
      )}
    </section>
  )
}
