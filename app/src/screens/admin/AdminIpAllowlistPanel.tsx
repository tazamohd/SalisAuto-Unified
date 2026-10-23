import { useCallback, useEffect, useState } from 'react'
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
import { can as staticCan, roleMeta } from '@/data/rbac'
import {
  actionFailureMessage,
  addAdminIpAllowlistRule,
  getAdminIpAllowlist,
  removeAdminIpAllowlistRule,
  setAdminIpAllowlistEnabled,
  type AdminIpAllowlistState,
} from './api'

/** The organization's IP allowlist for administrator sign-ins (OC-06).
 *
 *  **This screen used to lie about exactly this.** `Security-Settings` carried
 *  an "IP Whitelist Enabled" toggle that read from nothing, wrote to nothing,
 *  and was consulted by nothing on the sign-in path — so it told an
 *  administrator they were protected by a control that did not exist. It was
 *  deleted rather than re-sourced, and the note at the top of
 *  `server/src/routes/security.ts` is the record of that. This panel is the
 *  other thing: a list the API stores, a switch the sign-in path reads, and a
 *  refusal that lands in the audit log.
 *
 *  **The warning is the feature.** Turning this on while the administrator's
 *  own address is outside the list refuses their next sign-in, and there is
 *  nobody left inside the organization to undo it — the only roles that may
 *  edit the list are the roles the list refuses. So the server answers
 *  `currentIp` and `currentIpAllowed` on every call here, and the banner
 *  below is that answer rather than anything this component worked out: behind
 *  a reverse proxy the browser cannot know which address the API sees, and a
 *  client that guessed would reassure somebody one click from a lock-out.
 *
 *  It is a warning and not a block on purpose. Setting a tenant's office
 *  ranges up ahead of a move is a real thing to be doing, and the way back is
 *  real too: the platform operator is never refused by a tenant's list and can
 *  turn it off.
 *
 *  **On the fixture build it renders disabled and says why**, like the access
 *  policy beside it: there is no API to read a list from, and a security switch
 *  that silently changed nothing is the fake completion this repository's gates
 *  exist to catch.
 */
