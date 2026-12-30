/** The editable permission matrix (CAP-PLATFORM).
 *
 *  The matrix on the Roles & Permissions screen used to be a read-only
 *  picture of the shipped table, with a «not available» note where the
 *  editor should have been: "Permissions are fixed in the shipped matrix.
 *  Changing them per workshop is not available." That was true of the *client*
 *  only — the server has carried `GET /admin/rbac-matrix` and its
 *  `POST`/`PATCH`/`DELETE` cell editor since BLK-013 pack Q, and the
 *  `rbac_matrix` table is what every other authorization decision reads.
 *  The screen was the missing half.
 *
 *  **The gate is static, and stays static.** `admin:v/c/e/d` are read from
 *  the shipped `PERMS`, not from the tenant's effective matrix, because this
 *  screen administers access itself: the server refuses to let an edited
 *  grant buy the authority to edit grants (`requireStaticPermission`,
 *  `server/src/security/permissions.ts`). A lockout is the other half of
 *  that reason — a tenant that switches to the `assigned` access model has,
 *  at that instant, assigned nobody anything, so an editor gated on the
 *  effective matrix would vanish for the administrator who just flipped the
 *  switch.
 *
 *  **The owner keeps its edit grant.** A save that would take `e` on
 *  `admin` away from the `owner` role is refused here, before it reaches
 *  the server, with the reason on screen. The server would accept it — the
 *  static gate is what keeps the owner able to undo it — but the effective
 *  matrix would lose the owner's administration edit grant, and the screen
 *  that made the change should not be the one that lets it happen.
 *
 *  **It shows the server's answer.** In a live build the rows come from
 *  `GET /admin/rbac-matrix` (the effective matrix: the shipped table with
 *  this organization's own cells laid over it), never from a local guess.
 *  Until that returns, the panel says it is loading; when it fails, the
 *  failure is the state. A fixture build has no server, so it shows the
 *  shipped table read-only and says that is what it is.
 *
 *  **A module the platform keeps is shown, not offered.** The contract lists
 *  the modules an organization may not override
 *  (`RBAC_MODULES_NOT_OVERRIDABLE`). Their row stays, because this screen
 *  answers "who can do what", but it is read-only and says so: the server
 *  refuses the write, and one refused cell stops the rest of a save.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { isLive, RepositoryError } from '@/data/repository'
import { PERMS, ROLES, can as staticCan } from '@/data/rbac'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { RBAC_MODULES_NOT_OVERRIDABLE } from '@contract/rbac-matrix'
import {
  actionFailureMessage,
  createRbacCell,
  deleteRbacCell,
  getRbacMatrix,
  updateRbacCell,
  type RbacMatrix,
} from './api'

/** Human labels for the enforced modules. This is a naming table, not the list
 *  of what exists: the list comes from `PERMS` below.
 *
 *  It used to be both, as a hand-written array of 21 entries — and the matrix
 *  enforces 32. So this screen, whose whole job is to answer "who can do
 *  what", silently omitted eleven modules including `superadmin`,
 *  `approvals`, `insurance` and all four portals. Nothing said the view was
 *  partial, so an administrator auditing a role saw an answer that looked
 *  complete and was not — the same failure mode as the action-letter
 *  documentation that once read `x` as delete.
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
  /* Expenses have a module of their own since FI11: recording an operating
   * expense is not ledger authority, so the two can diverge. The label is
   * "Expenses", which the Arabic dictionary already carries. */
  expenses: 'Expenses',
  kiosk: 'Kiosk',
  aiadmin: 'AI Administration',
  execreports: 'Executive Reports',
  superadmin: 'Super Admin',
  portalcustomer: 'Customer Portal',
  portalsupplier: 'Supplier Portal',
  portaltech: 'Technician Portal',
  portalprocure: 'Procurement Portal',
  portalfleet: 'Fleet Portal',
  portalinsurer: 'Insurer Portal',
  compliance: 'Compliance',
  quality: 'Quality',
  safety: 'Safety',
  /* ── BLK-013 pack T: time & attendance ── */
  timeclock: 'Time Clock',
  /* ── end ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  performance: 'Performance Reviews',
  /* ── end ── */
  /* ── OC-07: support impersonation ── */
  impersonation: 'Support Impersonation',
  /* ── end ── */
  receiving: 'Goods Receiving',
  signonbehalf: 'Sign for the Customer',
}

/** Every module the matrix enforces, in the curated reading order above, with
 *  anything the labels do not yet name appended rather than dropped. Derived
 *  from `PERMS`, so a module added to the enum shows up here on its own. */
