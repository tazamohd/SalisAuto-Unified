import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { IntegrationStatusBadge } from '@/components/ui/IntegrationStatusBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { integrationCenterApi } from '@/data/repository'
import { systemStatusApi, type SystemStatus } from '@/data/repository/apis-system-status'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

export const SYSTEM_STATUS_KEY = ['system-status'] as const

/** Background jobs the server starts, and whether anything records their runs.
 *  Only retention writes a row per run (`retention_runs`); the other two are
 *  in-process timers that leave no trace to read, so the screen says that
 *  instead of drawing a status for them. */
const JOBS: readonly { en: string; ar: string; tracked: boolean }[] = [
  { en: 'Data retention', ar: 'الاحتفاظ بالبيانات', tracked: true },
  { en: 'Approval-link reminders', ar: 'تذكيرات روابط الموافقة', tracked: false },
  { en: 'Document expiry sweep', ar: 'فحص انتهاء المستندات', tracked: false },
]

function stamp(iso: string): ReactNode {
  return (
    <span dir="ltr" className="font-mono">
      {iso.slice(0, 16).replace('T', ' ')}
    </span>
  )
}

function Tile({
  en,
  ar,
  icon,
  tone,
  chip,
  children,
}: {
  en: string
  ar: string
  icon: string
  tone: StatusTone
  chip: string
  children: ReactNode
}) {
  return (
    <Card tint={tone === 'attention' ? 'orange' : undefined} dense className="flex min-w-0 flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon name={icon} size={20} className="shrink-0 text-muted" aria-hidden />
          <Bilingual en={en} ar={ar} />
        </div>
        <StatusChip tone={tone}>{chip}</StatusChip>
      </div>
      <div className="text-sm leading-5 text-body">{children}</div>
    </Card>
  )
}

/** System status (`/system-status`) — the administrator's board for whether
 *  the service is up and what its background work last did.
 *
 *  Every tile is read from `GET /system/status`; nothing is inferred. When a
 *  source has never recorded anything — no health sample, no retention run, no
 *  restore drill — the tile says exactly that rather than showing a healthy
 *  default. The jobs section lists which background jobs have a status source
 *  and which do not.
 *
 *  Below 860px: the phone header with Refresh full width under it, one tile to
 *  a row and the two lists stacked. */
