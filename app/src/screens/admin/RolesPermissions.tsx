// Design: project/workshop-flow/SettingsRoles.dc.html
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { BoardPage } from '@/components/shell/BoardPage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { ROLES, PERMS, FIELD_RULES } from '@/data/rbac'
import { listStaff } from './api'
import { AccessPolicyPanel } from './AccessPolicyPanel'
import { AdminIpAllowlistPanel } from './AdminIpAllowlistPanel'
import type { Action } from '@/data/types'

/** Human labels for the enforced modules. This is a naming table, not the list
 *  of what exists: the list comes from `PERMS` below.
 *
 *  It used to be both, as a hand-written array of 21 entries — and the matrix
 *  enforces 32. So this screen, whose whole job is to answer "who can do what",
 *  silently omitted eleven modules including `superadmin`, `approvals`,
 *  `insurance` and all four portals. Nothing said the view was partial, so an
 *  administrator auditing a role saw an answer that looked complete and was
 *  not — the same failure mode as the action-letter documentation that once
 *  read `x` as delete.
 *
 *  A module absent from here now costs a prettier label, not a row. */
const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  jobcards: 'Job Cards',
  appointments: 'Appointments',
  estimates: 'Estimates',
  customers: 'Customers',
  vehicles: 'Vehicles',
  inventory: 'Inventory',
  procurement: 'Procurement',
  invoices: 'Invoices',
  payments: 'Payments',
  accounting: 'Accounting',
  hr: 'HR & Payroll',
  technicians: 'Technicians',
  crm: 'CRM',
  callcenter: 'Call Center',
  reports: 'Reports',
  ai: 'AI Platform',
  admin: 'Administration',
  settings: 'Settings',
  audit: 'Audit Log',
  network: 'Parts Network',
  approvals: 'Approvals',
  departments: 'Departments',
  insurance: 'Insurance',
  kiosk: 'Kiosk',
  aiadmin: 'AI Administration',
  execreports: 'Executive Reports',
  superadmin: 'Super Admin',
  portalcustomer: 'Customer Portal',
  portalsupplier: 'Supplier Portal',
  portaltech: 'Technician Portal',
  portalprocure: 'Procurement Portal',
  compliance: 'Compliance',
  quality: 'Quality',
  safety: 'Safety',
  /* ── BLK-013 pack T: time & attendance ── */
  timeclock: 'Time Clock',
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  performance: 'Performance Reviews',
  /* ── end pack U ── */
  /* ── OC-07: support impersonation ── */
  impersonation: 'Support Impersonation',
  /* ── end OC-07 ── */
  receiving: 'Goods Receiving',
}

/** Every module the matrix enforces, in the curated reading order above, with
 *  anything the labels do not yet name appended rather than dropped. Derived
 *  from `PERMS`, so a module added to the enum shows up here on its own. */
const MODULES: readonly [string, string][] = (() => {
  const enforced = Object.keys(PERMS)
  const ordered = Object.keys(MODULE_LABELS).filter((id) => enforced.includes(id))
  const unnamed = enforced.filter((id) => !(id in MODULE_LABELS))
  return [...ordered, ...unnamed].map((id) => [id, MODULE_LABELS[id] ?? id] as [string, string])
})()

const ACTIONS: readonly [Action, string][] = [
  ['v', 'View'],
  ['c', 'Create'],
  ['e', 'Edit'],
  ['d', 'Delete'],
  ['a', 'Approve'],
  ['x', 'Export'],
]

export const SCOPE_LABELS: Record<string, [string, string]> = {
  all: ['All branches', 'كل الفروع'],
  branch: ['Own branch', 'فرعه'],
  own: ['Own jobs', 'أعماله'],
  self: ['Own records', 'سجلاته'],
  external: ['External only', 'خارجي فقط'],
  platform: ['Platform', 'المنصة'],
}


