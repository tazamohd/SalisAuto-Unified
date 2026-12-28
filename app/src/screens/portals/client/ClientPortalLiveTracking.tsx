import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { CustomerWorkCards } from '@/screens/customer-app/CustomerWorkCards'
import { isDone } from '../portal-data'

const STEPS = ['Check-In', 'Inspection', 'Estimate', 'Repair', 'QC', 'Pickup'] as const

/* This screen was MOCK_ONLY (BLK-004): both "in progress" jobs (a fictional
 * Honda Accord brake service at 60%, a fictional Camry tune-up at 25%) were
 * hardcoded fixtures.
 *
 * Reads the real `jobs` collection CustomerPortal.tsx's own `ActiveServiceCard`
 * already reads for the same concept — a job's real position on the six-step
 * stage rail via `railIndexFor`, the same way `TechnicianMobile.tsx` derives
 * its own progress percentage. There is no per-job technician-name field on
 * this collection, so that is dropped rather than invented. The finish estimate is real since CC-08: the job-timer routes keep
 * `etaAt` / `etaPaused` on the job card.
 *
 * Below the progress rail sit the same cards the customer app shows on My
 * Orders — Approval needed, Ready for pickup (the gate-pass code) and the
 * invoice balance — by rendering `CustomerWorkCards` itself. They read
 * `GET /customer-app/work`, so every figure and the code are the server's, not
 * re-derived here, and they show even when no job is "active" any more (a
 * delivered car waiting on its pickup code). */
export function ClientPortalLiveTracking() {
  return (
    <CustomerOwnPortal>
      <ClientPortalLiveTrackingRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalLiveTrackingRecords() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { data, isLoading, isError, error, refetch } = useCollection('jobs')
  const rows = (data ?? []) as readonly JobRow[]
  const active = rows.filter((j) => !isDone(j) && j.st !== 'cancelled')

  const progressOf = (job: JobRow) => {
    const reached = railIndexFor(job.stage)
    return Math.round(((reached + 1) / WORKSHOP_STAGES.length) * 100)
  }

  /* CC-08: the job-timer routes keep `etaAt` current (start + expected -
   * worked), so a pause is visible here as "no estimate" rather than a stale
   * time, and resuming shows the later one. */
  const etaLabel = (job: JobRow): string => {
    if (job.etaPaused) return t('Work is paused. The estimate returns when work resumes.')
    if (!job.etaAt) return t('No estimate yet')
    return formatDate(job.etaAt, language, { dateStyle: 'medium', timeStyle: 'short' })
  }

  if (isLoading) return <Loading label={t('Loading your service...')} />
  /* The work cards read `GET /customer-app/work`, not this collection, so a
   * failed jobs request must not take them down with it: the card a customer
   * most needs here is the pickup code, and it is still being served. The
   * jobs error keeps its own place above them. */
  if (isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Radio" title={t('Live Tracking')} titleEn="Live Tracking" subtitle={t('Real-time service progress')} />
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
        <CustomerWorkCards />
      </div>
    )
  }

  if (active.length === 0) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Radio" title={t('Live Tracking')} titleEn="Live Tracking" subtitle={t('Real-time service progress')} />
        <Card className="p-5">
          <EmptyState icon="Car" title={t('No active service')} description={t('When your vehicle is in the workshop, its progress appears here.')} />
        </Card>
        <CustomerWorkCards />
      </div>
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Radio" title={t('Live Tracking')} subtitle={t('Real-time service status')} />
        {active.map((job) => {
          const reached = railIndexFor(job.stage)
          return (
            <section key={job.id} aria-label={`${t('Job Card')} ${job.id}`} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 truncate text-[13px] font-semibold text-heading">{t((job.svc ?? '').replace(/_/g, ' '))}</p>
                  <p className="m-0 truncate text-xs text-muted">{job.veh}</p>
                </div>
                <span dir="ltr" translate="no" className="font-mono text-xs text-muted">{job.id}</span>
              </div>

              {/* The current stage and the server's finish estimate lead. */}
              <div className="flex flex-col gap-1.5 rounded-xl bg-salis-blue p-4 text-white">
                <span className="text-xs">{t('Current stage')}</span>
                <span className="font-display text-xl font-bold">{t(STEPS[reached] ?? '')}</span>
                <span className="text-[13px]">{t('Estimated ready')}: {etaLabel(job)}</span>
              </div>

              <ol className="m-0 flex list-none flex-col rounded-xl border border-border bg-card p-3.5">
                {STEPS.map((stage, idx) => {
                  const done = idx < reached
                  const current = idx === reached
                  return (
                    <li
                      key={stage}
                      aria-current={current ? 'step' : undefined}
                      className={'flex items-start gap-3 ' + (idx < STEPS.length - 1 ? 'pb-3' : '')}
                    >
                      <span
                        className={
                          'flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full ' +
                          (done
                            ? 'bg-salis-blue text-white'
                            : current
                              ? 'border-2 border-salis-blue bg-tint-blue'
                              : 'border-2 border-border')
                        }
                      >
                        {done ? <Icon name="Check" size={12} strokeWidth={3} aria-label={t('Completed')} /> : null}
                      </span>
                      <span className={'flex-1 text-[13px] ' + (current ? 'font-semibold text-heading' : done ? 'text-body' : 'text-muted')}>
                        {t(stage)}
                      </span>
                      {current ? <span className="text-xs text-blue-ink">{t('Now')}</span> : null}
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
        <CustomerWorkCards />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Radio" title={t('Live Tracking')} titleEn="Live Tracking" subtitle={t('Real-time service progress')} />

      {active.map((job) => {
        const reached = railIndexFor(job.stage)
        return (
          <Card key={job.id} className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex rounded-lg bg-tint-blue p-2 text-salis-blue" aria-hidden><Icon name="Car" size={18} /></span>
                <div>
                  <h2 className="text-sm font-semibold text-heading">{job.veh}</h2>
                  <p className="text-xs text-muted">{job.id} - {t((job.svc ?? '').replace(/_/g, ' '))}</p>
                </div>
              </div>
              <StatusBadge value={job.st} label={t(STEPS[reached] ?? '')} />
            </div>

            <div className="mb-4 flex items-center gap-2">
              {STEPS.map((stage, idx) => {
                const isActive = idx <= reached
                return (
                  <div key={stage} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        background: isActive ? 'var(--salis-blue)' : 'var(--tint-blue)',
                        color: isActive ? 'white' : 'var(--salis-blue)',
                      }}
                    >
                      {idx + 1}
                    </div>
                    <span className="text-[10px] text-muted">{t(stage)}</span>
                  </div>
                )
              })}
            </div>

            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-tint-blue">
              <div className="h-full rounded-full bg-salis-blue transition-all" style={{ width: `${progressOf(job)}%` }} />
            </div>

            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <span>{t('Estimated ready')}: {etaLabel(job)}</span>
              <span>{t('Progress')}: {progressOf(job)}%</span>
            </div>
          </Card>
        )
      })}
      <CustomerWorkCards />
    </div>
  )
}