export function SystemStatus() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const head = isMobile ? 'border-b border-border px-4 py-3' : 'border-b border-border px-6 py-4'
  const line =
    'flex min-h-[56px] items-center justify-between gap-3 border-b border-border py-3 last:border-b-0 ' +
    (isMobile ? 'flex-wrap px-4' : 'px-6')

  const status = useQuery({
    queryKey: SYSTEM_STATUS_KEY,
    queryFn: () => (systemStatusApi as NonNullable<typeof systemStatusApi>).get(),
    enabled: systemStatusApi !== null,
  })
  const integrations = useQuery({
    queryKey: ['integration-center'],
    queryFn: () => (integrationCenterApi as NonNullable<typeof integrationCenterApi>).list(),
    enabled: integrationCenterApi !== null,
  })

  const refresh = (
    <Button variant="secondary" className={isMobile ? 'min-h-11 w-full' : undefined} onClick={() => void Promise.all([status.refetch(), integrations.refetch()])}>
      <Icon name="RefreshCw" size={16} aria-hidden />
      {t('Refresh')}
    </Button>
  )
  const header = isMobile ? (
    <>
      <MobilePageHeader icon="Activity" title="System status" subtitle="Database, background jobs and integrations." />
      {systemStatusApi ? refresh : null}
    </>
  ) : (
    <PageHeader
      title="System status"
      titleEn="System status"
      subtitle="Database, background jobs and integrations."
      secondaryActions={systemStatusApi ? refresh : undefined}
    />
  )

  if (systemStatusApi === null) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <ApiRequiredNotice
          icon="Activity"
          title="System status needs the live service"
          description="There is no status to read without the server."
          endpoint="GET /system/status"
        />
      </div>
    )
  }
  if (status.isLoading) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <Loading label="Loading system status" />
      </div>
    )
  }
  if (status.isError || !status.data) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <Card>
          <ErrorState onRetry={() => void status.refetch()} />
        </Card>
      </div>
    )
  }

  const s: SystemStatus = status.data
  const list = integrations.data

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {header}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 desktop:grid-cols-3">
        <Tile
          en="Database"
          ar="قاعدة البيانات"
          icon="Database"
          tone={s.database.ready ? 'done' : 'attention'}
          chip={t(s.database.ready ? 'Ready' : 'Unavailable')}
        >
          {t(s.database.ready ? 'The database answered the readiness check.' : 'The database did not answer the readiness check.')}{' '}
          <span className="text-muted">{t('Checked')} {stamp(s.checkedAt)}</span>
        </Tile>

        <Tile
          en="Service health"
          ar="صحة الخدمة"
          icon="Activity"
          tone={s.health ? 'progress' : 'neutral'}
          chip={t(s.health ? 'Sampled' : 'No sample')}
        >
          {s.health ? (
            <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1">
              <dt className="text-muted">{t('Uptime')}</dt>
              <dd className="m-0 font-mono" dir="ltr">{s.health.uptimePct === null ? '—' : `${s.health.uptimePct}%`}</dd>
              <dt className="text-muted">{t('Error rate')}</dt>
              <dd className="m-0 font-mono" dir="ltr">{s.health.errorRatePct === null ? '—' : `${s.health.errorRatePct}%`}</dd>
              <dt className="text-muted">{t('Queue depth')}</dt>
              <dd className="m-0 font-mono" dir="ltr">{s.health.queueDepth ?? '—'}</dd>
              <dt className="text-muted">{t('Sampled')}</dt>
              <dd className="m-0">{stamp(s.health.sampledAt)}</dd>
            </dl>
          ) : (
            t('Nothing has recorded a health sample yet, so there are no uptime or error-rate figures to show.')
          )}
        </Tile>

        <Tile
          en="Data retention"
          ar="الاحتفاظ بالبيانات"
          icon="Archive"
          tone={!s.retention ? 'neutral' : s.retention.status === 'failed' || s.retention.classesFailed > 0 ? 'attention' : 'done'}
          chip={t(!s.retention ? 'Never run' : s.retention.status === 'failed' ? 'Failed' : s.retention.classesFailed > 0 ? 'Partly failed' : 'Completed')}
        >
          {s.retention ? (
            <>
              {t('Last run')} {stamp(s.retention.startedAt)}
              {s.retention.classesFailed > 0 ? (
                <span className="block text-orange-ink">
                  {t('Classes that failed')}: <span dir="ltr" className="font-mono">{s.retention.classesFailed}</span>
                </span>
              ) : null}
            </>
          ) : (
            t('No retention run has been recorded for this workshop.')
          )}
        </Tile>

        <Tile
          en="Restore drill"
          ar="تجربة الاستعادة"
          icon="HardDrive"
          tone={!s.backupDrill ? 'attention' : s.backupDrill.outcome === 'pass' ? 'done' : 'attention'}
          chip={t(!s.backupDrill ? 'None recorded' : s.backupDrill.outcome === 'pass' ? 'Passed' : 'Failed')}
        >
          {s.backupDrill
            ? <>{t('Last drill')} {stamp(s.backupDrill.drilledAt)}</>
            : t('No restore drill has been recorded. A backup that was never restored is not known to work.')}
        </Tile>

        <Tile
          en="Integrations"
          ar="التكاملات"
          icon="Plug"
          tone={s.integrations.failing > 0 ? 'attention' : s.integrations.healthy > 0 ? 'progress' : 'neutral'}
          chip={t(s.integrations.failing > 0 ? 'Needs attention' : s.integrations.healthy > 0 ? 'Checked' : 'Unchecked')}
        >
          <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1">
            <dt className="text-muted">{t('Passing')}</dt>
            <dd className="m-0 font-mono" dir="ltr">{s.integrations.healthy}</dd>
            <dt className="text-muted">{t('Failing')}</dt>
            <dd className="m-0 font-mono" dir="ltr">{s.integrations.failing}</dd>
            <dt className="text-muted">{t('Not yet checked')}</dt>
            <dd className="m-0 font-mono" dir="ltr">{s.integrations.unchecked}</dd>
          </dl>
        </Tile>
      </div>

      <Card>
        <div className={head}>
          <Bilingual as="h2" inline en="Background jobs" ar="المهام الخلفية" className="m-0 text-[20px] font-bold leading-7 text-heading" />
          <p className="m-0 mt-1 text-sm text-muted">
            {t('Only data retention records each run. The other jobs leave no status to read.')}
          </p>
        </div>
        <ul className="m-0 list-none p-0">
          {JOBS.map((job) => (
            <li key={job.en} className={line}>
              <Bilingual en={job.en} ar={job.ar} />
              {job.tracked ? (
                <StatusChip tone="progress">{t('Status in the retention tile')}</StatusChip>
              ) : (
                <StatusChip tone="neutral">{t('No status source')}</StatusChip>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <div className={head}>
          <Bilingual as="h2" inline en="Integrations" ar="التكاملات" className="m-0 text-[20px] font-bold leading-7 text-heading" />
        </div>
        {integrations.isLoading ? (
          <Loading label="Loading integrations" />
        ) : integrations.isError || !list ? (
          <ErrorState onRetry={() => void integrations.refetch()} />
        ) : list.integrations.length === 0 ? (
          <EmptyState icon="Plug" title="No integrations" description="The catalog is empty." />
        ) : (
          <ul className="m-0 list-none p-0">
            {list.integrations.map((row) => (
              <li key={row.providerKey} className={line}>
                <Bilingual en={row.nameEn} ar={row.nameAr} />
                <IntegrationStatusBadge status={row.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
