import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { useIsMobile } from '@/lib/useMediaQuery'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { Timeline, type TimelineStep } from '@/components/ui/Timeline'
import { Money } from '@/components/ui/Money'
import { useModal } from '@/components/ui/Modal'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { Comments, type Comment } from '@/components/ui/Comments'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { WORKSHOP_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useDelete, useEntity, useRecord, type RowOf } from '@/data/useCollection'
import { history, RepositoryError, type EntityHistory, type InspectionMediaRow } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { JobCardForm } from './JobCardForm'
import { railIndexFor, railLabelFor, type JobRow } from './stages'
import { jobDeletable } from './job-delete'
import { isDone } from '@/screens/portals/portal-data'

/** A single job card: stage timeline, assigned technician, parts and costs.
 *
 *  Costs are role-gated. Part cost and margin are hidden from advisors,
 *  technicians, QC, front desk and call centre (FIELD_RULES), so this screen
 *  drops the whole totals panel for them rather than showing blanked-out rows
 *  that invite "why can't I see this".
 *
 *  Everything on it now comes from a record. The rebuild inherited a screen
 *  whose technician, parts, costs and timeline stamps were module constants —
 *  it rendered "Yousef Al-Otaibi · SAR 840 · Jul 18, 9:02 AM" for every job
 *  card in the database, including ones with no technician and no invoice. The
 *  timeline is now the job's real stage, the parts are its invoice's part
 *  lines, and the totals are the ones the server computed.
 */
