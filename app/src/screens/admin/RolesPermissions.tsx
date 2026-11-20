/*  Two boards draw this screen, and the owner settled which on 2026-11-21
 *  (project-control/design-port/NET-NEW-SCREENS-DECISION.md §S).
 *
 *  `project/RolesPermissions.dc.html` is the one the registry already names,
 *  and it is where the matrix below comes from. `project/workshop-flow/SettingsRoles.dc.html`
 *  redraws the same screen for the workshop canvas: the same module x
 *  view/create/edit/approve grid over the same seven roles, under a Settings
 *  breadcrumb. `settings/RoleManagement.tsx` was the other candidate and was
 *  rejected - it is a roles table, and building the matrix there a second time
 *  is duplication.
 *
 *  Deliberately no `// Design:` header yet. The workshop board carries one
 *  region this screen does not: a per-role «حد الخصم بدون موافقة · Discount
 *  limit», the ceiling under which that role may discount without an
 *  approval. Until it is built and the screen is design-reviewed, a header
 *  naming SettingsRoles would claim a port that has not happened, and
 *  PORTED.json correctly does not list this screen. The alias pair in
 *  app/scripts/{check-design-coverage,build-registry}.mjs is what lets the
 *  gate name that one owed region instead of reporting no registry entry. */
import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ROLES, PERMS, FIELD_RULES } from '@/data/rbac'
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

