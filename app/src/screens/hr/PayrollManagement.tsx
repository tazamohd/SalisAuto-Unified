import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type PayrollLineRow, type PayrollRunRow } from '@/data/repository'
import { actionFailureMessage, isRefusal, postPayrollRun } from './api'
import { CommissionRulesCard, CommissionStatementCard } from './Commissions'
import { ConnectApi, Pay, StatusPill } from './bits'
import { AddLine, CreateRun } from './payroll-modals'

/** Payroll Management (`Payroll-Management`, `/payroll-management`), ported from
 *  the workshop-flow board `PayrollPrep{,.Mobile}.dc.html` ("Payroll prep") as a
 *  reskin, not a redesign.
 *
 *  Runs list → open a run and its per-employee lines lay out **inline**, the way
 *  the board draws one run: a lines table beside a totals panel (gross /
 *  allowances / deductions / net, every figure the server's, redaction-aware).
 *  A draft run can gain lines and then be **posted** — `POST
 *  /payroll/runs/:id/post` freezes the totals from the lines, and the board's
 *  "Approve payroll" is that action. Posting encodes the §5b invariant: **a
 *  posted run cannot be reopened or edited**, so once `status === 'posted'`
 *  every edit affordance (add line, post) is gone and a read-only notice takes
 *  its place. The server is the boundary — a second post 409s regardless.
 *
 *  Net pay is never computed here: it is `gross + allowances − deductions` on the
 *  server, and the client only displays it. A draft run has no totals yet (they
 *  are frozen at post), so the panel says that instead of drawing zeros.
 *  Create/edit are gated on `hr:c`/`hr:e` as UX the server re-checks.
 *
 *  Commissions (CC-07) live on this screen because they are a payroll input:
 *  `CommissionRulesCard` configures what a technician or an advisor earns, and
 *  `CommissionStatementCard` shows one period's net commission per employee
 *  inside that period's run, where the allowance is entered.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0 and
 *  `docs/gov-access/REGISTER.md` row G-04:
 *  - the WPS (wage protection) file export and the GOSI-share footnote: both are
 *    a labour system's output, and no port for one exists yet
 *    (`server/src/gov/ports/labour-systems.ts`, PLANNED). Nothing is drawn.
 *  - the overtime column and the "timesheet not yet approved" blocker: there is
 *    no stored overtime figure, and a payroll line does not link to a timesheet.
 *  - the Hijri period and payout date, and the "+ N other employees" roll-up:
 *    a run holds a Gregorian `YYYY-MM` period only, and every line is listed.
 */