export const MODULES: readonly [string, string][] = (() => {
  const enforced = Object.keys(PERMS)
  const ordered = Object.keys(MODULE_LABELS).filter((id) => enforced.includes(id))
  const unnamed = enforced.filter((id) => !(id in MODULE_LABELS))
  return [...ordered, ...unnamed].map((id) => [id, MODULE_LABELS[id] ?? id] as [string, string])
})()

/** Whether an organization may change this module's cells. The contract names
 *  the ones it may not, and the server refuses a write to them. */
export function isOverridable(module: string): boolean {
  return !(module in RBAC_MODULES_NOT_OVERRIDABLE)
}

/** The six letters the matrix grants, in the order the matrix documents them. */
const ACTIONS: readonly [string, string][] = [
  ['v', 'View'],
  ['c', 'Create'],
  ['e', 'Edit'],
  ['d', 'Delete'],
  ['a', 'Approve'],
  ['x', 'Export'],
]

/** The module whose letters decide who administers access. Losing `e` on it
 *  is what the owner-lockout refusal below is about. */
const ADMIN_MODULE = 'admin'
/** The role that owns the tenant. */
const OWNER_ROLE = 'owner'

/** Does this change take the owner's edit grant on Administration away?
 *
 *  The check is about the *effective* matrix: the owner's `admin` cell
 *  currently carries `e`, and the change would take it away. The server's
 *  static gate means the owner can still open this screen afterwards, so this
 *  is a guard on the tenant's own effective access rather than on the editor
 *  itself — which is exactly why it belongs in the screen that makes the
 *  change. */
export function takesOwnerEditGrant(module: string, role: string, current: string, next: string): boolean {
  return module === ADMIN_MODULE && role === OWNER_ROLE && current.includes('e') && !next.includes('e')
}

/** Add or remove one letter, keeping the letters in the documented order so
 *  two rows that mean the same thing read the same way. */
function toggleLetter(actions: string, letter: string): string {
  const next = actions.includes(letter) ? actions.replace(letter, '') : `${actions}${letter}`
  return ACTIONS.map(([code]) => code)
    .filter((code) => next.includes(code))
    .join('')
}