export function RolesPermissions() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [selectedRoleId, setSelectedRoleId] = useState<string>('advisor')

  const selectedRole = useMemo(
    () => ROLES.find((r) => r.id === selectedRoleId) ?? ROLES[0],
    [selectedRoleId],
  )

  const grantOf = (mod: string) => (PERMS[mod]?.[selectedRoleId] ?? '')

  const visibleCount = MODULES.filter(([mod]) => grantOf(mod).includes('v')).length

  const hiddenFields = useMemo(
    () =>
      FIELD_RULES.filter((f) => f.hidden.includes(selectedRoleId)).map((f) =>
        rtl ? f.ar : f.field,
      ),
    [selectedRoleId, rtl],
  )

  const scopeLabel = SCOPE_LABELS[selectedRole.scope]
  const stats = [
    {
      label: t('Role'),
      value: rtl ? selectedRole.ar : selectedRole.label,
      color: 'var(--text-heading)',
    },
    {
      label: t('Data scope'),
      value: scopeLabel ? (rtl ? scopeLabel[1] : scopeLabel[0]) : '—',
      color: 'var(--salis-blue)',
    },
    {
      label: t('Approval limit'),
      value:
        selectedRole.limit === null
          ? t('Unlimited')
          : selectedRole.limit === 0
            ? t('No approval rights')
            : `${selectedRole.limit.toLocaleString('en-US')} SAR`,
      color: selectedRole.limit === 0 ? 'var(--text-muted)' : 'var(--salis-bright-ink)',
    },
    {
      label: t('Modules visible'),
      value: `${visibleCount} / ${MODULES.length}`,
      color: 'var(--text-heading)',
    },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Roles & Permissions" titleEn="Roles & Permissions" subtitle="Administration" />

      {/* The tenant's own policy first, then the shipped matrix it modifies.
          A reader who wants to know what somebody can do has to see the
          switch before the table, or the table reads as the whole answer. */}
      <AccessPolicyPanel />

      {/* OC-06. Beside the access policy rather than on Security-Settings,
          which every role may open and which only reads: this is an editable
          authorization control, so it belongs behind the same static `admin`
          gate the policy above sits behind. */}
      <AdminIpAllowlistPanel />

      <div className="flex flex-col gap-2.5">
        <p className="font-action text-[11px] font-bold uppercase tracking-[.05em] text-muted">
          {t('Select a role')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {ROLES.map((role) => {
            const active = role.id === selectedRoleId
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={
                  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 font-action text-xs font-semibold transition-all ' +
                  (active
                    ? 'border-none bg-salis-gradient text-white'
                    : 'border border-border bg-card text-body')
                }
              >
                <Icon name={role.icon} size={13} />
                {rtl ? role.ar : role.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="rounded-xl p-3.5">
            <p className="font-action text-[10.5px] font-bold uppercase tracking-[.05em] text-muted">
              {s.label}
            </p>
            <p
              className="mt-1 font-display text-[17px] font-extrabold tabular-nums"
              style={{ color: s.color }}
            >
              {s.value}
            </p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden rounded-xl p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-0 border-b border-solid border-border p-4">
          <div>
            <p className="font-display text-[15px] font-bold text-heading">
              {t('Permission Matrix')}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {rtl ? selectedRole.ar : selectedRole.label} &middot; {visibleCount}{' '}
              {t('of')} {MODULES.length} {t('modules')}
            </p>
          </div>
        </div>

        {isMobile ? (
          <div className="divide-y divide-border">
            {MODULES.map(([mod, label]) => {
              const grants = grantOf(mod)
              return (
                <div key={mod} className="px-4 py-3">
                  <MobileCardHeader
                    leading={
                      <span className="text-[13px] font-semibold text-heading">
                        {t(label)}
                      </span>
                    }
                    trailing={
                      grants.length > 0 ? (
                        <span className="font-mono text-xs font-bold text-salis-blue">
                          {grants.toUpperCase()}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">{t('None')}</span>
                      )
                    }
                  />
                  <MobileCardRow
                    label={t('Permissions')}
                    value={
                      <div className="flex flex-wrap gap-1">
                        {ACTIONS.map(([action]) => {
                          const on = grants.includes(action)
                          return (
                            <span
                              key={action}
                              className={
                                'inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold ' +
                                (on
                                  ? 'bg-salis-gradient text-white'
                                  : 'border border-border bg-inset text-transparent')
                              }
                            >
                              {on ? action.toUpperCase() : '·'}
                            </span>
                          )
                        })}
                      </div>
                    }
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse">
              <thead>
                <tr className="bg-inset">
                  <th className="px-4 py-2.5 text-start font-action text-[10.5px] font-bold uppercase tracking-[.05em] text-muted">
                    {t('Module')}
                  </th>
                  {ACTIONS.map(([, label]) => (
                    <th
                      key={label}
                      className="whitespace-nowrap px-1.5 py-2.5 text-center font-action text-[10.5px] font-bold uppercase tracking-[.03em] text-muted"
                    >
                      {t(label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODULES.map(([mod, label]) => {
                  const grants = grantOf(mod)
                  return (
                    <tr
                      key={mod}
                      className="border-0 border-t border-solid border-border"
                    >
                      <td className="whitespace-nowrap px-4 py-2 text-[12.5px] font-semibold text-heading">
                        {t(label)}
                      </td>
                      {ACTIONS.map(([action]) => {
                        const on = grants.includes(action)
                        return (
                          <td key={action} className="px-1.5 py-1.5 text-center">
                            <span
                              className={
                                'inline-flex h-6 w-6 items-center justify-center rounded-md transition-all ' +
                                (on
                                  ? 'bg-salis-gradient text-white'
                                  : 'border border-border bg-inset text-transparent')
                              }
                            >
                              {on && <Icon name="Check" size={11} strokeWidth={3} />}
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
        )}
      </Card>

      <Card className="rounded-xl p-4">
        <div className="mb-2.5 flex items-center gap-2">
          <span className="flex rounded-lg bg-salis-orange/[.12] p-1.5 text-salis-orange-ink">
            <Icon name="EyeOff" size={14} />
          </span>
          <p className="font-display text-sm font-bold text-heading">
            {t('Fields hidden from this role')}
          </p>
        </div>
        {hiddenFields.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {hiddenFields.map((field) => (
              <Badge
                key={field}
                background="var(--tint-orange)"
                color="var(--salis-orange)"
              >
                {field}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-[12.5px] text-muted">
            {t('This role can see every field.')}
          </p>
        )}
      </Card>
    </div>
  )
}
