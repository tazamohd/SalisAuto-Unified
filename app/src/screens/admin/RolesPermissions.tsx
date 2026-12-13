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
import { ROLES, FIELD_RULES } from '@/data/rbac'
import { listStaff } from './api'
import { AccessPolicyPanel } from './AccessPolicyPanel'
import { AdminIpAllowlistPanel } from './AdminIpAllowlistPanel'
import { NewPermissionGrant, PermissionMatrixEditor } from './PermissionMatrixEditor'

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
 *  What is real: the matrix — the shipped table the server enforces,
 *  overlaid with this organization's own cells and **editable from here**
 *  (`PermissionMatrixEditor.tsx`), the role's approval ceiling, its data
 *  scope, the fields hidden from it, and the live staff count per role. What
 *  the board draws and nothing backs, so it is a «not available yet» note
 *  rather than a control that saves nothing: a discount-percentage limit (the
 *  ceiling is an amount in SAR, not a percentage) and the suggestion note.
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

  /* The matrix, editable. The server has carried this editor since BLK-013
   * pack Q; the screen was the missing half, and the «not available» note
   * under it said so. The gate is static (`admin:v/c/e/d`), the same rule
   * the server's routes use, and the owner keeps its edit grant on
   * Administration — see `PermissionMatrixEditor.tsx`. */
  const permissions = (
    <section className={card}>
      <h2 className="m-0 text-base font-bold text-heading">{t('Permission Matrix')}</h2>
      <PermissionMatrixEditor roleId={selectedRoleId} />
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
      {/* The board drew a «New role» button. Roles are the shipped set and
          cannot be created, but a role's *grants* can — the server's editor
          writes a module/role cell. So the honest control is a grant. */}
      <NewPermissionGrant />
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
