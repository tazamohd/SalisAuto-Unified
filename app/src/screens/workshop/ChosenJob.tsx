import type { ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import type { WorkshopStage } from '@/components/ui/WorkflowStepper'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { StageHeader } from './StageFrame'
import { railLabelFor, type JobStage } from './stages'
import { useJobsAtStages } from './useJobsAtStages'

/** What each job screen offers when it is opened with no card: its own title,
 *  and the stages whose cards are worked on there. Quality check also takes a
 *  card in repair (the hand-over is made on it), and delivery one already
 *  invoiced (payment and the hand-back are still to come). */
const SCREENS = {
  inspection: { stage: 'Inspection', title: 'Multi-point inspection', stages: ['inspection'] },
  estimate: { stage: 'Estimate', title: 'Cost Estimate', stages: ['estimate'] },
  repair: { stage: 'Repair', title: 'Job Card', stages: ['repair'] },
  qc: { stage: 'Quality Check', title: 'Quality Check', stages: ['qc', 'repair'] },
  delivery: { stage: 'Delivery', title: 'Vehicle Delivery', stages: ['delivery', 'invoiced'] },
  signature: { stage: 'Delivery', title: 'Customer Signature', stages: ['delivery', 'invoiced'] },
} as const satisfies Record<string, { stage: WorkshopStage; title: string; stages: readonly JobStage[] }>

/** A job screen works on the card its link names, and on no other (API-043).
 *
 *  The sidebar, the dashboard's pipeline and "New Estimate" open these screens
 *  with no `?id=`. They used to load the first job card on file, so an invoice,
 *  a gate pass or a deletion could land on a car nobody had picked. Now the
 *  page lists the cards at its stage, and the choice goes into the link.
 *
 *  The demo build keeps the design's reference card: it has no server, so
 *  nothing can be saved, and `StageNotice` says that no card was chosen.
 *  Check-in is not here: it has a picker that also raises a card. */
export function ChosenJob({ screen, children }: { screen: keyof typeof SCREENS; children: ReactNode }) {
  const [params] = useSearchParams()
  return isLive && !params.get('id') ? <JobChooser screen={screen} /> : <>{children}</>
}

function JobChooser({ screen }: { screen: keyof typeof SCREENS }) {
  const { t, rtl } = usePreferences()
  const { pathname } = useLocation()
  const { stage, title, stages } = SCREENS[screen]
  const jobs = useJobsAtStages(stages)
  const rows = jobs.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage={stage}
        title={title}
        titleEn={title}
        job={undefined}
        showPlate={false}
        /* No card, so no stages behind it to tick off. */
        rail={<></>}
        breadcrumb={[{ label: 'Job Cards', to: '/job-cards' }, { label: title }]}
      />
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-1.5 font-display text-sm font-bold text-heading">
            <Icon name="ListChecks" size={15} className="text-salis-blue" />
            {t('Choose a job card')}
          </h2>
          <Link
            to="/job-cards"
            className="inline-flex min-h-11 items-center font-action text-[13px] font-medium text-link no-underline hover:underline"
          >
            {t('All job cards')}
          </Link>
        </div>
        {jobs.isLoading ? (
          <Loading inline label={t('Loading job cards...')} />
        ) : jobs.isError ? (
          <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="ClipboardList"
            title={t('No job cards at this stage')}
            description={t('A job card appears here when it reaches this stage.')}
          />
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {rows.map((row) => (
              <li key={row._id ?? row.id} className="border-0 border-t border-solid border-border first:border-t-0">
                <Link
                  to={`${pathname}?id=${encodeURIComponent(row.id)}`}
                  className="flex min-h-11 flex-wrap items-center gap-3 px-1 py-2 no-underline hover:bg-inset"
                >
                  <span dir="ltr" className="font-mono text-[13px] font-semibold text-link">{row.id}</span>
                  <span className="min-w-0 flex-1 break-words text-[13px] text-body">{row.cust} · {row.veh}</span>
                  {/* Two stages share this list: say which one each card is at. */}
                  {stages.length > 1 && row.stage ? (
                    <StatusChip tone={statusTone(row.stage)}>
                      {t(row.stage === 'invoiced' ? 'Invoiced' : railLabelFor(row.stage))}
                    </StatusChip>
                  ) : null}
                  <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={15} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
