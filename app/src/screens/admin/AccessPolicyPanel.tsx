import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import { PERMS, can as staticCan, isRoleId, roleMeta } from '@/data/rbac'
import { RBAC_MODULES_NOT_OVERRIDABLE } from '@contract/rbac-matrix'
import {
  actionFailureMessage,
  deleteUserAccessGrant,
  getAccessPolicy,
  listStaff,
  listUserAccessGrants,
  putUserAccessGrant,
  setAccessPolicy,
  type AccessModel,
  type AccessPolicy,
  type BranchConfinement,
  type StaffUser,
  type UserAccessGrant,
} from './api'

/** The tenant's access policy, and the per-user grants it governs.
 *
 *  Two switches and a table, sitting above the matrix viewer in
 *  `RolesPermissions` because this is where an administrator looks for "who
 *  can do what" and these are the controls that answer it per *person* rather
 *  than per role.
 *
 *  **It shows the server's answer, never a guess.** The panel loads
 *  `GET /admin/access-policy`; until that returns it says it is loading rather
 *  than rendering the defaults, because a screen that shows `role`/`off` while
 *  the tenant is actually running `assigned`/`all` is worse than one that shows
 *  nothing. The same goes for a failed load: the error is the state.
 *
 *  **On the fixture build it renders disabled, and says why.** There is no
 *  server to read a policy from or write one to, and a switch that silently
 *  changed nothing would be the fake-completion this repository's gates exist
 *  to catch. Same treatment `UsersTeams` gives its staff list and
 *  `DashboardWidgets` gives its toggles.
 *
 *  **Permission is the server's to decide.** `manager` holds `admin:v` and can
 *  read this; the writes answer 403 for them. The panel surfaces the server's
 *  own message rather than hiding controls on a rule the client would be
 *  guessing at — the pattern `screens/admin/api.ts` documents for
 *  `POST /admin/staff`.
 *
 *  **Only role-based access is active** (2026-11-07). The server reports which
 *  models a tenant may choose (`activeAccessModels`); the panel renders the
 *  others as disabled cards that say so, and while no active model would
 *  honour a per-user grant it hides the grant editor — a form that saved rows
 *  the server ignores would be the fake completion this repository's gates
 *  exist to catch. Existing grants stay listed and can still be withdrawn,
 *  because a stored record an administrator cannot see is worse than one they
 *  can see is inert.
 */

const MODEL_COPY: Record<AccessModel, { title: string; blurb: string }> = {
  role: {
    title: 'Role only',
    blurb: 'Per-user grants are stored and ignored. Everyone with a role gets exactly that role.',
  },
  role_user: {
    title: 'Role, edited per user',
    blurb: 'The role is the baseline; a grant widens or narrows it for one person. An empty grant is a revocation.',
  },
  assigned: {
    title: 'Assigned only',
    blurb: 'Grants are the whole entitlement. A module nobody assigned is denied, however generous the role.',
  },
}

const CONFINEMENT_COPY: Record<BranchConfinement, { title: string; blurb: string }> = {
  off: {
    title: 'Off',
    blurb: 'Organization-wide roles see every branch. This is what ships.',
  },
  staff: {
    title: 'Staff only',
    blurb: 'Every organization-wide role is held to its own branch, except the owner.',
  },
  all: {
    title: 'Everyone',
    blurb: 'The owner is held to their branch too. The platform console is never confined.',
  },
}

/** The modules a grant may name: every enforced one, less those the contract
 *  says an organization may not override. The server refuses a grant on them. */
const MODULES = Object.keys(PERMS)
  .filter((module) => !(module in RBAC_MODULES_NOT_OVERRIDABLE))
  .sort()

/** The grant alphabet, in the order the matrix documents it. */
const ACTION_LETTERS: readonly [string, string][] = [
  ['v', 'View'],
  ['c', 'Create'],
  ['e', 'Edit'],
  ['d', 'Delete'],
  ['a', 'Approve'],
  ['x', 'Export'],
]

