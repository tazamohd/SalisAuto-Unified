import { useId, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal, useModal } from '@/components/ui/Modal'
import { formatHalalas } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, useUpdate, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow, type PayrollLineRow, type PayrollRunRow } from '@/data/repository'
import { actionFailureMessage, draftPayrollRun, isRefusal, postPayrollRun } from './api'
import { CommissionRulesCard, CommissionStatementCard } from './Commissions'
import { Pay, StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'

/** Payroll Management (`Payroll-Management`, `/payroll-management`).
 *
 *  Runs list → open a run to see its per-employee lines (gross / allowances /
 *  deductions / net, every figure the server's, redaction-aware). A draft run
 *  is filled from the staff list — `POST /payroll/runs/:id/draft` writes one line
 *  per active employee, at their salary — its lines can be added to and corrected,
 *  and it is then **posted** — `POST /payroll/runs/:id/post` freezes
 *  the totals from the lines. Posting encodes the §5b invariant: **a posted run
 *  cannot be reopened or edited**, so once `status === 'posted'` every edit
 *  affordance (fill, add line, edit line, post) is gone and a read-only notice takes its place.
 *  The server is the boundary — a second post 409s regardless of the UI. Posting
 *  needs `hr:a` and someone other than whoever prepared the run, within their
 *  approval limit; the screen asks for a confirmation and shows the refusal.
 *
 *  Net pay is never computed here: it is `gross + allowances − deductions` on the
 *  server, and the client only displays it. Create/edit are gated on `hr:c`/`hr:e`
 *  as UX the server re-checks.
 *
 *  Commissions (CC-07) live on this screen because they are a payroll input:
 *  `CommissionRulesCard` configures what a technician or an advisor earns, and
 *  `CommissionStatementCard` shows one period's net commission per employee
 *  inside that period's run, where the allowance is entered. Commission lines
 *  are derived by the server, never by this screen — see `./Commissions`.
 *
 *  Provenance: feature-map spec + screenshot, no `.dc.html` — design-system
 *  layout, borrowing the pixel-designed `HRPayroll` payroll table. See `./bits`.
 */

export function PayrollManagement() {
  const { t } = usePreferences()
  const sectionId = useId()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Payroll Management') })
  const isMobile = useIsMobile()
  const { role } = useSession()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const runs = useCollection('payrollRuns', { sort: 'period:desc' })
  const rows = (runs.data ?? []) as readonly PayrollRunRow[]
  const canCreate = can('hr', 'c', role)

  const selected = rows.find((r) => (r._id ?? r.period) === selectedId) ?? null

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        secondaryActions={<><Link to="/timesheet-management" className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline">{t('Timesheets')}</Link><Link to="/staff-directory" className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline">{t('Staff Directory')}</Link></>}
        title="Payroll Management"
        titleEn="Payroll Management"
        /* The board's trail on a desk — payroll sits under the staff list. */
        breadcrumb={isMobile ? undefined : [{ label: 'Staff', to: '/staff-directory' }, { label: 'Payroll Management' }]}
        subtitle="Monthly payroll runs and their lines"
        primaryAction={
          <Button
            onClick={() => setCreating(true)}
            disabled={!canCreate || !isLive}
            title={
              !isLive
                ? t("Creating a run needs the workshop's server, which this build is not connected to.")
                : canCreate
                  ? undefined
                  : t('Your role cannot create a payroll run')
            }
          >
            <Icon name="Plus" size={16} />
            {t('New draft run')}
          </Button>
        }
      />

      {/* The runs section, headed even when all it can say is that the runs are
       * not available in this build; the commission rules below are the second. */}
      <section aria-labelledby={sectionId} className="flex min-w-0 flex-col gap-3">
        <h2 id={sectionId} className="m-0 font-display text-lg font-black text-heading">{t('Payroll runs')}</h2>
        {!isLive ? (
          <NotAvailable
            level={3}
            title="Runs"
            reason="Payroll runs and their totals are kept on the workshop's server, which this build is not connected to."
          />
        ) : runs.isLoading ? (
          <Loading label="Loading payroll runs..." />
        ) : runs.isError ? (
          <ErrorState description={runs.error?.message} onRetry={() => void runs.refetch()} />
        ) : rows.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              icon="CreditCard"
              title={t('No payroll runs yet')}
              description={t('Create a draft run for a month, fill it from the staff list, then post it.')}
            />
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="m-0 flex list-none flex-col p-0">
              {rows.map((run, index) => (
                <li
                  key={run._id ?? run.period}
                  className={
                    'flex flex-wrap items-center gap-3 p-3.5 sm:flex-nowrap ' +
                    (index ? 'border-0 border-t border-solid border-border' : '')
                  }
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
                  <div className="flex flex-shrink-0 items-center">
                    <Button variant="outline" size="sm" onClick={() => setSelectedId(run._id ?? run.period)}>
                      {t('Open')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <CommissionRulesCard />

      {selected ? <RunDetail run={selected} onClose={() => setSelectedId(null)} /> : null}
      {creating ? <CreateRun onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

// ── Run detail: lines, add-line, post ────────────────────────────────────────

function RunDetail({ run, onClose }: { run: PayrollRunRow; onClose: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const modal = useModal()
  const client = useQueryClient()
  const runRef = run._id ?? run.period

  const lines = useCollection('payrollLines', { filter: { payrollRunId: run._id ?? '' } })
  const lineRows = (lines.data ?? []) as readonly PayrollLineRow[]

  const posted = run.status === 'posted'
  const canEdit = can('hr', 'e', role)
  const canPost = can('hr', 'a', role)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<PayrollLineRow | null>(null)
  const [filling, setFilling] = useState(false)
  const [posting, setPosting] = useState(false)
  /* The server refuses to fill a run that already carries lines, so the action
   * is offered only once the lines are known to be none. */
  const canFill = !lines.isLoading && !lines.isError && lineRows.length === 0

  async function fill() {
    setFilling(true)
    try {
      await draftPayrollRun(runRef)
      toast.show({ title: t('Run filled from the staff list'), description: run.period })
    } catch (cause) {
      toast.show({
        title: t('Could not fill the run'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      /* After a refusal too: "already has lines" means this list is stale. */
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      /* The run list shows a draft's totals from its lines now. */
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollRuns') })
      setFilling(false)
    }
  }

  const lineColumns: Column<PayrollLineRow>[] = [
    { header: 'Employee', cell: (line) => line.employeeName },
    { header: 'Gross', cell: (line) => <Pay halalas={line.grossPayHalalas} bare />, code: true },
    { header: 'Allowances', cell: (line) => <span className="text-salis-blue"><Pay halalas={line.allowancesHalalas} bare /></span>, code: true },
    { header: 'Deductions', cell: (line) => <span className="text-salis-orange-ink"><Pay halalas={line.deductionsHalalas} bare /></span>, code: true },
    { header: 'Net', cell: (line) => <span className="font-bold"><Pay halalas={line.netPayHalalas} bare /></span>, code: true },
  ]

  async function post() {
    const amount = run.netPayHalalas == null ? null : formatHalalas(run.netPayHalalas)
    const confirmed = await modal.confirm({
      title: 'Post this payroll run?',
      description: [
        `${t('Payroll month')}: ${run.period}.`,
        amount === null ? null : `${t('Total net pay')}: ${amount}.`,
        t('Posting records the payroll in the accounts and cannot be undone. Someone other than the person who prepared the run must post it, unless that is the owner and nobody else can post payroll.'),
      ]
        .filter(Boolean)
        .join(' '),
      icon: 'CheckCircle',
      confirmLabel: 'Post run',
      variant: 'lifecycle',
    })
    if (!confirmed) return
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

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="CreditCard"
      title={`${t('Payroll')} ${run.period}`}
      meta={<StatusPill value={run.status} />}
      dismissible={!posting && !filling}
    >
      <div className="flex flex-col gap-3">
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
            onRowClick={!posted && canEdit ? (line) => setEditing(line) : undefined}
            empty={
              <EmptyState
                icon="Users"
                title={t('No lines on this run')}
                description={posted ? t('This run was posted with no lines.') : t('Fill the run from the staff list, or add a line per employee.')}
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

        {/* Frozen run totals — the server's figures, shown after posting. */}
        {posted ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-inset px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-heading">{t('Total net pay')}</span>
            <Pay halalas={run.netPayHalalas} className="text-sm font-extrabold text-heading" />
          </div>
        ) : null}

        {!posted && canEdit && lineRows.length > 0 ? (
          <p className="m-0 text-[11px] text-muted">
            {t('Open a line to change its pay, allowances or deductions.')}
          </p>
        ) : null}

        {/* Edit affordances only while draft — the invariant, in the UI. */}
        {!posted ? (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {canFill ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void fill()}
                disabled={!canEdit || filling}
                title={
                  canEdit
                    ? t('Adds one line per active employee, at their salary.')
                    : t('Your role cannot edit a payroll run')
                }
              >
                <Icon name="Users" size={13} />
                {t(filling ? 'Filling...' : 'Fill from staff list')}
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAdding(true)}
              disabled={!canEdit || filling}
              title={canEdit ? undefined : t('Your role cannot edit a payroll run')}
            >
              <Icon name="Plus" size={13} />
              {t('Add line')}
            </Button>
            <Button
              size="sm"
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
          </div>
        ) : null}
      </div>

      {adding && !posted ? (
        <LineForm runId={run._id ?? ''} onClose={() => setAdding(false)} />
      ) : null}
      {editing && !posted ? (
        <LineForm runId={run._id ?? ''} line={editing} onClose={() => setEditing(null)} />
      ) : null}
    </Modal>
  )
}

/** Typed riyals → integer halalas, or `null` when the text is not an amount.
 *  Strict, unlike `parseSar`, which reads text it cannot parse as zero: a
 *  mistyped salary must stop the form, not pay the employee nothing. */
function amountHalalas(text: string): number | null {
  const value = text.trim().replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null
  const [riyals, fraction = ''] = value.split('.')
  const halalas = Number(riyals) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(halalas) ? halalas : null
}

/** What an amount field starts with when a line is opened for editing. */
function amountText(halalas: number | null): string {
  return halalas === null ? '' : formatHalalas(halalas, { bare: true })
}

/** Adds a line to a draft run, or — given `line` — corrects one. The employee
 *  is fixed on an existing line: a line pays the person it was written for. */
function LineForm({ runId, line, onClose }: { runId: string; line?: PayrollLineRow; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('payrollLines')
  const update = useUpdate('payrollLines')
  const employees = useCollection('employees', { sort: 'name:asc' })
  const empRows = (employees.data ?? []) as readonly EmployeeRow[]

  const [employeeId, setEmployeeId] = useState(line?.employeeId ?? '')
  const [gross, setGross] = useState(amountText(line?.grossPayHalalas ?? null))
  const [allowances, setAllowances] = useState(amountText(line?.allowancesHalalas ?? null))
  const [deductions, setDeductions] = useState(amountText(line?.deductionsHalalas ?? null))
  const [busy, setBusy] = useState(false)

  const grossHalalas = amountHalalas(gross)
  /* An allowance or a deduction left empty is none; the pay itself is required. */
  const allowancesHalalas = allowances.trim() ? amountHalalas(allowances) : 0
  const deductionsHalalas = deductions.trim() ? amountHalalas(deductions) : 0
  const valid =
    Boolean(runId) &&
    Boolean(employeeId) &&
    grossHalalas !== null &&
    allowancesHalalas !== null &&
    deductionsHalalas !== null

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      // The create body is the contract's `payrollLineCreate`: run, employee and
      // the raw halalas inputs `grossHalalas` / `allowancesHalalas` /
      // `deductionsHalalas`. The presented row exposes them as `grossPayHalalas`
      // etc., but the server reads the contract's names, so send those — the net
      // is computed server-side and never sent.
      const input = {
        ...(line ? {} : { payrollRunId: runId, employeeId }),
        grossHalalas,
        allowancesHalalas,
        deductionsHalalas,
      }
      if (line) {
        /* The version these figures were read at, not whatever the list has
         * refetched since: another person's change must be a conflict here,
         * never silently overwritten. */
        await update.mutateAsync({
          id: line._id ?? '',
          patch: input as unknown as Partial<PayrollLineRow>,
          options: line._version === undefined ? undefined : { version: line._version },
        })
      } else {
        await create.mutateAsync({ input: input as unknown as Partial<PayrollLineRow> })
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      /* A draft run's listed total is the sum of its lines. */
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollRuns') })
      toast.show({ title: t(line ? 'Line saved' : 'Line added') })
      onClose()
    } catch (cause) {
      toast.show({
        title: t(line ? 'Could not save the line' : 'Could not add the line'),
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
      icon={line ? 'Pencil' : 'UserPlus'}
      title={t(line ? 'Edit payroll line' : 'Add payroll line')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {line ? t(busy ? 'Saving...' : 'Save') : t(busy ? 'Adding...' : 'Add line')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="line-emp" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Employee')}
        </label>
        <Select
          id="line-emp"
          value={employeeId}
          disabled={busy || line !== undefined || empRows.length === 0}
          onChange={(e) => setEmployeeId(e.target.value)}
          aria-label={t('Employee')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">{t('Select an employee')}</option>
          {line && !empRows.some((e) => e._id === line.employeeId) ? (
            <option value={line.employeeId}>{line.employeeName}</option>
          ) : null}
          {empRows.map((e) => (
            <option key={e._id ?? e.employeeNumber} value={e._id ?? ''}>
              {e.employeeNumber} — {e.name}
            </option>
          ))}
        </Select>
        {!line && empRows.length === 0 ? (
          <span className="text-[11px] text-muted">{t('No employees are loaded to line up.')}</span>
        ) : null}
      </div>

      {(
        [
          ['line-gross', 'Gross pay (SAR)', gross, setGross, grossHalalas],
          ['line-allow', 'Allowances (SAR)', allowances, setAllowances, allowancesHalalas],
          ['line-deduct', 'Deductions (SAR)', deductions, setDeductions, deductionsHalalas],
        ] as const
      ).map(([id, label, value, set, halalas]) => (
        <div key={id} className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t(label)}
          </label>
          <Input
            id={id}
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={value}
            invalid={value.trim().length > 0 && halalas === null}
            disabled={busy}
            onChange={(e) => set(e.target.value)}
            placeholder="0.00"
          />
          {value.trim().length > 0 && halalas === null ? (
            <span className="text-[11px] text-salis-orange-ink">{t('Enter an amount such as 6500.00.')}</span>
          ) : null}
        </div>
      ))}
      <p className="text-[11px] text-muted">
        {t('Net pay is computed on the server as gross + allowances − deductions.')}
      </p>
    </Modal>
  )
}

function CreateRun({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('payrollRuns')

  const thisMonth = workshopToday(useWorkshopTimeZone()).slice(0, 7)
  const [period, setPeriod] = useState('')
  const [busy, setBusy] = useState(false)
  /* Month 01-12 only: the contract's `payrollPeriod` refuses 2026-13. */
  const wellFormed = /^\d{4}-(0[1-9]|1[0-2])$/.test(period)
  /* `YYYY-MM` sorts as text in calendar order. The server refuses it too. */
  const future = wellFormed && period > thisMonth
  const valid = wellFormed && !future

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const row = await create.mutateAsync({ input: { period } as Partial<PayrollRunRow> })
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollRuns') })
      toast.show({ title: t('Draft run created'), description: row.period })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not create the run'),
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
      title={t('New payroll run')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Creating...' : 'Create draft')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="run-period" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Period (YYYY-MM)')}
        </label>
        <Input
          id="run-period"
          inputSize="md"
          dir="ltr"
          value={period}
          invalid={period.length > 0 && !valid}
          disabled={busy}
          onChange={(e) => setPeriod(e.target.value)}
          aria-describedby={period.length > 0 && !valid ? 'run-period-error' : undefined}
          placeholder={thisMonth}
        />
        {period.length > 0 && !valid ? (
          <span id="run-period-error" role="alert" className="text-[11px] text-salis-orange-ink">
            {future
              ? t('This payroll month has not started yet. Choose the current month or an earlier one.')
              : t('Use the calendar-month form YYYY-MM.')}
          </span>
        ) : null}
      </div>
    </Modal>
  )
}