export function AdminIpAllowlistPanel() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { role } = useSession()

  /* Static authority, not the effective matrix — the rule the server's own
   * route uses. Here it is also a lock-out guard: gating the editor of an
   * access control on a grant that control's own subject can edit is the loop
   * `routes/access-policy.ts` documents. */
  const mayRead = staticCan('admin', 'v', role)
  const mayWrite = staticCan('admin', 'e', role)

  const [state, setState] = useState<AdminIpAllowlistState | null>(null)
  const [loading, setLoading] = useState(isLive && mayRead)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [draftCidr, setDraftCidr] = useState('')
  const [draftLabel, setDraftLabel] = useState('')

  const reload = useCallback(() => {
    if (!isLive || !mayRead) return
    setLoading(true)
    setError(null)
    getAdminIpAllowlist()
      .then(setState)
      .catch((cause) => setError(actionFailureMessage(cause, 'Could not load the IP allowlist.')))
      .finally(() => setLoading(false))
  }, [mayRead])

  useEffect(reload, [reload])

  /* The client's half of `admin:v`. Hiding is all it does — every write below
   * is the server's to refuse, and it does. */
  if (!mayRead) return null

  async function run(
    action: () => Promise<AdminIpAllowlistState>,
    done: string,
    failed: string,
  ): Promise<boolean> {
    setBusy(true)
    try {
      setState(await action())
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('Not saved'),
        description: actionFailureMessage(cause, failed),
        error: true,
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  async function addRule() {
    if (draftCidr.trim() === '') {
      toast.show({ title: t('Write an address or a range first'), error: true })
      return
    }
    const saved = await run(
      () =>
        addAdminIpAllowlistRule({
          cidr: draftCidr.trim(),
          label: draftLabel.trim() === '' ? undefined : draftLabel.trim(),
        }),
      'Network added',
      'The network was not added.',
    )
    if (saved) {
      setDraftCidr('')
      setDraftLabel('')
    }
  }

  if (!isLive) {
    return (
      <Card className="flex flex-col gap-2 p-5">
        <div className="flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
            <Icon name="Network" size={16} />
          </span>
          <h2 className="font-display text-base font-bold text-heading">
            {t('Administrator sign-in networks')}
          </h2>
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">
            {t('Needs the API')}
          </Badge>
        </div>
        <p className="text-[13px] leading-[1.6] text-muted">
          {t(
            'The allowlist is stored by the server and read on every administrator sign-in. This build has no API configured, so there is nothing to read and a switch here would protect nothing.',
          )}
        </p>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="Network" size={16} />
        </span>
        <h2 className="font-display text-base font-bold text-heading">
          {t('Administrator sign-in networks')}
        </h2>
        {!loading && !error && state && (
          <Badge
            background={state.enabled ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
            color={state.enabled ? 'var(--salis-blue)' : 'var(--text-muted)'}
          >
            {state.enabled ? t('In force') : t('Off')}
          </Badge>
        )}
      </div>

      {loading ? (
        <Loading label={t('Loading the IP allowlist…')} />
      ) : error ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-[13px] text-salis-orange">
            {error}
          </p>
          <Button variant="outline" onClick={reload}>
            {t('Try again')}
          </Button>
        </div>
      ) : state ? (
        <>
          <p className="text-[13px] leading-[1.6] text-muted">
            {t(
              'While this is in force, the roles below may only sign in from one of the networks listed here, and an attempt from anywhere else is refused and recorded. Every other role is unaffected.',
            )}
          </p>

          {/* The shipped matrix's answer. The server decides per sign-in from
              the tenant's *effective* matrix, so anyone this organization has
              granted administrative access to is held to the list as well —
              said plainly below, because a list of three roles reads like the
              whole answer and is not. */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-muted">{t('Roles this applies to')}</span>
            {/* The role's own label, not its internal id: `owner` and
                `manager` are identifiers, and rendering them raw left this
                badge row English in an Arabic session. `roleMeta` carries
                both languages, and the `rtl ? ar : label` idiom is the one
                `RolesPermissions` around this panel already uses. */}
            {state.enforcedRoles.map((enforced) => {
              const meta = roleMeta(enforced)
              return (
                <Badge key={enforced} background="var(--tint-neutral)" color="var(--text-muted)">
                  {rtl ? meta.ar : meta.label}
                </Badge>
              )
            })}
          </div>

          {/* The lock-out warning. Orange and `role="alert"` because this is
              the one thing on the panel that costs an administrator their own
              access, and it is shown while the list is still off as well —
              that is when somebody is deciding whether turning it on is safe. */}
          {state.currentIpAllowed ? (
            <p className="flex items-start gap-1.5 text-[12px] text-muted">
              <Icon name="ShieldCheck" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
              <span>
                {t('You are on this list.')}{' '}
                <span dir="ltr" className="font-mono">
                  {state.currentIp ?? ''}
                </span>
              </span>
            </p>
          ) : (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-tint-orange p-3 text-[12px] leading-[1.6] text-salis-orange-ink"
            >
              <Icon name="ShieldAlert" size={14} className="mt-0.5 flex-shrink-0" />
              <span>
                {state.currentIp === null
                  ? t(
                      'The server cannot tell which address this request came from, so no rule can match it. Turning the list on would refuse your own next sign-in.',
                    )
                  : t('Your current address is not on this list.')}{' '}
                {state.currentIp !== null && (
                  <span dir="ltr" className="font-mono">
                    {state.currentIp}
                  </span>
                )}{' '}
                {state.enabled
                  ? t(
                      'Your next sign-in from here will be refused. Add this address, or ask the platform operator to turn the list off.',
                    )
                  : t('Add it before turning the list on, or you will be refused from here.')}
              </span>
            </p>
          )}

          <p className="text-[12px] leading-[1.6] text-muted">
            {t(
              'Anyone this organization has separately granted administrative access to is held to the list too, whatever their role is called.',
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={state.enabled ? 'outline' : 'primary'}
              disabled={busy || !mayWrite || (!state.enabled && state.rules.length === 0)}
              onClick={() =>
                void run(
                  () => setAdminIpAllowlistEnabled(!state.enabled),
                  state.enabled ? 'Allowlist turned off' : 'Allowlist in force',
                  'The allowlist was not changed.',
                )
              }
            >
              {state.enabled ? t('Turn the allowlist off') : t('Turn the allowlist on')}
            </Button>
            {!state.enabled && state.rules.length === 0 && (
              <span className="text-[12px] text-muted">
                {t('Add at least one network first — an empty list in force refuses everyone.')}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="font-display text-[14px] font-bold text-heading">
              {t('Allowed networks')}
            </h3>
            {state.rules.length === 0 ? (
              <p className="text-[13px] text-muted">{t('No networks yet.')}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {state.rules.map((rule) => (
                  <li
                    key={rule.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-inset px-3 py-2"
                  >
                    <span dir="ltr" className="font-mono text-[13px] font-semibold text-heading">
                      {rule.cidr}
                    </span>
                    {rule.label && (
                      <span className="min-w-0 flex-1 truncate text-[12px] text-muted">
                        {rule.label}
                      </span>
                    )}
                    {mayWrite && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={`${t('Remove')} ${rule.cidr}`}
                        onClick={() =>
                          void run(
                            () => removeAdminIpAllowlistRule(rule.id),
                            'Network removed',
                            'The network was not removed.',
                          )
                        }
                      >
                        {t('Remove')}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {mayWrite && (
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <p className="font-action text-[11px] font-bold uppercase tracking-[.05em] text-muted">
                  {t('Add a network')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    aria-label={t('Address or range')}
                    placeholder={t('203.0.113.0/24 or a single address')}
                    value={draftCidr}
                    dir="ltr"
                    onChange={(event) => setDraftCidr(event.target.value)}
                  />
                  <Input
                    aria-label={t('What this network is')}
                    placeholder={t('Head office, for example')}
                    value={draftLabel}
                    onChange={(event) => setDraftLabel(event.target.value)}
                  />
                </div>
                <p className="text-[12px] text-muted">
                  {t(
                    'A range is stored as the network it covers, so it reads back as what it actually matches. IPv6 is accepted in the same form.',
                  )}
                </p>
                <div className="flex">
                  <Button onClick={() => void addRule()} disabled={busy}>
                    {t('Add network')}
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