export function PayrollManagement() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const runs = useCollection('payrollRuns', { sort: 'period:desc' })
  const rows = (runs.data ?? []) as readonly PayrollRunRow[]
  const canCreate = can('hr', 'c', role)

  const selected = rows.find((r) => (r._id ?? r.period) === selectedId) ?? null
  const subtitle = isLive && !runs.isLoading && !runs.isError
    ? `${rows.length} ${t('payroll runs')}`
    : t('Monthly payroll runs and their lines')

  const newRun = (
    <Button
      onClick={() => setCreating(true)}
      disabled={!canCreate || !isLive}
      title={
        !isLive
          ? t('Connect a live API to create a run')
          : canCreate
            ? undefined
            : t('Your role cannot create a payroll run')
      }
    >
      <Icon name="Plus" size={16} />
      {t('New draft run')}
    </Button>
  )

  const runsBody = !isLive ? (
    <ConnectApi
      icon="CreditCard"
      title="No payroll runs to show"
      description="Payroll runs and their frozen totals live on the server — a total is summed in SQL over the tenant and cannot be faked here. Connect a live API to create, line up and post a run."
      collection="payrollRuns"
    />
  ) : runs.isLoading ? (
    <Loading label="Loading payroll runs..." />
  ) : runs.isError ? (
    <ErrorState description={runs.error?.message} onRetry={() => void runs.refetch()} />
  ) : rows.length === 0 ? (
    <EmptyState
      icon="CreditCard"
      title={t('No payroll runs yet')}
      description={t('Create a draft run for a month, add its lines, then post it.')}
    />
  ) : (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((run, index) => {
        const id = run._id ?? run.period
        return (
          <li
            key={id}
            className={cn(
              'flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap',
              index ? 'border-0 border-t border-solid border-border' : '',
            )}
          >
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-tint-blue text-salis-blue">
              <Icon name="Calendar" size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-heading" dir="ltr">
                  {run.period}
                </span>
                <StatusPill value={run.status} />
              </div>
              <p className="mt-0.5 text-[11px] text-muted">
                {run.status === 'posted' && run.postedAt
                  ? `${t('Posted')} ${run.postedAt.slice(0, 10)}`
                  : t('Draft — not yet posted')}
              </p>
            </div>
            <div className="min-w-[120px] flex-shrink-0 text-end">
              <Pay halalas={run.netPayHalalas} className="text-sm font-extrabold text-heading" />
              <p className="mt-0.5 text-[11px] text-muted">{t('Net pay')}</p>
            </div>
            <Button
              variant={selectedId === id ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={selectedId === id}
              onClick={() => setSelectedId(selectedId === id ? null : id)}
            >
              {t('Open')}
            </Button>
          </li>
        )
      })}
    </ul>
  )

  const runsSection = (
    <Card className={cn('flex flex-col gap-2.5', isMobile ? 'p-3.5' : 'px-5 py-4')}>
      <h2 className="m-0 text-base font-bold text-heading">{t('Payroll runs')}</h2>
      {runsBody}
    </Card>
  )

  const detail = selected ? (
    <RunDetail run={selected} compact={isMobile} onClose={() => setSelectedId(null)} />
  ) : null
  const sheets = creating ? <CreateRun onClose={() => setCreating(false)} /> : null

  return isMobile ? (
    <MobileLayout subtitle={subtitle}>
      {newRun}
      {runsSection}
      {detail}
      <CommissionRulesCard />
      {sheets}
    </MobileLayout>
  ) : (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/staff-directory" className="text-muted no-underline hover:text-salis-blue">
          {t('Staff')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Payroll Management')}
        </span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">{t('Payroll Management')}</h1>
          <span className="text-copy text-muted">{subtitle}</span>
        </div>
        {newRun}
      </div>
      {runsSection}
      {detail}
      <CommissionRulesCard />
      {sheets}
    </div>
  )
}

/** The phone board: the navy sub-header over one scroller. The board draws no
 *  action bar and no overflow control, so the menu opener in the header is added
 *  for the tablet gate rather than copied from the design. */
