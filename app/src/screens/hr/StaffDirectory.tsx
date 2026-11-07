import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type EmployeeRow } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { Avatar, ConnectApi, StatusPill } from './bits'
import { CreateEmployee, EmployeeDetail } from './staff-modals'

/** The staff directory (`Staff-Directory`, `/staff-directory`), ported from the
 *  workshop-flow board `Staff{,.Mobile}.dc.html` ("People & HR").
 *
 *  Registered under both `Staff-Directory` and `HR-Management` — one `employees`
 *  collection answers both, so one component does. The board is a directory
 *  (a person, a role, a status), which is why `Staff` maps here and not to
 *  `Staff-Scheduling`, the roster screen the first brief guessed.
 *
 *  Salary is sensitive and the board's list does not draw it, so the list does
 *  not either; the detail sheet shows it, and a null (the server hides pay from
 *  a role the `Employee salary` rule excludes) renders as a locked placeholder.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0:
 *  - the nationality chip, the Saudization panel and its Qiwa range, and the
 *    "GOSI: 19 registered" line. The employee record holds no nationality, and
 *    the rest would be a statement from a labour system. Port `PLANNED` at
 *    `server/src/gov/ports/labour-systems.ts` (REGISTER row G-04).
 *  - the per-person document line, the "documents expiring in 45 days" panel
 *    and "Create renewal tasks": no iqama or work-permit record exists (GV-03).
 *  - the branch in "role · branch": employees carry a department, shown instead.
 *  - the "suggestion only" hiring note, which is computed from Saudization.
 */

const STATUSES: readonly EmployeeRow['status'][] = ['active', 'on_leave', 'terminated']

type Dept = RowOf<'departments'>

export function StaffDirectory() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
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
  const departmentOf = (e: EmployeeRow) => (e.departmentId && deptName.get(e.departmentId)) || null

  const subtitle = isLive && !employees.isLoading && !employees.isError
    ? `${total} ${t(total === 1 ? 'employee' : 'employees')}`
    : t('Employees, departments and status')

  const body = !isLive ? (
    <ConnectApi
      icon="Users"
      title="No employees to show"
      description="The staff directory lives on the server, gated on HR. The fixture build has none, and an employee record cannot be invented — connect a live API to see the directory."
      collection="employees"
    />
  ) : employees.isLoading ? (
    <Loading label="Loading employees..." />
  ) : employees.isError ? (
    <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
  ) : (
    <>
      <Input
        icon="Search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('Search name or number')}
        aria-label={t('Search employees')}
      />
      <ChipGroup label={t('Filter by status')}>
        {(['all', ...STATUSES] as const).map((key) => (
          <Chip
            key={key}
            label={key === 'all' ? t('All') : t(key.replace(/_/g, ' '))}
            selected={filter === key}
            onToggle={() => setFilter(key)}
          />
        ))}
      </ChipGroup>
      {rows.length === 0 ? (
        <EmptyState
          icon="Users"
          title={t('No employees here')}
          description={
            q.trim() || filter !== 'all'
              ? t('No employees match the current search and filter.')
              : t('No employees have been added yet.')
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((e, index) => (
            <li
              key={e._id ?? `${e.employeeNumber}-${index}`}
              className={index ? 'border-0 border-t border-solid border-border' : ''}
            >
              <button
                type="button"
                onClick={() => setSelected(e)}
                className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 border-none bg-transparent p-0 text-start text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <Avatar name={e.name} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold">{e.name}</span>
                  <span className="text-xs text-muted">
                    {[e.title, departmentOf(e)].filter(Boolean).join(' · ') || '—'}
                  </span>
                </span>
                <StatusPill value={e.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )

  const team = (
    <Card className={cn('flex flex-col gap-2.5', isMobile ? 'p-3.5' : 'px-5 py-4')}>
      <h2 className="m-0 text-base font-bold text-heading">{t('Team')}</h2>
      {body}
    </Card>
  )

  const sheets = (
    <>
      {selected ? (
        <EmployeeDetail employee={selected} department={departmentOf(selected)} onClose={() => setSelected(null)} />
      ) : null}
      {creating ? <CreateEmployee onClose={() => setCreating(false)} /> : null}
    </>
  )

  const add = (
    <Button
      onClick={() => setCreating(true)}
      disabled={!canCreate || !isLive}
      title={
        !isLive
          ? t('Connect a live API to add an employee')
          : canCreate
            ? undefined
            : t('Your role cannot add employees')
      }
    >
      <Icon name="Plus" size={16} />
      {t('Add employee')}
    </Button>
  )

  if (isMobile) {
    return (
      <MobileLayout subtitle={subtitle} add={add}>
        {team}
        {sheets}
      </MobileLayout>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">
          {t('Dashboard')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Staff')}
        </span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">{t('Staff')}</h1>
          <span className="text-copy text-muted">{subtitle}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <PeopleLink to="/leave-requests" label={t('Leave')} />
          <PeopleLink to="/payroll-management" label={t('Payroll')} />
          {add}
        </div>
      </div>
      {team}
      {sheets}
    </div>
  )
}

/** The board's two outlined links beside the primary action. */
function PeopleLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex h-btn items-center justify-center gap-2 whitespace-nowrap rounded border border-border bg-card px-5 font-action text-label font-semibold text-body no-underline hover:border-salis-blue hover:bg-blue-tint hover:text-salis-blue-ink"
    >
      {label}
    </Link>
  )
}

/** The phone board: the navy sub-header over one scroller. It draws no action
 *  bar and no overflow control, so the header's menu opener is added for the
 *  tablet gate, and "Add" — which the board's desktop header draws — sits at
 *  the top of the scroller rather than being lost. */
function MobileLayout({
  subtitle,
  add,
  children,
}: {
  subtitle: string
  add: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  return (
    <>
      <MobileSubHeader
        backTo="/dashboard"
        title={t('Staff')}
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
        <div className="flex flex-wrap gap-2">
          <PeopleLink to="/leave-requests" label={t('Leave')} />
          <PeopleLink to="/payroll-management" label={t('Payroll')} />
          {add}
        </div>
        {children}
      </div>
    </>
  )
}
