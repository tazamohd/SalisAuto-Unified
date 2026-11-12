import { useNavigate } from 'react-router'
import type { InsurerSurveyListItem } from '@contract'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadGate, useInsurerLoad } from './shared'

/** The survey list, `/partner/insurer/surveys` (INSSurvey, list side).
 *
 *  Field visits the insurer asked for. A surveyor sees only the visits
 *  assigned to them (the server narrows the list to their member row); a
 *  manager sees every one. A row opens the capture screen. */

export const SURVEY_TONE: Record<InsurerSurveyListItem['status'], StatusTone> = {
  requested: 'attention',
  scheduled: 'progress',
  submitted: 'done',
  cancelled: 'neutral',
}

export function SurveyStatusChip({ status }: { status: InsurerSurveyListItem['status'] }) {
  const { t } = usePreferences()
  const label: Record<InsurerSurveyListItem['status'], string> = {
    requested: t('Waiting to be scheduled'),
    scheduled: t('Scheduled'),
    submitted: t('Report sent'),
    cancelled: t('Cancelled'),
  }
  return <StatusChip tone={SURVEY_TONE[status]}>{label[status]}</StatusChip>
}

export function InsurerSurveys() {
  const { t, language } = usePreferences()
  const navigate = useNavigate()
  const loader = useInsurerLoad((api) => api.surveys())

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('Surveys')} titleEn="Surveys" subtitle={t('Field visits to check a vehicle before a claim is decided.')} />
      <LoadGate loader={loader}>
        {(items) => {
          const columns: Column<InsurerSurveyListItem>[] = [
            { header: 'Claim', cell: (s) => s.claimRef, kind: 'id' },
            { header: 'Workshop', cell: (s) => s.workshopName },
            { header: 'Vehicle', cell: (s) => s.vehicleLabel, code: true },
            { header: 'Status', cell: (s) => <SurveyStatusChip status={s.status} /> },
            { header: 'Surveyor', cell: (s) => s.surveyorName ?? t('Nobody yet') },
            { header: 'Visit', cell: (s) => (s.scheduledFor ? formatDate(s.scheduledFor, language, DATE_TIME) : '-') },
            { header: 'Photographs', cell: (s) => `${s.shotsDone} / ${s.shotsRequired}`, code: true },
          ]
          return (
            <DataTable
              caption="Surveys"
              columns={columns}
              rows={items}
              rowKey={(s) => s.id}
              onRowClick={(s) => navigate(`/partner/insurer/survey?id=${s.id}`)}
              mobileCard={(s) => (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                      {s.claimRef}
                    </span>
                    <SurveyStatusChip status={s.status} />
                  </div>
                  <span className="text-sm text-body">{s.workshopName}</span>
                  <span dir="ltr" className="text-xs text-muted">
                    {s.vehicleLabel}
                  </span>
                  <span className="text-xs text-muted">
                    {s.scheduledFor ? formatDate(s.scheduledFor, language, DATE_TIME) : t('Not scheduled')} · {s.shotsDone}/{s.shotsRequired}
                  </span>
                </div>
              )}
              emptyState={{
                title: 'No surveys yet',
                description: 'When a reviewer asks for a field survey, the visit appears here.',
              }}
            />
          )
        }}
      </LoadGate>
    </div>
  )
}