/** Roles & permissions (`/roles-permissions`), laid out as the workshop-flow
 *  board `SettingsRoles{,.Mobile}.dc.html`: the selected role's permission
 *  matrix, its approval limit, and the role list with how many people hold
 *  each role (`admin/staff`, the read `Role-Management` also makes).
 *
 *  What is real: the matrix (`PERMS`, the shipped table the server enforces),
 *  the role's approval ceiling, its data scope, the fields hidden from it, and
 *  the live staff count per role. What the board draws and nothing backs, so
 *  it is a «not available yet» note rather than a control that saves nothing:
 *  editing a role's permissions (the matrix is compiled, there is no
 *  per-workshop override), a discount-percentage limit (the ceiling is an
 *  amount in SAR, not a percentage), «New role», and the suggestion note.
 *
 *  The board draws four actions; the matrix has six, and the two the board
 *  omits (delete, export) are real grants, so they stay. The tenant's access
 *  policy and the admin IP allowlist are real, editable controls the board
 *  does not draw; they stay below the board's sections. */
export function RolesPermissions() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [selectedRoleId, setSelectedRoleId] = useState<string>('advisor')

  const selectedRole = useMemo(
    () => ROLES.find((r) => r.id === selectedRoleId) ?? ROLES[0],
    [selectedRoleId],
  )

  /* The live staff list, for the per-role count. A fixture build has no
   * account table behind it, so there is nothing to count and nothing is
   * shown rather than a zero. */
  const staff = useQuery({
    queryKey: ['admin', 'staff', 'role-counts'],
    queryFn: () => listStaff(),
    enabled: isLive,
    retry: false,
  })
  const counts = useMemo(() => {
    const byRole: Record<string, number> = {}
    for (const person of staff.data ?? []) byRole[person.role] = (byRole[person.role] ?? 0) + 1
    return byRole
  }, [staff.data])
  const rolesInUse = Object.keys(counts).length

  const grantOf = (mod: string) => PERMS[mod]?.[selectedRoleId] ?? ''
  const visibleCount = MODULES.filter(([mod]) => grantOf(mod).includes('v')).length
  const roleName = rtl ? selectedRole.ar : selectedRole.label

  const hiddenFields = useMemo(
    () =>
      FIELD_RULES.filter((f) => f.hidden.includes(selectedRoleId)).map((f) =>
        rtl ? f.ar : f.field,
      ),
    [selectedRoleId, rtl],
  )

  const scopeLabel = SCOPE_LABELS[selectedRole.scope]
  const limitText =
    selectedRole.limit === null
      ? t('Unlimited')
      : selectedRole.limit === 0
        ? t('No approval rights')
        : `${selectedRole.limit.toLocaleString('en-US')} SAR`

  const subtitle =
    isLive && staff.isSuccess
      ? `${ROLES.length} ${t('roles in the system')} · ${rolesInUse} ${t('in use here')}`
      : `${ROLES.length} ${t('roles in the system')}`

  const card = 'flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4'

  const permissions = (
    <section className={card}>
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('Permission Matrix')}
        <span className="text-xs font-normal text-muted">
          {roleName} · {visibleCount} {t('of')} {MODULES.length} {t('modules')}
        </span>
      </h2>
      <div
        role="region"
        aria-label={t('Permission Matrix')}
        tabIndex={0}
        className="overflow-x-auto rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <table className="w-full min-w-[420px] border-collapse text-[13px]">
          <thead>
            <tr>
              <th scope="col" className="py-2 text-start font-semibold text-body">
                {t('Module')}
              </th>
              {ACTIONS.map(([, label]) => (
                <th key={label} scope="col" className="whitespace-nowrap px-1 py-2 text-center font-semibold text-body">
                  {t(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODULES.map(([mod, label]) => {
              const grants = grantOf(mod)
              return (
                <tr key={mod}>
                  <th scope="row" className="border-0 border-t border-solid border-border py-1.5 text-start font-semibold text-heading">
                    {t(label)}
                  </th>
                  {ACTIONS.map(([action]) => {
                    const on = grants.includes(action)
                    return (
                      <td key={action} className="border-0 border-t border-solid border-border p-1 text-center">
                        <span
                          role="img"
                          aria-label={on ? t('Allowed') : t('Not allowed')}
                          className={
                            'inline-flex h-6 w-6 items-center justify-center rounded-md ' +
                            (on ? 'bg-salis-blue text-white' : 'border border-border bg-inset text-transparent')
                          }
                        >
                          {on ? <Icon name="Check" size={13} strokeWidth={3} /> : null}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <NotAvailable level={3} title="Editing permissions" reason="Permissions are fixed in the shipped matrix. Changing them per workshop is not available." />
    </section>
  )

  const limits = (
    <section className={card}>
      <h2 className="m-0 text-base font-bold text-heading">{t('Approval limit')}</h2>
      <dl className="m-0 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-muted">{t('Approval limit')}</dt>
          <dd className="m-0 font-display text-[17px] font-extrabold tabular-nums text-heading">{limitText}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('Data scope')}</dt>
          <dd className="m-0 font-display text-[17px] font-extrabold text-heading">
            {scopeLabel ? (rtl ? scopeLabel[1] : scopeLabel[0]) : '—'}
          </dd>
        </div>
      </dl>
      <NotAvailable level={3} title="Discount limit" reason="A discount percentage per role is not stored. The limit above is an amount in SAR." />
    </section>
  )

  const roleList = (
    <section className={card}>
      <h2 className="m-0 flex items-baseline gap-2 text-base font-bold text-heading">
        {t('Roles')}
        <span className="font-mono text-xs font-normal text-muted" dir="ltr">
          {ROLES.length}
        </span>
      </h2>
      {isLive && staff.isLoading ? <Loading inline label="Loading staff counts..." /> : null}
      {isLive && staff.isError ? (
        <ErrorState title={t('Could not load staff')} onRetry={() => void staff.refetch()} />
      ) : null}
      {isLive && staff.isSuccess && staff.data.length === 0 ? (
        <EmptyState
          icon="Users"
          title={t('No staff accounts yet')}
          description={t('People you invite appear here under their role.')}
        />
      ) : null}
      <div role="radiogroup" aria-label={t('Role')} className="flex flex-col gap-1.5">
        {ROLES.map((role) => {
          const active = role.id === selectedRoleId
          const count = counts[role.id]
          return (
            <button
              key={role.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelectedRoleId(role.id)}
              className={
                'flex min-h-[52px] cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-start font-ui ' +
                'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ' +
                (active
                  ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                  : 'border border-border bg-card text-body hover:border-salis-blue')
              }
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon name={role.icon} size={14} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold">{rtl ? role.ar : role.label}</span>
                  {/* The other language on purpose, as the nav's own labels
                    * are. `lang` is what tells a screen reader to switch
                    * voice for it, and what reads it as deliberate rather
                    * than as English left behind on an Arabic page. */}
                  {isMobile ? null : (
                    <span lang={rtl ? 'en' : 'ar'} className="text-xs opacity-85">
                      {rtl ? role.label : role.ar}
                    </span>
                  )}
                </span>
              </span>
              {count !== undefined ? (
                <span className="flex-shrink-0 text-xs">
                  {count} {t('Users')}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <NotAvailable level={3} title="New role" reason="Roles are defined by the system. Creating a role is not available." />
    </section>
  )

  const hidden = (
    <section className={card}>
      <h2 className="m-0 flex items-center gap-2 text-base font-bold text-heading">
        <Icon name="EyeOff" size={14} />
        {t('Fields hidden from this role')}
      </h2>
      {hiddenFields.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {hiddenFields.map((field) => (
            <Badge key={field} background="var(--tint-orange)" color="var(--salis-orange)">
              {field}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="m-0 text-[12.5px] text-muted">{t('This role can see every field.')}</p>
      )}
    </section>
  )

  return (
    <BoardPage
      crumbs={[
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Settings', to: '/settings' },
      ]}
      title="Users & roles"
      subtitle={<>{subtitle}</>}
      backTo="/settings"
    >
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {permissions}
          {limits}
          {hidden}
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {roleList}
          <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />
        </div>
      </div>

      {/* The tenant's own policy and the admin IP allowlist are real, editable
          controls the board does not draw. They sit after the board's
          sections: a reader who wants to know what somebody can do should see
          the matrix first, and the switch that modifies it directly after. */}
      <AccessPolicyPanel />
      <AdminIpAllowlistPanel />
    </BoardPage>
  )
}
