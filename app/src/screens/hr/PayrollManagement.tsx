import { useId, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow, type PayrollLineRow, type PayrollRunRow } from '@/data/repository'
import { actionFailureMessage, generatePayrollLines, isRefusal, postPayrollRun } from './api'
import { CommissionRulesCard, CommissionStatementCard } from './Commissions'
import { Pay, StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'

/** Payroll Management (`Payroll-Management`, `/payroll-management`).
 *
 *  Runs list → open a run to see its per-employee lines (gross / allowances /
 *  deductions / net, every figure the server's, redaction-aware). A draft run
 *  can gain lines and then be **posted** — `POST /payroll/runs/:id/post` freezes
 *  the totals from the lines. Posting encodes the §5b invariant: **a posted run
 *  cannot be reopened or edited**, so once `status === 'posted'` every edit
 *  affordance (add line, post) is gone and a read-only notice takes its place.
 *  The server is the boundary — a second post 409s regardless of the UI.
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
              description={t('Create a draft run for a month, add its lines, then post it.')}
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
                    {run.status === 'posted' ? (
                      <>
                        <Pay halalas={run.netPayHalalas} className="text-sm font-extrabold text-heading" />
                        <p className="mt-0.5 text-[11px] text-muted">{t('Net pay')}</p>
                      </>
                    ) : (
                      /* Live audit (HR row): a draft's stored totals are zero
                       * until posting freezes them, so showing `netPayHalalas`
                       * here read "0.00 SAR" against a run full of lines. A
                       * draft shows the net of its lines as they stand instead,
                       * labelled as such. */
                      <DraftNet runId={run._id ?? ''} />
                    )}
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

/** A draft run's net so far: the sum of the lines it has at this moment,
 *  labelled as a running figure rather than the frozen total posting produces.
 *  The lines are this run's own (filtered fetch, the same rows `RunDetail`
 *  lists); a role the `Employee salary` rule redacts pay from receives null
 *  line figures, and the sum honestly shows the same placeholder the posted
 *  rows do rather than adding nulls up to a fake zero. */
function DraftNet({ runId }: { runId: string }) {
  const { t } = usePreferences()
  const lines = useCollection('payrollLines', { filter: { payrollRunId: runId } })
  const rows = (lines.data ?? []) as readonly PayrollLineRow[]
  const redacted = rows.some((line) => line.netPayHalalas === null)
  const halalas =
    !runId || lines.isLoading || lines.isError || redacted
      ? null
      : rows.reduce((sum, line) => sum + (line.netPayHalalas ?? 0), 0)
  return (
    <>
      <Pay halalas={halalas} className="text-sm font-extrabold text-heading" />
      <p className="mt-0.5 text-[11px] text-muted">{t('Net of lines so far')}</p>
    </>
  )
}

// ── Run detail: lines, add-line, post ────────────────────────────────────────

function RunDetail({ run, onClose }: { run: PayrollRunRow; onClose: () => void }) {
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
  /* Generating lines creates them, so it answers to the create grant — the
   * same letter the generic add-line POST is gated on server-side. */
  const canGenerate = can('hr', 'c', role)
  const [adding, setAdding] = useState(false)
  const [posting, setPosting] = useState(false)
  const [generating, setGenerating] = useState(false)

  const lineColumns: Column<PayrollLineRow>[] = [
    { header: 'Employee', cell: (line) => line.employeeName },
    { header: 'Gross', cell: (line) => <Pay halalas={line.grossPayHalalas} bare />, code: true },
    { header: 'Allowances', cell: (line) => <span className="text-salis-blue"><Pay halalas={line.allowancesHalalas} bare /></span>, code: true },
    { header: 'Deductions', cell: (line) => <span className="text-salis-orange-ink"><Pay halalas={line.deductionsHalalas} bare /></span>, code: true },
    { header: 'Net', cell: (line) => <span className="font-bold"><Pay halalas={line.netPayHalalas} bare /></span>, code: true },
  ]

  /* One line per active employee, base salary as gross, skipping anyone
   * already lined up — the server reads the salaries, nothing is sent. The
   * audit found runs posted at 0.00 SAR because every line was typed by hand;
   * this is the affordance that fills a month in one tap, still editable line
   * by line afterwards. */
  async function generate() {
    setGenerating(true)
    try {
      const result = await generatePayrollLines(runRef)
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      toast.show({
        title: t('Lines generated'),
        description: `${result.created} ${t('added')} · ${result.skippedExisting} ${t('already on the run')}`,
      })
    } catch (cause) {
      toast.show({
        title: isRefusal(cause) ? t('Cannot generate lines for this run') : t('Generating lines failed'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setGenerating(false)
    }
  }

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

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="CreditCard"
      title={`${t('Payroll')} ${run.period}`}
      meta={<StatusPill value={run.status} />}
      dismissible={!posting}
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

        {/* Frozen run totals — the server's figures, shown after posting. */}
        {posted ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-inset px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-heading">{t('Total net pay')}</span>
            <Pay halalas={run.netPayHalalas} className="text-sm font-extrabold text-heading" />
          </div>
        ) : null}

        {/* Edit affordances only while draft — the invariant, in the UI. */}
        {!posted ? (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void generate()}
              disabled={generating || !canGenerate}
              title={canGenerate ? undefined : t('Your role cannot add payroll lines')}
            >
              <Icon name="Users" size={13} />
              {t(generating ? 'Generating...' : 'Generate lines')}
            </Button>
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
        <AddLine runId={run._id ?? ''} onClose={() => setAdding(false)} />
      ) : null}
    </Modal>
  )
}

