import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { Avatar, Pay, StatCard, StatusPill } from './bits'
/* The detail sheet and the add-employee form live in `./staff-modals` — one
 * copy, shared; the local duplicates this screen carried were removed when the
 * KSA master fields (audit H7) landed there. */
import { CreateEmployee, EmployeeDetail } from './staff-modals'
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

const STATUSES: readonly EmployeeRow['status'][] = ['active', 'on_leave', 'terminated']

type Dept = RowOf<'departments'>

export function StaffDirectory() {
  const { t } = usePreferences()
  const sectionId = useId()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Staff Directory') })
  const isMobile = useIsMobile()
  const { role } = useSession()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | EmployeeRow['status']>('all')
  const [selected, setSelected] = useState<EmployeeRow | null>(null)
  const [creating, setCreating] = useState(false)

  const query = useMemo(
    () => ({
      sort: 'employeeNumber:asc',
      ...(q.trim() ? { q: q.trim() } : {}),
      ...(filter === 'all' ? {} : { filter: { status: filter } }),
    }),
    [q, filter],
  )

  const employees = usePagedCollection('employees', query)
  const departments = useCollection('departments')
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
        />
      ) : null}
      {creating ? <CreateEmployee onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