export function PermissionMatrixEditor({ roleId }: { roleId: string }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { role } = useSession()

  /* Static authority, not the effective matrix — the same rule the server's
   * routes use, and for the same reason (see this file's header). */
  const mayRead = staticCan('admin', 'v', role)
  const mayEdit = staticCan('admin', 'e', role)
  const mayReset = staticCan('admin', 'd', role)

  const [matrix, setMatrix] = useState<RbacMatrix | null>(null)
  const [loading, setLoading] = useState(isLive && mayRead)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  /* The pending edits: module → the letters that cell would have. Only the
   * modules the reader touched are here, so "Save" never writes a cell
   * nobody changed. */
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [refusal, setRefusal] = useState<string | null>(null)

  /* The draft is keyed by module alone, so it belongs to one role: when the
   * reader selects another role, pending edits must not follow them there, or
   * "Save" would write them to the role now shown. Adjusted during render so
   * the stale draft never draws, not even for one frame. */
  const [draftRole, setDraftRole] = useState(roleId)
  if (draftRole !== roleId) {
    setDraftRole(roleId)
    setDraft({})
    setRefusal(null)
  }

  const reload = useCallback(async () => {
    if (!isLive || !mayRead) return
    setLoading(true)
    setError(null)
    try {
      setMatrix(await getRbacMatrix())
    } catch (cause) {
      setError(actionFailureMessage(cause, t('Could not load the permission matrix')))
    } finally {
      setLoading(false)
    }
  }, [mayRead, t])

  useEffect(() => {
    void reload()
  }, [reload])

  /** What the cell holds now: the server's effective matrix when it has
   *  answered, the shipped table otherwise. */
  const effective = useCallback(
    (module: string): string => {
      if (matrix) return matrix[module]?.[roleId] ?? ''
      return PERMS[module]?.[roleId] ?? ''
    },
    [matrix, roleId],
  )

  /** What the cell would hold with the pending edits applied. */
  const shown = useCallback(
    (module: string): string => (draft[module] === undefined ? effective(module) : draft[module]!),
    [draft, effective],
  )

  /** The shipped letters for this cell — what "the default" means. */
  const shipped = useCallback((module: string): string => PERMS[module]?.[roleId] ?? '', [roleId])

  const changed = useMemo(() => Object.keys(draft), [draft])

  const roleName = rtl
    ? (ROLES.find((r) => r.id === roleId)?.ar ?? roleId)
    : (ROLES.find((r) => r.id === roleId)?.label ?? roleId)
  const visibleCount = MODULES.filter(([mod]) => shown(mod).includes('v')).length

  /* One cell, saved. `PATCH` when the organization already has a cell for
   * this module and role, `POST` when it has none — the server answers 404
   * for the first and 409 for the second, and the matrix it returns does not
   * say which rows exist, so the answer is the only way to tell. */
  async function saveCell(module: string, actions: string) {
    try {
      await updateRbacCell(module, roleId, actions)
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.status === 404) {
        await createRbacCell({ module, role: roleId, actions })
        return
      }
      throw cause
    }
  }

  async function save() {
    setSaving(true)
    setRefusal(null)
    try {
      for (const module of changed) {
        const next = draft[module]!
        if (takesOwnerEditGrant(module, roleId, effective(module), next)) {
          /* Refused here, before the server is asked: the tenant's effective
           * matrix must not lose the owner's administration edit grant. */
          setRefusal(
            t('The owner keeps its edit grant on Administration. Removing it would lock the owner out of this screen.'),
          )
          return
        }
        await saveCell(module, next)
      }
      setDraft({})
      await reload()
      toast.show({ title: t('Permissions saved') })
    } catch (cause) {
      toast.show({
        title: t('Not saved'),
        description: actionFailureMessage(cause, t('The permissions were not changed.')),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  async function resetCell(module: string) {
    setSaving(true)
    setRefusal(null)
    try {
      await deleteRbacCell(module, roleId)
      setDraft((current) => {
        const next = { ...current }
        delete next[module]
        return next
      })
      await reload()
      toast.show({ title: t('Permissions reset') })
    } catch (cause) {
      /* A cell that is already the default answers 404 — there is nothing to
       * undo, which is the state the reader asked for. */
      if (!(cause instanceof RepositoryError && cause.status === 404)) {
        toast.show({
          title: t('Not saved'),
          description: actionFailureMessage(cause, t('The permissions were not changed.')),
          error: true,
        })
      }
    } finally {
      setSaving(false)
    }
  }

  function toggle(module: string, letter: string) {
    setRefusal(null)
    setDraft((current) => ({ ...current, [module]: toggleLetter(shown(module), letter) }))
  }

  /* The client's half of `admin:v`. Hiding is all this does — the writes are
   * the server's to refuse, and it does. */
  if (!mayRead) return null

  const live = isLive
  const editable = live && mayEdit
  const resettable = live && mayReset

  return (
    <div className="flex flex-col gap-3">
      {live && loading ? <Loading label={t('Loading the permission matrix…')} /> : null}
      {live && error ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="m-0 text-[13px] text-salis-orange">
            {error}
          </p>
          <Button variant="outline" onClick={() => void reload()}>
            {t('Try again')}
          </Button>
        </div>
      ) : null}

      {live && (loading || error) ? null : (
        <>
          <p className="m-0 text-xs text-muted">
            {roleName} · {visibleCount} {t('of')} {MODULES.length} {t('modules')}
          </p>
          <ScrollRegion label="Permission Matrix">
            <table className="w-full min-w-[420px] border-collapse text-[13px]">
              <thead>
                <tr>
                  <th scope="col" className="py-2 text-start font-semibold text-body">
                    {t('Module')}
                  </th>
                  {ACTIONS.map(([, label]) => (
                    <th
                      key={label}
                      scope="col"
                      className="whitespace-nowrap px-1 py-2 text-center font-semibold text-body"
                    >
                      {t(label)}
                    </th>
                  ))}
                  {resettable ? <th scope="col" className="px-1 py-2" /> : null}
                </tr>
              </thead>
              <tbody>
                {MODULES.map(([mod, label]) => {
                  const grants = shown(mod)
                  const isDefault = effective(mod) === shipped(mod)
                  const overridable = isOverridable(mod)
                  return (
                    <tr key={mod}>
                      <th
                        scope="row"
                        className="border-0 border-t border-solid border-border py-1.5 text-start font-semibold text-heading"
                      >
                        {t(label)}
                        {editable && !overridable ? (
                          <span className="block text-[12px] font-normal leading-[1.5] text-muted">
                            {t('Read-only — this permission is set by the platform.')}
                          </span>
                        ) : null}
                      </th>
                      {ACTIONS.map(([action, actionLabel]) => {
                        const on = grants.includes(action)
                        if (!editable || !overridable) {
                          return (
                            <td
                              key={action}
                              className="border-0 border-t border-solid border-border p-1 text-center"
                            >
                              <span
                                role="img"
                                aria-label={on ? t('Allowed') : t('Not allowed')}
                                className={
                                  'inline-flex h-6 w-6 items-center justify-center rounded-md ' +
                                  (on
                                    ? 'bg-salis-blue text-white'
                                    : 'border border-border bg-inset text-transparent')
                                }
                              >
                                {on ? <Icon name="Check" size={13} strokeWidth={3} /> : null}
                              </span>
                            </td>
                          )
                        }
                        return (
                          <td
                            key={action}
                            className="border-0 border-t border-solid border-border p-1 text-center"
                          >
                            <button
                              type="button"
                              aria-pressed={on}
                              aria-label={`${t(actionLabel)}: ${on ? t('Allowed') : t('Not allowed')} — ${t(label)}`}
                              onClick={() => toggle(mod, action)}
                              className={
                                'inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md ' +
                                (on
                                  ? 'bg-salis-blue text-white'
                                  : 'border border-border bg-inset text-transparent')
                              }
                            >
                              {on ? <Icon name="Check" size={13} strokeWidth={3} /> : null}
                            </button>
                          </td>
                        )
                      })}
                      {resettable ? (
                        <td className="border-0 border-t border-solid border-border p-1 text-center">
                          {isDefault ? null : (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={saving}
                              onClick={() => void resetCell(mod)}
                              aria-label={`${t('Reset to default')} — ${t(label)}`}
                            >
                              {t('Reset')}
                            </Button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </ScrollRegion>

          {refusal ? (
            <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
              {refusal}
            </p>
          ) : null}

          {editable ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => void save()} disabled={saving || changed.length === 0}>
                <Icon name="Check" size={14} />
                {t('Save Changes')}
              </Button>
              {changed.length > 0 ? (
                <span className="text-[12px] text-muted">{t('Unsaved changes')}</span>
              ) : null}
            </div>
          ) : null}

          {live ? null : (
            <p className="m-0 flex items-start gap-2 text-[12px] leading-[1.6] text-muted">
              <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
              {t(
                'This build has no API configured, so the matrix shown is the shipped one and cannot be changed.',
              )}
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** A grant for a module a role has no override for yet.
 *
 *  The board drew a «New role» button and the screen said roles are defined
 *  by the system — which is true: the role list is the shipped set, and the
 *  server's editor writes a *cell* (module, role, letters), not a role. So
 *  the honest version of that button is a grant: pick a module and a role and
 *  say what it may do. It is the `POST` half of the server's editor, and the
 *  one thing here that can be wrong twice over — hence the same owner-lockout
 *  refusal the editor applies. */
export function NewPermissionGrant() {
  const { t } = usePreferences()
  const toast = useToast()
  const { role } = useSession()

  const mayCreate = staticCan('admin', 'c', role)
  const mayRead = staticCan('admin', 'v', role)

  const [module, setModule] = useState<string>(MODULES[0]?.[0] ?? 'dashboard')
  const [target, setTarget] = useState<string>('manager')
  const [actions, setActions] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  if (!isLive || !mayRead || !mayCreate) return null

  async function add() {
    const current = PERMS[module]?.[target] ?? ''
    if (takesOwnerEditGrant(module, target, current, actions)) {
      setRefusal(
        t('The owner keeps its edit grant on Administration. Removing it would lock the owner out of this screen.'),
      )
      return
    }
    setBusy(true)
    setRefusal(null)
    try {
      await createRbacCell({ module, role: target, actions })
      setActions('')
      toast.show({ title: t('Grant saved') })
    } catch (cause) {
      toast.show({
        title: t('Not saved'),
        description: actionFailureMessage(cause, t('The grant was not saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="m-0 text-[12px] leading-[1.6] text-muted">
        {t('Grant a module to a role. The roles themselves are defined by the system.')}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[12px] text-muted">
          {t('Module')}
          <select
            value={module}
            onChange={(event) => setModule(event.target.value)}
            className="h-10 rounded border border-border bg-card px-2 font-action text-[13px] text-heading"
          >
            {MODULES.filter(([id]) => isOverridable(id)).map(([id, label]) => (
              <option key={id} value={id}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] text-muted">
          {t('Role')}
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="h-10 rounded border border-border bg-card px-2 font-action text-[13px] text-heading"
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] text-muted">{t('Actions')}</span>
        {ACTIONS.map(([letter, label]) => (
          <button
            key={letter}
            type="button"
            aria-pressed={actions.includes(letter)}
            onClick={() => setActions((current) => toggleLetter(current, letter))}
            className={
              actions.includes(letter)
                ? 'cursor-pointer rounded-full border-none bg-salis-gradient px-2.5 py-1 font-action text-[12px] font-semibold text-white'
                : 'cursor-pointer rounded-full border border-border bg-card px-2.5 py-1 font-action text-[12px] text-body'
            }
          >
            {t(label)}
          </button>
        ))}
      </div>
      {refusal ? (
        <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
          {refusal}
        </p>
      ) : null}
      <div className="flex">
        <Button onClick={() => void add()} disabled={busy}>
          {t('Add grant')}
        </Button>
      </div>
    </div>
  )
}