function AddLine({ runId, onClose }: { runId: string; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('payrollLines')
  const employees = useCollection('employees', { sort: 'name:asc' })
  const empRows = (employees.data ?? []) as readonly EmployeeRow[]

  const [employeeId, setEmployeeId] = useState('')
  const [gross, setGross] = useState('')
  const [allowances, setAllowances] = useState('')
  const [deductions, setDeductions] = useState('')
  const [busy, setBusy] = useState(false)

  const grossHalalas = Math.round(parseSar(gross) * 100)
  const valid = Boolean(runId) && Boolean(employeeId) && gross.trim().length > 0 && grossHalalas >= 0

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
        payrollRunId: runId,
        employeeId,
        grossHalalas,
        ...(allowances.trim() ? { allowancesHalalas: Math.round(parseSar(allowances) * 100) } : {}),
        ...(deductions.trim() ? { deductionsHalalas: Math.round(parseSar(deductions) * 100) } : {}),
      }
      await create.mutateAsync({ input: input as unknown as Partial<PayrollLineRow> })
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      toast.show({ title: t('Line added') })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the line'),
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
      icon="UserPlus"
      title={t('Add payroll line')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Adding...' : 'Add line')}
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
          disabled={busy || empRows.length === 0}
          onChange={(e) => {
            const id = e.target.value
            setEmployeeId(id)
            /* Prefill gross from the picked employee's base salary — editable,
             * a starting figure rather than a decree. Null `salaryHalalas`
             * means the salary is redacted for this role (or unrecorded), and
             * then nothing is prefilled rather than a fabricated zero. */
            const picked = empRows.find((row) => row._id === id)
            if (picked && typeof picked.salaryHalalas === 'number') {
              setGross((picked.salaryHalalas / 100).toFixed(2))
            }
          }}
          aria-label={t('Employee')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">{t('Select an employee')}</option>
          {empRows.map((e) => (
            <option key={e._id ?? e.employeeNumber} value={e._id ?? ''}>
              {e.employeeNumber} — {e.name}
            </option>
          ))}
        </Select>
        {empRows.length === 0 ? (
          <span className="text-[11px] text-muted">{t('No employees are loaded to line up.')}</span>
        ) : null}
      </div>

      {(
        [
          ['line-gross', 'Gross pay (SAR)', gross, setGross],
          ['line-allow', 'Allowances (SAR)', allowances, setAllowances],
          ['line-deduct', 'Deductions (SAR)', deductions, setDeductions],
        ] as const
      ).map(([id, label, value, set]) => (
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
            disabled={busy}
            onChange={(e) => set(e.target.value)}
            placeholder="0.00"
          />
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

  const [period, setPeriod] = useState('')
  const [busy, setBusy] = useState(false)
  /* The same two checks the contract's `payrollPeriod` makes, so nothing is
   * refused only after the round trip: the YYYY-MM shape, then the month being
   * a real one — the audit found `2026-13` sailing through the shape check. */
  const shapeOk = /^\d{4}-\d{2}$/.test(period)
  const month = shapeOk ? Number(period.slice(5)) : 0
  const valid = shapeOk && month >= 1 && month <= 12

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
          placeholder="2026-08"
        />
        {period.length > 0 && !valid ? (
          <span className="text-[11px] text-salis-orange-ink">
            {shapeOk ? t('The month must be between 01 and 12.') : t('Use the calendar-month form YYYY-MM.')}
          </span>
        ) : null}
      </div>
    </Modal>
  )
}
