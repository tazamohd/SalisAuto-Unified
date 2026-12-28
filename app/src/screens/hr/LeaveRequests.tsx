import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, useWholeCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow, type LeaveRequestRow } from '@/data/repository'
import { actionFailureMessage, approveLeave, isRefusal } from './api'
import { StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { LeaveDetail } from './leave-detail'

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
const LEAVE_TYPES: readonly LeaveRequestRow['type'][] = ['annual', 'sick', 'unpaid', 'other']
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
  const mayFile = can('hr', 'c', role)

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
        {isLive && mayFile ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={13} />
            {t('New leave request')}
          </Button>
        ) : null}
      </div>
      {body}
    </Card>
  )

  const detail = selected ? <LeaveDetail request={selected} onClose={() => setSelected(null)} /> : null
  const form = creating ? <NewLeaveRequest onClose={() => setCreating(false)} /> : null

  return isMobile ? (
    <MobileLayout subtitle={subtitle}>
      {section}
      {detail}
      {form}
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
      {form}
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
  const { t } = usePreferences()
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
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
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

/** Inclusive calendar days between two ISO dates, or null when the range is
 *  missing or reversed. Both ends are UTC so no timezone moves a day. */
export function leaveDays(startDate: string, endDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return null
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
  return Math.round((end - start) / 86_400_000) + 1
}

/** Files a leave request (`POST /leave-requests`): one employee, a type, a date
 *  range and an optional reason. The server writes the employee's name from the
 *  employee record and puts the request in `submitted`; the decision stays with
 *  `hr:a` on the card. `hr:c` is the grant that may create one, and the server
 *  re-checks it. `days` is the inclusive count of calendar days, capped at 366
 *  as the contract caps it. */
function NewLeaveRequest({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('leaveRequests')
  /* Every page: the picker has no search, so an employee past page one could
   * otherwise never be filed for. */
  const employees = useWholeCollection('employees', { sort: 'name:asc' })
  const empRows = ((employees.data ?? []) as readonly EmployeeRow[]).filter(
    (employee) => employee.status !== 'terminated',
  )

  const [employeeId, setEmployeeId] = useState('')
  const [type, setType] = useState<LeaveRequestRow['type']>('annual')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const bothDates = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)
  const days = leaveDays(startDate, endDate)
  const reversed = bothDates && days === null
  const valid = Boolean(employeeId) && days !== null && days >= 1 && days <= 366

  async function submit() {
    if (!valid || days === null) return
    setBusy(true)
    try {
      await create.mutateAsync({
        input: {
          employeeId,
          type,
          startDate,
          endDate,
          days,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        } as Partial<LeaveRequestRow>,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('leaveRequests') })
      toast.show({ title: t('Leave request submitted') })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not submit the request'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="CalendarPlus"
      title={t('New leave request')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Submitting...' : 'Submit request')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-employee" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Employee')}
        </label>
        <Select
          id="leave-employee"
          value={employeeId}
          disabled={busy || empRows.length === 0}
          onChange={(e) => setEmployeeId(e.target.value)}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm"
        >
          <option value="">{t('Select an employee')}</option>
          {empRows.map((employee) => (
            <option key={employee._id ?? employee.employeeNumber} value={employee._id ?? ''}>
              {employee.employeeNumber} — {employee.name}
            </option>
          ))}
        </Select>
        {empRows.length === 0 ? (
          <span className="text-[11px] text-muted">{t('No employees are loaded to file leave for.')}</span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-type" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Type')}
        </label>
        <Select
          id="leave-type"
          value={type}
          disabled={busy}
          onChange={(e) => setType(e.target.value as LeaveRequestRow['type'])}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm"
        >
          {LEAVE_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="leave-start" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('From')}
          </label>
          <Input
            id="leave-start"
            type="date"
            inputSize="md"
            dir="ltr"
            value={startDate}
            disabled={busy}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="leave-end" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('To')}
          </label>
          <Input
            id="leave-end"
            type="date"
            inputSize="md"
            dir="ltr"
            value={endDate}
            invalid={reversed}
            disabled={busy}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>
      {reversed ? (
        <span className="text-[11px] text-salis-orange-ink">
          {t('The end date must be on or after the start date.')}
        </span>
      ) : days !== null ? (
        <span className="text-[11px] text-muted">
          <span dir="ltr">{days}</span> {t(days === 1 ? 'day' : 'days')}
        </span>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="leave-request-reason"
          className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
        >
          {t('Reason')}
        </label>
        <Textarea
          id="leave-request-reason"
          rows={2}
          value={reason}
          maxLength={500}
          disabled={busy}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
    </Modal>
  )
}