export function JobDetail() {
  const { t, language } = usePreferences()
  const { fieldHidden, can } = useSession()
  const isMobile = useIsMobile()
  const { confirm } = useModal()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const jobId = params.get('id')
  /* Fetched by the id the link carries (the server resolves the code), not
   * found in `useCollection('jobs')` — page 1 of 25, where a card past row 25
   * was "not found" after a reload (DEF-002). No id shows the first card. */
  const jobs = useRecord('jobs', jobId)
  const remove = useDelete('jobs')
  const [editing, setEditing] = useState(false)

  const job = jobs.data as JobRow | undefined

  /* The two links the API models: an invoice names its job card, a line names
   * its invoice. Filtered server-side; an empty id matches nothing. */
  const invoices = useCollection('invoices', { filter: { jobCardId: job?._id ?? '' } })
  const invoice = invoices.data?.[0] as InvoiceRow | undefined
  const lines = useCollection('invoiceLines', { filter: { invoiceId: invoice?._id ?? '' } })
  const technicians = useEntity('technicians', job?.assignedTechId ?? undefined)

  /* What used to be two constant lists — the same three file names and the
   * same two comments on every job card — now read the card's own records:
   * the photos and videos recorded at check-in and inspection, and the
   * audit trail of who moved the card and why. The trail is a server
   * computation, so a build with no API says so rather than inventing one. */
  const jobRef = job?._id ?? job?.id ?? ''
  const media = useCollection(
    'inspectionMedia',
    { filter: { jobCardId: jobRef }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(jobRef) },
  )
  const trail = useQuery<EntityHistory, RepositoryError>({
    queryKey: ['job-history', jobRef],
    queryFn: () => history!.job(jobRef),
    enabled: Boolean(jobRef) && Boolean(history),
    retry: false,
  })

  useMobileAppBar({
    title: job?.id,
    caption: job ? `${railIndexFor(job.stage) + 1} ${t('of')} 6` : undefined,
  })

  if (jobs.isLoading) {
    return <Loading label="Loading job card..." />
  }

  if (jobs.isError) {
    return (
      <ErrorState
        title={t("Couldn't load this")}
        description={jobs.error?.message}
        onRetry={() => void jobs.refetch()}
      />
    )
  }

  if (!job) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t('Job card not found')}
          description={t('It may have been deleted, or the link is out of date.')}
          action={
            <Link to="/job-cards" className="font-action text-[13px] font-medium">
              {t('Back to Job Cards')}
            </Link>
          }
        />
      </Card>
    )
  }

  const hideCosts = fieldHidden('Part cost / margin')
  /* The technician's name comes off the card itself, so a role that may read
   * the card but not the technician roster — the accountant, who bills the
   * card and holds no roster grant — still sees who is working on it. The
   * roster read remains the fallback for the offline fixture. */
  const technician = job.assignedTechId
    ? (technicians.data as TechnicianRow | undefined)
    : undefined
  /* The technician's name comes off the card itself, so a role that may read
   * the card but not the technician roster — the accountant, who bills the
   * card and holds no roster grant — still sees who is working on it. The
   * roster read stays as the fallback for the offline fixture. */
  const technicianName = job.assignedTechName ?? technician?.name
  const parts = ((lines.data ?? []) as readonly LineRow[]).filter((line) => line.kind === 'part')

  const evidence: AttachmentFile[] = ((media.data ?? []) as readonly InspectionMediaRow[]).map((row, index) => ({
    id: row._id ?? `${row.url}-${index}`,
    name: `${t(row.kind === 'video' ? 'Video' : 'Photo')} · ${t(row.stage === 'after' ? 'After' : 'Before')}`,
    size: `${Math.max(1, Math.round(row.sizeBytes / 1024))} KB`,
    type: row.kind === 'video' ? 'Document' : 'Image',
  }))

  const activity: Comment[] = (trail.data?.entries ?? []).map((entry) => ({
    id: entry.id,
    author: entry.actorRole ? t(entry.actorRole) : t('System'),
    text: entry.reason
      ? `${t(AUDIT_ACTION[entry.action] ?? entry.action)} — ${entry.reason}`
      : t(AUDIT_ACTION[entry.action] ?? entry.action),
    time: entry.at ? formatDate(entry.at, language, DATE_TIME) : '—',
  }))

  async function deleteJob() {
    if (!job) return
    const agreed = await confirm({
      title: 'Delete Job Card?',
      description: `${job.id} — ${job.cust}. This cannot be undone.`,
      icon: 'Trash2',
      confirmLabel: 'Delete',
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id: job._id ?? job.id })
    } catch (cause) {
      toast.show({
        title: t('Delete Job Card?'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Job Cards'), description: job.id })
    navigate('/job-cards')
  }

  const printButton = (
    <Button
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'flex-1' : undefined}
      onClick={() => window.open(`/job-card-print?id=${encodeURIComponent(job.id)}`, '_blank')}
    >
      <Icon name="Printer" size={18} />
      {t('Print Job Card')}
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      {isMobile ? (
        <StageProgressBar current={railIndexFor(job.stage) + 1} className="-mx-4 -mt-4 border-b border-border bg-card" />
      ) : (
        <Breadcrumbs
          separator="slash"
          items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Job Cards', to: '/job-cards' }, { label: job.id }]}
        />
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1
            className="m-0 text-start font-mono text-2xl font-semibold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]"
            dir="ltr"
          >
            {job.id}
          </h1>
          <p className="m-0 text-[15px] leading-6 text-muted">
            {job.cust} · {job.veh}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={toneOf(job.st)}>{t(job.st.replace(/_/g, ' '))}</StatusChip>
          <Link
            to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
            className="inline-flex h-11 items-center gap-2 rounded border border-border bg-card px-4 text-sm font-semibold text-heading no-underline transition-colors duration-200 hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            <Icon name="ClipboardList" size={18} />
            {t('Job Card')}
          </Link>
          {can('jobcards', 'e') ? (
            <Button variant="secondary" size="md" onClick={() => setEditing(true)}>
              <Icon name="Pencil" size={18} />
              {t('Edit')}
            </Button>
          ) : null}
          {can('jobcards', 'd') && jobDeletable(job) ? (
            /* The trigger is a plain secondary: the destructive fill belongs
               to the confirm dialog it opens (master §5). */
            <Button
              variant="secondary"
              size="md"
              className="text-orange-ink"
              onClick={() => void deleteJob()}
              disabled={remove.isPending}
            >
              <Icon name="Trash2" size={18} />
              {t(remove.isPending ? 'Saving...' : 'Delete')}
            </Button>
          ) : null}
          {isMobile ? null : printButton}
        </div>
      </div>

      {isMobile ? (
        <BottomActionBar>{printButton}</BottomActionBar>
      ) : (
        <Card padded>
          <WorkflowStepper current={railLabelFor(job.stage)} />
        </Card>
      )}

      <JobCardForm open={editing} onClose={() => setEditing(false)} job={job} />

      <div className="flex flex-wrap items-start gap-6">
        <Card padded className="min-w-0 flex-[999_1_560px]">
          <h2 className="m-0 mb-5 font-display text-xl font-bold leading-7 text-heading">{t('Timeline')}</h2>
          <Timeline steps={timelineFor(job.stage)} finished={isDone(job)} />
        </Card>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4" aria-label={t('Job Card')}>
          <Card padded>
            <h2 className="m-0 mb-3 text-base font-bold text-heading">{t('Assigned Technician')}</h2>
            {technicianName ? (
              <div className="flex items-center gap-2.5">
                <Avatar name={technicianName ?? ''} size={36} />
                <span className="text-sm text-body">{technicianName}</span>
              </div>
            ) : (
              <p className="text-[13px] text-muted">{t('No technician assigned yet')}</p>
            )}
          </Card>

          <Card padded>
            <h2 className="m-0 mb-3 text-base font-bold text-heading">{t('Parts Used')}</h2>
            {lines.isLoading ? (
              <Loading inline label="Loading parts..." />
            ) : parts.length === 0 ? (
              <p className="text-[13px] text-muted">
                {t('Parts appear here once they are billed to this job card.')}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {parts.map((part, index) => (
                  <div
                    key={part._id ?? `${part.part}-${index}`}
                    className="flex justify-between gap-3 text-[13px]"
                  >
                    <span className="min-w-0 truncate text-body">{part.desc}</span>
                    {/* Part prices follow the same redaction rule as the totals. */}
                    {hideCosts ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Money sar={part.unit} className="flex-shrink-0 text-muted" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {hideCosts ? null : (
            <Card padded className="flex flex-col gap-2">
              {invoice ? (
                <>
                  {/* Server-computed. Splitting the subtotal into labour and
                      parts in the browser would be a frontend financial
                      calculation, which Part 5b forbids outright. */}
                  <CostRow label={t('Subtotal')} halalas={invoice.subtotalHalalas} />
                  <CostRow label={t('VAT (15%)')} halalas={invoice.taxHalalas} />
                  <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-heading">
                    <span>{t('Total Cost')}</span>
                    <Money sar={(invoice.totalHalalas ?? 0) / 100} className="font-semibold" />
                  </div>
                </>
              ) : (
                <EmptyState
                  icon="Receipt"
                  title={t('Not invoiced yet')}
                  description={t('Totals appear once this job card is invoiced.')}
                  /* P0-3: the honest way off this empty state is the draft
                   * that starts from this card's approved estimate — offered
                   * only to a role the server will accept, and refused with
                   * the DF-002 message until the card reaches delivery. */
                  action={
                    can('invoices', 'c') && job ? (
                      <Button size="sm" onClick={() => navigate(`/invoice-create?job=${encodeURIComponent(job.id ?? job._id ?? '')}`)}>
                        {t('Create invoice')}
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </Card>
          )}

          {history === null ? (
            <Card padded>
              <EmptyState
                icon="MessageSquare"
                title={t('Activity')}
                description={t('Who moved this job card and why is read from the live API; this build has none.')}
              />
            </Card>
          ) : activity.length > 0 ? (
            <Comments items={activity} title={t('Activity')} />
          ) : (
            <Card padded>
              <EmptyState icon="MessageSquare" title={t('Activity')} description={t('No recorded activity on this job card yet.')} />
            </Card>
          )}

          {evidence.length > 0 ? (
            <Attachments files={evidence} title={t('Inspection evidence')} />
          ) : (
            <Card padded>
              <EmptyState
                icon="Image"
                title={t('Inspection evidence')}
                description={t('No photos or videos were recorded at check-in or inspection.')}
              />
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}

/** The audit verbs a job card's trail carries, as people say them. An action
 *  not listed shows as the server names it. */
const AUDIT_ACTION: Readonly<Record<string, string>> = {
  create: 'Job card opened',
  update: 'Job card edited',
  transition: 'Stage changed',
  assign: 'Technician assigned',
  escalate: 'Flagged as stuck',
}

function CostRow({ label, halalas }: { label: string; halalas?: number }) {
  return (
    <div className="flex justify-between text-sm text-muted">
      <span>{label}</span>
      <Money sar={(halalas ?? 0) / 100} className="text-muted" />
    </div>
  )
}

/** The six workshop stages as a vertical rail, filled to wherever the record
 *  actually is.
 *
 *  No timestamps: the audit log holds when each transition happened and no
 *  endpoint exposes it to a client yet, so a stamp here would be invented. A
 *  step is done, current or pending — which is what the record can prove. */
const STAGE_ICONS = [
  'ClipboardCheck',
  'SearchCheck',
  'Calculator',
  'Wrench',
  'ShieldCheck',
  'Car',
] as const

function timelineFor(stage: string | undefined): TimelineStep[] {
  const reached = railIndexFor(stage)
  return WORKSHOP_STAGES.map((label, index) => ({
    icon: STAGE_ICONS[index] ?? 'Circle',
    label,
    done: index <= reached,
  }))
}

type TechnicianRow = RowOf<'technicians'> & { _id?: string }
type InvoiceRow = RowOf<'invoices'> & {
  _id?: string
  subtotalHalalas?: number
  taxHalalas?: number
  totalHalalas?: number
}
type LineRow = RowOf<'invoiceLines'> & { _id?: string }
