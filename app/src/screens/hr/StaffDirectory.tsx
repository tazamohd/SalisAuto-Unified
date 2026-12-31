import { useId, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { typedHalalas } from '../finance/money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, useCreate, useWholeCollection, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { actionFailureMessage } from './api'
import { Avatar, Pay, StatCard, StatusPill } from './bits'
import { EmployeeCostBreakdown } from './EmployeeCostBreakdown'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'

/** The staff directory / HR management workspace.
 *
 *  Registered under both `Staff-Directory` and `HR-Management` — the feature map
 *  lists them as separate screens, but the backend serves one `employees`
 *  collection and the reference screenshots show the same directory, so one
 *  honest component answers both rather than two that would drift.
 *
 *  Salary is sensitive: it arrives `null` for a role the `Employee salary` field
 *  rule hides pay from (the server nulls it on the wire), and a null renders as a
 *  locked placeholder through `Pay` — never a zero, never reconstructed from
 *  another field. The `hr` module gates the collection server-side; the create
 *  gate below is UX the server re-checks.
 *
 *  Provenance: feature-map spec + screenshot, no `.dc.html` — design-system
 *  layout, borrowing the pixel-designed `HRPayroll` directory table. See `./bits`.
 */

const STATUSES: readonly EmployeeRow['status'][] = ['pending', 'active', 'on_leave', 'terminated']

type Dept = RowOf<'departments'>

export function StaffDirectory() {
  const { t } = usePreferences()
  const sectionId = useId()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Staff Directory') })
  const isMobile = useIsMobile()
  const { role, can: allowed } = useSession()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | EmployeeRow['status']>('all')
  const [selected, setSelected] = useState<EmployeeRow | null>(null)
  const [creating, setCreating] = useState(false)
  const [costing, setCosting] = useState<string | null>(null)

  const query = useMemo(
    () => ({
      sort: 'employeeNumber:asc',
      ...(q.trim() ? { q: q.trim() } : {}),
      ...(filter === 'all' ? {} : { filter: { status: filter } }),
    }),
    [q, filter],
  )

  const employees = usePagedCollection('employees', query)
  const departments = useWholeCollection('departments')
  const deptName = useMemo(() => {
    const map = new Map<string, string>()
    for (const d of (departments.data ?? []) as Dept[]) {
      if (d._id) map.set(d._id, d.name)
    }
    return map
  }, [departments.data])

  const rows = (employees.data?.rows ?? []) as readonly EmployeeRow[]
  const total = employees.data?.page.total ?? 0
  const canCreate = can('hr', 'c', role)

  const columns: Column<EmployeeRow>[] = [
    { header: 'Number', cell: (e) => e.employeeNumber, code: true },
    { header: 'Name', cell: (e) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={e.name} />
        <span className="text-[13px] font-semibold text-heading">{e.name}</span>
      </div>
    ) },
    { header: 'Job Title', cell: (e) => e.title || '—' },
    { header: 'Department', cell: (e) => (e.departmentId && deptName.get(e.departmentId)) || '—' },
    { header: 'Status', cell: (e) => <StatusPill value={e.status} /> },
    { header: 'Salary', cell: (e) => <Pay halalas={e.salaryHalalas} bare />, code: true },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        secondaryActions={<><Link to="/leave-requests" className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline">{t('Leave Requests')}</Link><Link to="/payroll-management" className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline">{t('Payroll Management')}</Link></>}
        title="Staff Directory"
        titleEn="Staff Directory"
        /* The board's trail on a desk; the phone's app bar is its header. */
        breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Staff' }]}
        subtitle="Employees, departments and status"
        primaryAction={
          <Button
            onClick={() => setCreating(true)}
            disabled={!canCreate || !isLive}
            title={
              !isLive
                ? t("Adding an employee needs the workshop's server, which this build is not connected to.")
                : canCreate
                  ? undefined
                  : t('Your role cannot add employees')
            }
          >
            <Icon name="Plus" size={16} />
            {t('Add employee')}
          </Button>
        }
      />

      {/* The board's Team section, headed even when all it can say is that the
       * employee list is not available in this build (`Staff.dc.html`). */}
      <section aria-labelledby={sectionId} className="flex min-w-0 flex-col gap-6">
        <h2 id={sectionId} className="m-0 font-display text-lg font-black text-heading">{t('Team')}</h2>
        {!isLive ? (
          <NotAvailable
            level={3}
            title="Employees"
            reason="Employee records are kept on the workshop's server, which this build is not connected to."
          />
        ) : employees.isLoading ? (
          <Loading label="Loading employees..." />
        ) : employees.isError ? (
          <ErrorState
            description={employees.error?.message}
            onRetry={() => void employees.refetch()}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <StatCard icon="Users" value={String(total)} label="Headcount" />
              <StatCard
                icon="UserCheck"
                value={String(rows.filter((r) => r.status === 'active').length)}
                label="Active (this page)"
              />
              <StatCard
                icon="Clock"
                value={String(rows.filter((r) => r.status === 'on_leave').length)}
                label="On leave (this page)"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <ChipGroup label={t('Filter by status')}>
                {(['all', ...STATUSES] as const).map((key) => (
                  <Chip key={key} label={key === 'all' ? t('All') : t(key.replace(/_/g, ' '))} selected={filter === key} onToggle={() => setFilter(key)} />
                ))}
              </ChipGroup>
              <Input
                icon="Search"
                inputSize="sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Search name or number')}
                className="w-full sm:w-64"
                aria-label={t('Search employees')}
              />
            </div>

            <DataTable
              caption="Staff directory"
              columns={columns}
              rows={[...rows]}
              rowKey={(e, index) => e._id ?? `${e.employeeNumber}-${index}`}
              onRowClick={(e) => setSelected(e)}
              empty={
                <EmptyState
                  icon="Users"
                  title={t('No employees here')}
                  description={
                    q.trim() || filter !== 'all'
                      ? t('No employees match the current search and filter.')
                      : t('No employees have been added yet.')
                  }
                />
              }
              mobileCard={(e) => (
                <>
                  <MobileCardHeader
                    leading={
                      <div className="flex items-center gap-2.5">
                        <Avatar name={e.name} />
                        <div className="min-w-0">
                          <span className="text-[13px] font-semibold text-heading">{e.name}</span>
                          <span className="block font-mono text-[11px] text-muted" dir="ltr">
                            {e.employeeNumber}
                          </span>
                        </div>
                      </div>
                    }
                    trailing={<StatusPill value={e.status} />}
                  />
                  {e.title ? <MobileCardRow label={t('Job Title')} value={e.title} /> : null}
                  <MobileCardRow
                    label={t('Department')}
                    value={(e.departmentId && deptName.get(e.departmentId)) || '—'}
                  />
                  <MobileCardRow
                    label={t('Salary')}
                    value={<Pay halalas={e.salaryHalalas} bare />}
                  />
                </>
              )}
            />
          </>
        )}
      </section>

      {selected ? (
        <EmployeeDetail
          employee={selected}
          department={(selected.departmentId && deptName.get(selected.departmentId)) || null}
          onClose={() => setSelected(null)}
          onCostBreakdown={
            /* The session's check, so a tenant's own grant of hr:v shows it. */
            selected._id && allowed('hr', 'v')
              ? () => {
                  setCosting(selected._id ?? null)
                  setSelected(null)
                }
              : undefined
          }
        />
      ) : null}
      {costing ? <EmployeeCostBreakdown employeeId={costing} onClose={() => setCosting(null)} /> : null}
      {creating ? <CreateEmployee onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t(label)}
      </span>
      <span className="min-w-0 text-end text-[13px] text-heading">{children}</span>
    </div>
  )
}

