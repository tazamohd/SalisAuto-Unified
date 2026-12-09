import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type LeaveRequestRow } from '@/data/repository'
import { actionFailureMessage, approveLeave, isRefusal } from './api'
import { StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { LeaveDetail } from './leave-detail'
import { CreateLeaveRequest } from './leave-create'

/** Leave Requests (`Leave-Requests`, `/leave-requests`), ported from the
 *  workshop-flow board `LeaveRequests{,.Mobile}.dc.html` ("Leave & timesheets").
 *
 *  What the board draws and this screen serves: the request list — who, what
 *  kind, which dates and how many days — with the decision on the card. Approve
 *  is one tap on the card; a rejection must say why, so Reject opens the detail
 *  sheet where the reason is typed. Both are gated on `hr:a`, which the server
 *  re-checks and records the approver for.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0:
 *  - the week's timesheets panel with "Approve all". The timesheet collection
 *    is one page of rows and the only aggregate (`/hr/reports/timesheet-summary`)
 *    is all-time, so a weekly per-technician total would be summed from a
 *    partial page or mislabelled. It needs a dated server aggregate and a bulk
 *    approve, which is server work and not a reskin.
 *  - the overtime column, for the same reason: no stored overtime figure.
 *  - the coverage line ("4 of 6 technicians on Sunday") and "medical report
 *    attached": nothing joins a leave request to a roster or holds an attachment.
 *  - the hourly "permission" request type: `leaveRequests.type` is annual, sick,
 *    unpaid or other, and a leave request has whole days.
 */

const STATUSES: readonly LeaveRequestRow['status'][] = ['submitted', 'approved', 'rejected']
const TYPE_ICON: Record<LeaveRequestRow['type'], string> = {
  annual: 'Sun',
  sick: 'Thermometer',
  unpaid: 'Wallet',
  other: 'Calendar',
}

export function LeaveRequests() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const [filter, setFilter] = useState<'all' | LeaveRequestRow['status']>('all')
  const [selected, setSelected] = useState<LeaveRequestRow | null>(null)
  const [creating, setCreating] = useState(false)

  const leave = useCollection('leaveRequests', { sort: 'startDate:desc' })
  const rows = (leave.data ?? []) as readonly LeaveRequestRow[]
  const shown = useMemo(
    () => (filter === 'all' ? rows : rows.filter((r) => r.status === filter)),
    [rows, filter],
  )
  const pending = rows.filter((r) => r.status === 'submitted').length
  const mayDecide = can('hr', 'a', role)
  /* Live audit, HR row: the generic `POST /leave-requests` existed with no
   * screen that called it — leave could be decided but never asked for. The
   * button is gated the way the server gates the create. */
  const mayCreate = can('hr', 'c', role)

  const subtitle =
    isLive && pending > 0 ? `${pending} ${t('awaiting a decision')}` : t('Annual, sick and unpaid leave')

  const body = !isLive ? (
    <NotAvailable
      level={3}
      title="Requests"
      reason="Leave requests and their decisions are kept on the workshop's server, which this build is not connected to."
    />
  ) : leave.isLoading ? (
    <Loading label="Loading leave requests..." />
  ) : leave.isError ? (
    <ErrorState description={leave.error?.message} onRetry={() => void leave.refetch()} />
  ) : (
    <>
      <ChipGroup label={t('Filter by status')}>
        {(['all', ...STATUSES] as const).map((key) => (
          <Chip
            key={key}
            label={key === 'all' ? t('All') : t(key)}
            selected={filter === key}
            onToggle={() => setFilter(key)}
          />
        ))}
      </ChipGroup>
      {shown.length === 0 ? (
        <EmptyState
          icon="CalendarCheck"
          title={t('No leave requests here')}
          description={
            filter === 'all' ? t('No leave has been requested yet.') : t('No requests match this status.')
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((req, index) => (
            <RequestRow
              key={req._id ?? `${req.employeeId}-${index}`}
              request={req}
              first={index === 0}
              mayDecide={mayDecide}
              onOpen={() => setSelected(req)}
            />
          ))}
        </ul>
      )}
    </>
  )

  const section = (
    <Card className={cn('flex flex-col gap-2.5', isMobile ? 'p-3.5' : 'px-5 py-4')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold text-heading">
          {t('Leave Requests')}
          {isLive && !leave.isLoading && !leave.isError ? (
            <span className="ms-2 text-label font-normal text-muted">
              <span dir="ltr">{rows.length}</span>
            </span>
          ) : null}
        </h2>
        {isLive ? (
          <Button
            size="sm"
            onClick={() => setCreating(true)}
            disabled={!mayCreate}
            title={mayCreate ? undefined : t('Your role cannot submit a leave request')}
          >
            <Icon name="Plus" size={13} />
            {t('New request')}
          </Button>
        ) : null}
      </div>
      {body}
    </Card>
  )

  const detail = selected ? <LeaveDetail request={selected} onClose={() => setSelected(null)} /> : null
  const creator = creating ? <CreateLeaveRequest onClose={() => setCreating(false)} /> : null

  return isMobile ? (
    <MobileLayout subtitle={subtitle}>
      {section}
      {detail}
      {creator}
    </MobileLayout>
  ) : (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/staff-directory" className="text-muted no-underline hover:text-salis-blue">
          {t('Staff')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Leave Requests')}
        </span>
      </nav>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Leave Requests')}</h1>
        <span className="text-copy text-muted">{subtitle}</span>
      </div>
      {section}
      {detail}
      {creator}
    </div>
  )
}

/** The phone board, under the shell's app bar: `PhoneBoard`'s `h1` over the
 *  requests. It draws no action bar — each request carries its own decision. */
function MobileLayout({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <PhoneBoard title="Leave Requests" subtitle={subtitle}>
      {children}
    </PhoneBoard>
  )
}

function RequestRow({
  request,
  first,
  mayDecide,
  onOpen,
}: {
  request: LeaveRequestRow
  first: boolean
  mayDecide: boolean
  onOpen: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const decidable = request.status === 'submitted' && mayDecide

  async function approve() {
    setBusy(true)
    try {
      await approveLeave(request._id ?? '')
      void client.invalidateQueries({ queryKey: queryKeys.all('leaveRequests') })
      toast.show({ title: t('Leave approved'), description: request.employeeName })
    } catch (cause) {
      toast.show({
        title: isRefusal(cause) ? t('Cannot decide this request') : t('Approval failed'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'), rtl),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li
      className={cn(
        'flex flex-col gap-1.5 py-3',
        first ? '' : 'border-0 border-t border-solid border-border',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-heading">
          <Icon name={TYPE_ICON[request.type]} size={16} className="flex-shrink-0 text-salis-blue" />
          <span className="min-w-0">
            <span>{request.employeeName}</span> · <span className="capitalize">{t(request.type)}</span>
          </span>
        </span>
        <StatusPill value={request.status} />
      </div>
      <span className="text-[13px] text-body">
        <span dir="ltr">{request.startDate}</span> → <span dir="ltr">{request.endDate}</span>
        {' · '}
        <span dir="ltr">{request.days}</span> {t(request.days === 1 ? 'day' : 'days')}
      </span>
      {request.reason ? <span className="text-xs text-muted">{request.reason}</span> : null}
      <div className="flex flex-wrap gap-2">
        {decidable ? (
          <Button size="sm" onClick={() => void approve()} disabled={busy}>
            <Icon name="Check" size={13} />
            {t(busy ? 'Saving...' : 'Approve')}
          </Button>
        ) : null}
        <Button variant="outline" size="sm" onClick={onOpen} disabled={busy}>
          {decidable ? t('Reject') : t('Open')}
        </Button>
      </div>
    </li>
  )
}