export function AccessPolicyPanel() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { role } = useSession()

  /* Static authority, not the effective matrix — the same rule the server's
   * routes use, and here it is a lockout guard rather than an escalation one:
   * a tenant that has just switched to `assigned` has assigned nobody
   * anything, so a panel gated on effective grants would vanish for the
   * administrator who flipped the switch. The server still re-checks and
   * refuses anyone the shipped table does not call an administrator.
   *
   * Read before the fetch, not after it: an effect runs before any early
   * return can stop it, so a role without `admin:v` would otherwise spend a
   * request on a 403 it was never going to be shown. */
  const mayRead = staticCan('admin', 'v', role)

  const [policy, setPolicy] = useState<AccessPolicy | null>(null)
  const [configured, setConfigured] = useState(false)
  const [activeModels, setActiveModels] = useState<AccessModel[]>([])
  const [grants, setGrants] = useState<UserAccessGrant[]>([])
  const [staff, setStaff] = useState<StaffUser[]>([])
  const [loading, setLoading] = useState(isLive && mayRead)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [draftUser, setDraftUser] = useState('')
  const [draftModule, setDraftModule] = useState(MODULES[0] ?? 'dashboard')
  const [draftActions, setDraftActions] = useState('')
  const [draftReason, setDraftReason] = useState('')

  const reload = useCallback(() => {
    if (!isLive || !mayRead) return
    setLoading(true)
    setError(null)
    Promise.all([getAccessPolicy(), listUserAccessGrants(), listStaff().catch(() => [])])
      .then(([policyResult, grantRows, staffRows]) => {
        setPolicy(policyResult.policy)
        setConfigured(policyResult.configured)
        setActiveModels(policyResult.activeAccessModels)
        setGrants(grantRows)
        setStaff(staffRows)
      })
      .catch((cause) => setError(actionFailureMessage(cause, 'Could not load the access policy.')))
      .finally(() => setLoading(false))
  }, [mayRead])

  useEffect(reload, [reload])

  const staffById = useMemo(() => {
    const map = new Map<string, StaffUser>()
    for (const person of staff) map.set(person.id, person)
    return map
  }, [staff])

  /* The client's half of `admin:v`. Hiding is all this does — the writes are
   * the server's to refuse, and it does. */
  if (!mayRead) return null

  const isActive = (model: AccessModel) => activeModels.includes(model)
  /* Whether any model a tenant may choose reads per-user grants. While none
   * does, the grant editor is hidden rather than offered. */
  const grantsInForce = activeModels.some((model) => model !== 'role')

  async function change(patch: Partial<AccessPolicy>) {
    setBusy(true)
    try {
      const result = await setAccessPolicy(patch)
      setPolicy(result.policy)
      setConfigured(result.configured)
      setActiveModels(result.activeAccessModels)
      toast.show({ title: t('Access policy updated') })
    } catch (cause) {
      toast.show({
        title: t('Not saved'),
        description: actionFailureMessage(cause, 'The access policy was not changed.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function addGrant() {
    if (!draftUser) {
      toast.show({ title: t('Pick a person first'), error: true })
      return
    }
    setBusy(true)
    try {
      await putUserAccessGrant({
        userId: draftUser,
        module: draftModule,
        actions: draftActions,
        reason: draftReason || undefined,
      })
      setDraftActions('')
      setDraftReason('')
      setGrants(await listUserAccessGrants())
      toast.show({ title: t('Grant saved') })
    } catch (cause) {
      toast.show({
        title: t('Not saved'),
        description: actionFailureMessage(cause, 'The grant was not saved.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  async function withdraw(id: string) {
    setBusy(true)
    try {
      await deleteUserAccessGrant(id)
      setGrants(await listUserAccessGrants())
      toast.show({ title: t('Grant withdrawn') })
    } catch (cause) {
      toast.show({
        title: t('Not withdrawn'),
        description: actionFailureMessage(cause, 'The grant was not withdrawn.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  function toggleLetter(letter: string) {
    setDraftActions((current) =>
      current.includes(letter)
        ? current.replace(letter, '')
        : ACTION_LETTERS.map(([l]) => l)
            .filter((l) => current.includes(l) || l === letter)
            .join(''),
    )
  }

  if (!isLive) {
    return (
      <Card className="flex flex-col gap-2 p-5">
        <div className="flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
            <Icon name="UserCog" size={16} />
          </span>
          <h2 className="font-display text-base font-bold text-heading">{t('Access policy')}</h2>
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Needs the API')}</Badge>
        </div>
        <p className="text-[13px] leading-[1.6] text-muted">
          {t(
            'The access model and per-user grants are stored by the server. This build has no API configured, so there is nothing to read and nothing a change here could save.',
          )}
        </p>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="UserCog" size={16} />
        </span>
        <h2 className="font-display text-base font-bold text-heading">{t('Access policy')}</h2>
        {!loading && !error && (
          <Badge
            background={configured ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
            color={configured ? 'var(--salis-blue)' : 'var(--text-muted)'}
          >
            {configured ? t('Set by this organization') : t('Running the shipped defaults')}
          </Badge>
        )}
      </div>

      {loading ? (
        <Loading label={t('Loading the access policy…')} />
      ) : error ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-[13px] text-salis-orange">
            {error}
          </p>
          <Button variant="outline" onClick={reload}>
            {t('Try again')}
          </Button>
        </div>
      ) : policy ? (
        <>
          <fieldset className="flex flex-col gap-2 border-none p-0">
            <legend className="font-action text-[11px] font-bold uppercase tracking-[.05em] text-muted">
              {t('How access is decided')}
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(MODEL_COPY) as AccessModel[]).map((model) => (
                <OptionCard
                  key={model}
                  selected={policy.accessModel === model}
                  disabled={busy || !isActive(model)}
                  inactiveLabel={isActive(model) ? null : t('Not active')}
                  title={t(MODEL_COPY[model].title)}
                  blurb={
                    isActive(model)
                      ? t(MODEL_COPY[model].blurb)
                      : t('Not available in this release. Only role-based access is active.')
                  }
                  onSelect={() => void change({ accessModel: model })}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2 border-none p-0">
            <legend className="font-action text-[11px] font-bold uppercase tracking-[.05em] text-muted">
              {t('Branch confinement')}
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(CONFINEMENT_COPY) as BranchConfinement[]).map((value) => (
                <OptionCard
                  key={value}
                  selected={policy.branchConfinement === value}
                  disabled={busy}
                  title={t(CONFINEMENT_COPY[value].title)}
                  blurb={t(CONFINEMENT_COPY[value].blurb)}
                  onSelect={() => void change({ branchConfinement: value })}
                />
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="font-display text-[14px] font-bold text-heading">
                {t('Per-user grants')}
              </h3>
              <p className="text-[12px] text-muted">
                {!grantsInForce
                  ? t('Stored only. Grants are not read while only role-based access is active.')
                  : policy.accessModel === 'role'
                    ? t('Stored, and ignored while the model is Role only.')
                    : t('In force. A grant decides this person’s access on that module.')}
              </p>
            </div>

            {grants.length === 0 ? (
              <p className="text-[13px] text-muted">{t('No per-user grants yet.')}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {grants.map((grant) => (
                  <li
                    key={grant.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-inset px-3 py-2"
                  >
                    <span className="text-[13px] font-semibold text-heading">
                      {grant.userName ?? staffById.get(grant.userId)?.name ?? grant.userId}
                    </span>
                    {grant.userRole && (
                      <Badge background="var(--tint-neutral)" color="var(--text-muted)">
                        {grant.userRole}
                      </Badge>
                    )}
                    <span className="font-mono text-[12px] text-body">{grant.module}</span>
                    <span className="font-mono text-[12px] font-bold text-salis-blue">
                      {grant.actions === '' ? t('denied') : grant.actions}
                    </span>
                    {grant.reason && (
                      <span className="min-w-0 flex-1 truncate text-[12px] text-muted">
                        {grant.reason}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void withdraw(grant.id)}
                      aria-label={`${t('Withdraw')} ${grant.module}`}
                    >
                      {t('Withdraw')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {!grantsInForce ? (
              <p className="flex items-start gap-2 rounded-lg border border-border bg-inset px-3 py-2 text-[12px] leading-[1.6] text-muted">
                <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
                {t('New grants cannot be added while only role-based access is active. Existing grants stay listed and can be withdrawn.')}
              </p>
            ) : (
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <p className="font-action text-[11px] font-bold uppercase tracking-[.05em] text-muted">
                {t('Add or change a grant')}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[12px] text-muted">
                  {t('Person')}
                  <select
                    value={draftUser}
                    onChange={(event) => setDraftUser(event.target.value)}
                    className="h-10 rounded border border-border bg-card px-2 font-action text-[13px] text-heading"
                  >
                    <option value="">{t('Select a person')}</option>
                    {staff.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} · {isRoleId(person.role) ? (rtl ? roleMeta(person.role).ar : roleMeta(person.role).label) : person.role}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-muted">
                  {t('Module')}
                  <select
                    value={draftModule}
                    onChange={(event) => setDraftModule(event.target.value)}
                    className="h-10 rounded border border-border bg-card px-2 font-action text-[13px] text-heading"
                  >
                    {MODULES.map((module) => (
                      <option key={module} value={module}>
                        {module}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-muted">{t('Actions')}</span>
                {ACTION_LETTERS.map(([letter, label]) => (
                  <button
                    key={letter}
                    type="button"
                    aria-pressed={draftActions.includes(letter)}
                    onClick={() => toggleLetter(letter)}
                    className={
                      draftActions.includes(letter)
                        ? 'cursor-pointer rounded-full border-none bg-salis-gradient px-2.5 py-1 font-action text-[12px] font-semibold text-white'
                        : 'cursor-pointer rounded-full border border-border bg-card px-2.5 py-1 font-action text-[12px] text-body'
                    }
                  >
                    {t(label)}
                  </button>
                ))}
                <span className="text-[12px] text-muted">
                  {draftActions === '' ? t('none — this denies the module') : draftActions}
                </span>
              </div>

              <Input
                aria-label={t('Reason')}
                placeholder={t('Why this person has this grant')}
                value={draftReason}
                onChange={(event) => setDraftReason(event.target.value)}
              />

              <div className="flex">
                <Button onClick={() => void addGrant()} disabled={busy}>
                  {t('Save grant')}
                </Button>
              </div>
            </div>
            )}
          </div>
        </>
      ) : null}
    </Card>
  )
}

function OptionCard({
  selected,
  disabled,
  inactiveLabel = null,
  title,
  blurb,
  onSelect,
}: {
  selected: boolean
  disabled: boolean
  /** Set for an option this release does not offer: rendered as a badge on
   *  the card, and the card stays disabled whatever `busy` says. */
  inactiveLabel?: string | null
  title: string
  blurb: string
  onSelect: () => void
}) {
  const inactive = inactiveLabel !== null
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={inactive || undefined}
      disabled={disabled}
      onClick={onSelect}
      className={
        selected
          ? 'flex cursor-pointer flex-col gap-1 rounded-lg border border-salis-blue bg-salis-blue/5 p-3 text-start'
          : inactive
            ? 'flex cursor-not-allowed flex-col gap-1 rounded-lg border border-dashed border-border bg-inset p-3 text-start opacity-80'
            : 'flex cursor-pointer flex-col gap-1 rounded-lg border border-border bg-card p-3 text-start hover:border-salis-blue/40'
      }
    >
      <span className="flex flex-wrap items-center gap-1.5 font-action text-[13px] font-semibold text-heading">
        {selected && <Icon name="Check" size={13} className="text-salis-blue" />}
        {title}
        {inactive && (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">
            {inactiveLabel}
          </Badge>
        )}
      </span>
      <span className="text-[12px] leading-[1.5] text-muted">{blurb}</span>
    </button>
  )
}