function MobileLayout({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  return (
    <>
      <MobileSubHeader
        backTo="/staff-directory"
        title={t('Payroll Management')}
        subtitle={subtitle}
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        {children}
      </div>
    </>
  )
}

// ── Run detail: lines table beside the totals panel ──────────────────────────

function RunDetail({ run, compact, onClose }: { run: PayrollRunRow; compact: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const runRef = run._id ?? run.period

  const lines = useCollection('payrollLines', { filter: { payrollRunId: run._id ?? '' } })
  const lineRows = (lines.data ?? []) as readonly PayrollLineRow[]

  const posted = run.status === 'posted'
  const canEdit = can('hr', 'e', role)
  const canPost = canEdit
  const [adding, setAdding] = useState(false)
  const [posting, setPosting] = useState(false)

  const lineColumns: Column<PayrollLineRow>[] = [
    { header: 'Employee', cell: (line) => line.employeeName },
    { header: 'Gross', cell: (line) => <Pay halalas={line.grossPayHalalas} bare />, code: true },
    { header: 'Allowances', cell: (line) => <span className="text-salis-blue"><Pay halalas={line.allowancesHalalas} bare /></span>, code: true },
    { header: 'Deductions', cell: (line) => <span className="text-salis-orange-ink"><Pay halalas={line.deductionsHalalas} bare /></span>, code: true },
    { header: 'Net', cell: (line) => <span className="font-bold"><Pay halalas={line.netPayHalalas} bare /></span>, code: true },
  ]

  async function post() {
    setPosting(true)
    try {
      await postPayrollRun(runRef)
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollRuns') })
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      toast.show({ title: t('Payroll run posted'), description: run.period })
      onClose()
    } catch (cause) {
      toast.show({
        title: isRefusal(cause) ? t('Cannot post this run') : t('Posting failed'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setPosting(false)
    }
  }

  const totals: [string, number | null][] = [
    ['Gross', run.grossPayHalalas],
    ['Allowances', run.allowancesHalalas],
    ['Deductions', run.deductionsHalalas],
  ]

  return (
    <div className="flex flex-wrap items-start gap-6">
      <Card className={cn('flex min-w-0 flex-col gap-2.5', compact ? 'w-full p-3.5' : 'flex-[999_1_600px] px-5 py-4')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex flex-wrap items-center gap-2 text-base font-bold text-heading">
            <span>{t('Payroll')}</span>
            <span className="font-mono" dir="ltr">{run.period}</span>
            <StatusPill value={run.status} />
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {!posted ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAdding(true)}
                disabled={!canEdit}
                title={canEdit ? undefined : t('Your role cannot edit a payroll run')}
              >
                <Icon name="Plus" size={13} />
                {t('Add line')}
              </Button>
            ) : null}
            <Button variant="subtle" size="sm" onClick={onClose}>
              {t('Close')}
            </Button>
          </div>
        </div>

        {posted ? (
          <ReadOnlyNotice
            message={t('This run is posted. Its totals are frozen and it cannot be reopened or edited.')}
          />
        ) : null}

        {lines.isLoading ? (
          <Loading label="Loading lines..." />
        ) : lines.isError ? (
          <ErrorState description={lines.error?.message} onRetry={() => void lines.refetch()} />
        ) : (
          <DataTable
            caption="Payroll run lines"
            columns={lineColumns}
            rows={[...lineRows]}
            rowKey={(line, index) => line._id ?? `${line.employeeId}-${index}`}
            empty={
              <EmptyState
                icon="Users"
                title={t('No lines on this run')}
                description={posted ? t('This run was posted with no lines.') : t('Add a line per employee, then post.')}
              />
            }
            mobileCard={(line) => (
              <>
                <MobileCardHeader
                  leading={<span className="text-[13px] font-medium text-body">{line.employeeName}</span>}
                  trailing={
                    <span className="font-mono text-[13px] font-bold text-heading">
                      <Pay halalas={line.netPayHalalas} bare />
                    </span>
                  }
                />
                <MobileCardRow
                  label={t('Gross')}
                  value={<span className="font-mono"><Pay halalas={line.grossPayHalalas} bare /></span>}
                />
                <MobileCardRow
                  label={t('Allowances')}
                  value={<span className="font-mono text-salis-blue"><Pay halalas={line.allowancesHalalas} bare /></span>}
                />
                <MobileCardRow
                  label={t('Deductions')}
                  value={<span className="font-mono text-salis-orange-ink"><Pay halalas={line.deductionsHalalas} bare /></span>}
                />
              </>
            )}
          />
        )}

        {/* What commission this period earned, per employee — the figure that
            belongs in a line's allowances. Shown for a posted run too: it is
            the record of what the frozen totals were built from. */}
        <CommissionStatementCard period={run.period} />
      </Card>

      <Card className={cn('flex min-w-0 flex-col gap-2.5', compact ? 'w-full p-3.5' : 'flex-[1_1_320px] px-5 py-4')}>
        <h2 className="m-0 text-base font-bold text-heading">{t('Totals')}</h2>
        {posted ? (
          <>
            {totals.map(([label, halalas]) => (
              <span key={label} className="flex items-center justify-between text-[13px] text-body">
                <span>{t(label)}</span>
                <Pay halalas={halalas} />
              </span>
            ))}
            <span className="flex items-center justify-between text-[17px] font-bold text-heading">
              <span>{t('Total net pay')}</span>
              <Pay halalas={run.netPayHalalas} />
            </span>
          </>
        ) : (
          <p className="m-0 text-[13px] text-muted">{t('Totals are frozen from the lines when the run is posted.')}</p>
        )}
        {/* The board's "Approve payroll": the post action, draft runs only. */}
        {!posted ? (
          <Button
            onClick={() => void post()}
            disabled={posting || !canPost || lineRows.length === 0}
            title={
              !canPost
                ? t('Your role cannot post a payroll run')
                : lineRows.length === 0
                  ? t('Add at least one line before posting')
                  : undefined
            }
          >
            <Icon name="CheckCircle" size={13} />
            {t(posting ? 'Posting...' : 'Post run')}
          </Button>
        ) : null}
      </Card>

      {adding && !posted ? (
        <AddLine runId={run._id ?? ''} onClose={() => setAdding(false)} />
      ) : null}
    </div>
  )
}