function EmployeeDetail({
  employee,
  department,
  onClose,
  onCostBreakdown,
}: {
  employee: EmployeeRow
  department: string | null
  onClose: () => void
  /** Opens the employee's cost breakdown; absent for a role without `hr:v`
   *  or a record with no id (the fixture build). */
  onCostBreakdown?: () => void
}) {
  const { t } = usePreferences()
  return (
    <Modal
      open
      onClose={onClose}
      variant="data"
      icon="User"
      title={employee.name}
      meta={<StatusPill value={employee.status} />}
      footer={
        onCostBreakdown ? (
          <Button variant="subtle" size="lg" onClick={onCostBreakdown} aria-label={t('Cost breakdown')}>
            <Icon name="Calculator" size={16} />
            {t('Cost breakdown')}
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col divide-y divide-border">
        <div className="pb-1">
          <Row label="Employee number">
            <span className="font-mono" dir="ltr">
              {employee.employeeNumber}
            </span>
          </Row>
          {employee.nameAr ? (
            <Row label="Name (Arabic)">
              <span dir="rtl">{employee.nameAr}</span>
            </Row>
          ) : null}
          <Row label="Title">{employee.title || '—'}</Row>
          <Row label="Department">{department || '—'}</Row>
          <Row label="Hire date">
            <span dir="ltr">{employee.hireDate || '—'}</span>
          </Row>
          <Row label="Salary">
            <Pay halalas={employee.salaryHalalas} className="font-bold" />
          </Row>
        </div>
      </div>
    </Modal>
  )
}

function CreateEmployee({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('employees')
  const departments = useWholeCollection('departments')

  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [salary, setSalary] = useState('')
  const [busy, setBusy] = useState(false)

  const deptRows = (departments.data ?? []) as Dept[]
  /* `null` for text that is not an amount: a mistyped salary stops the form,
   * and is never saved as zero. */
  const salaryHalalas = typedHalalas(salary)
  const salaryUnreadable = salary.trim().length > 0 && salaryHalalas === null
  const valid = name.trim().length > 0 && salaryHalalas !== null

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const row = await create.mutateAsync({
        input: {
          name: name.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(departmentId ? { departmentId } : {}),
          salaryHalalas,
        } as Partial<EmployeeRow>,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('employees') })
      toast.show({ title: t('Employee added'), description: row.name })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the employee'),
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
      title={t('Add employee')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Adding...' : 'Add employee')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-name" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Name')}
        </label>
        <Input id="emp-name" inputSize="md" value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-title" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Job Title')}
        </label>
        <Input id="emp-title" inputSize="md" value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-dept" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Department')}
        </label>
        <Select
          id="emp-dept"
          value={departmentId}
          disabled={busy}
          onChange={(e) => setDepartmentId(e.target.value)}
          aria-label={t('Department')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">{t('Unassigned')}</option>
          {deptRows.map((d) => (
            <option key={d._id ?? d.name} value={d._id ?? ''}>
              {d.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-salary" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Monthly salary (SAR)')}
        </label>
        <Input
          id="emp-salary"
          inputSize="md"
          inputMode="decimal"
          dir="ltr"
          value={salary}
          invalid={salaryUnreadable}
          disabled={busy}
          onChange={(e) => setSalary(e.target.value)}
          aria-describedby={salaryUnreadable ? 'emp-salary-error' : undefined}
          placeholder="0.00"
        />
        {salaryUnreadable ? (
          <span id="emp-salary-error" role="alert" className="text-[11px] text-salis-orange-ink">
            {t('Enter an amount such as 6500.00.')}
          </span>
        ) : null}
      </div>
    </Modal>
  )
}
