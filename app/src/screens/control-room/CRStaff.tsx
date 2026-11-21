import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { Toggle } from '@/components/ui/Toggle'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type { CrAuditEntry, CrPresence, CrTeam, CrTeamRole } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useControlRoomTeam, useStaffGroupActions } from './data'
import { CrActionRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrStaffText, useCrText } from './text'

type StaffTab = 'team' | 'rota' | 'roles' | 'audit'

/** The roles an invitation may grant: the four the design's chips offer. */
const INVITE_ROLES: readonly CrTeamRole[] = ['support', 'billing', 'engineering', 'review']

const PRESENCE_TONE: Record<CrPresence, NonNullable<CrActionRowProps['chip']>['tone']> = {
  online: 'done',
  on_call: 'attention',
  later: 'neutral',
  offline: 'neutral',
}

/** «فريق سلس» — the SALIS platform team (CRStaff.Web / .iOS): who is on, the
 *  on-call rota and its swap requests, what each role may do, and the audit
 *  trail of what the team did. Beside it, today's team figures and the
 *  team-wide safeguards; «دعوة موظف» opens the invitation drawer.
 *
 *  The same three states as the Control Room home: loading, not served by
 *  this server, and failed with retry. */
export function CRStaff() {
  const { t } = usePreferences()
  const team = useControlRoomTeam()

  if (team.isPending) {
    return (
      <>
        <StaffHeader />
        <Card className="p-6">
          <Loading label={t('Reading the team…')} />
        </Card>
      </>
    )
  }

  if (team.isError) {
    return (
      <>
        <StaffHeader />
        <Card className="p-4">
          {isNotServed(team.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the SALIS team yet')}
              description={t('The team, the on-call rota, the roles and the audit trail are read from the platform API. Nothing is shown here rather than invented names.')}
            />
          ) : (
            <ErrorState title={t('Could not read the team')} onRetry={() => void team.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <StaffBody data={team.data} />
}

function StaffHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('SALIS team')}
      titleEn="SALIS team"
      subtitle={t('The team, on-call, permissions and the audit trail')}
      primaryAction={action}
    />
  )
}

function StaffBody({ data }: { data: CrTeam }) {
  const { t, language } = usePreferences()
  const text = useCrText()
  const words = useCrStaffText()
  const say = useUndoToast()
  const { approveSwap, setTeamPolicy } = useStaffGroupActions()
  const [tab, setTab] = useState<StaffTab>('team')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  /* Only the demo store takes an invitation today; the live server has no
   * team route, so the action is not offered there. */
  const canInvite = controlRoomApi.mode === 'demo'
  const person = (id: string | null) => data.staff.find((s) => s.id === id)
  const fullName = (id: string | null) => {
    const member = person(id)
    return member ? text.name(member) : ''
  }
  const firstName = (id: string | null) => {
    const member = person(id)
    return member ? text.firstName(member) : ''
  }
  const amount = (halalas: number | null) => (halalas === null ? null : formatHalalas(halalas, { bare: true }))
  const failed = () => say(t('That did not go through. Nothing was changed.'), undefined, { error: true })

  const now = Date.now()
  const online = data.members.filter((m) => m.presence === 'online' || m.presence === 'on_call').length

  const memberRows = data.members.map((m) => (
    <CrActionRow
      key={m.staffId}
      title={fullName(m.staffId)}
      chip={{ label: words.presence(m.presence), tone: PRESENCE_TONE[m.presence] }}
      subtitle={[
        words.teamRole(m.role),
        m.openWork ? words.openWork(m.openWork.kind, m.openWork.count) : null,
        m.incidentLead ? t('Incident lead') : null,
        m.onCallFrom ? fill(t('On call from {time}'), { time: text.clock(m.onCallFrom) }) : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      value={m.openWork ? String(m.openWork.count) : undefined}
    />
  ))
  const inviteRows = data.invites.map((i) => (
    <CrActionRow
      key={i.id}
      title={i.name}
      chip={{ label: t('Invited'), tone: 'progress' }}
      subtitle={`${words.teamRole(i.role)} · ${i.email}`}
    />
  ))

  const approve = async (swapId: string, title: string, outcome: string) => {
    setBusy(swapId)
    try {
      const done = await approveSwap.mutateAsync(swapId)
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      failed()
    } finally {
      setBusy(null)
    }
  }

  const shiftRows = data.shifts.map((s) => {
    const current = Date.parse(s.startsAt) <= now && now < Date.parse(s.endsAt)
    const holder = person(s.staffId)
    const holderRole = data.members.find((m) => m.staffId === s.staffId)?.role
    return (
      <CrActionRow
        key={s.id}
        title={`${text.clock(s.startsAt)} – ${text.clock(s.endsAt)}`}
        chip={current ? { label: t('Now'), tone: 'done' } : undefined}
        subtitle={
          holder
            ? [text.name(holder), holderRole ? words.teamRole(holderRole) : null].filter(Boolean).join(' · ')
            : t('Forwarded to the on-call phone')
        }
      />
    )
  })
  const swapRows = data.swaps.map((s) => {
    const title = t('Swap request')
    const outcome = t('Swap approved')
    return (
      <CrActionRow
        key={s.id}
        title={title}
        chip={{ label: t('Request'), tone: 'attention' }}
        subtitle={`${firstName(s.fromId)} ⇄ ${firstName(s.toId)} · ${formatDate(s.day, language, { weekday: 'long', day: 'numeric', month: 'long' })}`}
        outcome={s.status === 'approved' ? outcome : undefined}
        action={{ label: t('Approve'), busy: busy === s.id, onClick: () => void approve(s.id, title, outcome) }}
      />
    )
  })

  const roleRows = data.roles.map((r) => (
    <CrActionRow
      key={r.role}
      title={words.teamRole(r.role)}
      subtitle={r.scopes.map((code) => words.scope(code, amount(r.refundLimitHalalas))).join(' · ')}
    />
  ))

  const audit = (e: CrAuditEntry): { title: string; detail: string } => {
    const who = firstName(e.actorId)
    switch (e.kind) {
      case 'support_access':
        return {
          title: fill(t('{name} · support access · {tenant}'), { name: who, tenant: text.name({ name: e.tenantName, nameAr: e.tenantNameAr }) }),
          detail: `${fill(t('{minutes} min'), { minutes: e.minutes })} · ${fill(t('consent from {name}'), { name: e.consentBy })}`,
        }
      case 'refund':
        return {
          title: fill(t('{name} · refund {amount}'), { name: who, amount: amount(e.amountHalalas) ?? '' }),
          detail: e.awaitingSecondApproval ? t('Awaiting a second approval') : t('Approved'),
        }
      case 'retry_policy':
        return {
          title: fill(t('{name} · retry interval changed'), { name: who }),
          detail: fill(t('every {minutes} minutes'), { minutes: e.everyMinutes }),
        }
      case 'approval':
        return {
          title: fill(t('{name} · approved {tenant}'), { name: who, tenant: text.name({ name: e.tenantName, nameAr: e.tenantNameAr }) }),
          detail: e.trial ? t('Trial') : t('Subscription'),
        }
    }
  }
  const auditRows = data.audit.map((e) => {
    const { title, detail } = audit(e)
    return <CrActionRow key={e.id} title={title} subtitle={`${text.clock(e.at)} · ${detail}`} />
  })

  const flip = async (key: (typeof data.policies)[number]['key'], on: boolean, label: string) => {
    try {
      const done = await setTeamPolicy.mutateAsync({ key, on })
      say(`${label} · ${on ? t('On') : t('Off')}`, done.undo)
    } catch {
      failed()
    }
  }

  const invite = canInvite ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="UserPlus" size={18} />
      {t('Invite a team member')}
    </Button>
  ) : undefined

  const empty = <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
  const list = (rows: ReactNode[]) => (rows.length ? rows : empty)

  return (
    <>
      <StaffHeader action={invite ? <span className="hidden desktop:inline-flex">{invite}</span> : undefined} />

      <Tabs value={tab} onChange={(id) => setTab(id as StaffTab)} variant="pill" className="flex flex-col gap-4 desktop:gap-5">
        <TabList label={t('View')}>
          <Tab id="team">{t('Team')}</Tab>
          <Tab id="rota">{t('On-call')}</Tab>
          <Tab id="roles">{t('Permissions')}</Tab>
          <Tab id="audit">{t('Audit trail')}</Tab>
        </TabList>

        <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
            {/* The board keeps one panel title — «فريق سلس» — on every tab. */}
            <TabPanel id="team">
              <CrPanel title={t('SALIS team')}>{list([...inviteRows, ...memberRows])}</CrPanel>
            </TabPanel>
            <TabPanel id="rota">
              <CrPanel title={t('SALIS team')}>{list([...shiftRows, ...swapRows])}</CrPanel>
            </TabPanel>
            <TabPanel id="roles">
              <CrPanel title={t('SALIS team')}>{list(roleRows)}</CrPanel>
            </TabPanel>
            <TabPanel id="audit">
              <CrPanel title={t('SALIS team')}>{list(auditRows)}</CrPanel>
            </TabPanel>
          </div>

          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
            <CrPanel title={t('Today')}>
              {/* Not the app-wide 'Online' («عبر الإنترنت»): the stat is «متصلون». */}
              <CrStatRow label={t('Team online')} value={fill(t('{count} of {total}'), { count: online, total: data.members.length })} />
              <CrStatRow label={t('Average first reply')} value={fill(t('{minutes} min'), { minutes: data.today.firstReplyMinutes })} />
              <CrStatRow label={t('Customer satisfaction')} value={fill(t('{score} of 5'), { score: data.today.satisfaction.toFixed(1) })} />
            </CrPanel>

            <CrPanel title={t('Security')}>
              {data.policies.map((p) => {
                const { label, caption } = words.teamPolicy(p.key, amount(p.thresholdHalalas))
                return (
                  <div key={p.key} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-heading">{label}</span>
                      {caption ? <span className="text-xs text-muted">{caption}</span> : null}
                    </span>
                    <Toggle on={p.on} label={label} disabled={p.locked} onToggle={() => void flip(p.key, !p.on, label)} />
                  </div>
                )
              })}
            </CrPanel>
          </div>
        </div>
      </Tabs>

      {invite ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('Invite a team member')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canInvite ? <InviteDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} domain={data.companyDomain} /> : null}
    </>
  )
}

/** «دعوة موظف» — name, company address and role. Sign-in is by company
 *  address with two-step verification, so another domain is refused. */
function InviteDrawer({ open, onClose, domain }: { open: boolean; onClose: () => void; domain: string }) {
  const { t } = usePreferences()
  const words = useCrStaffText()
  const say = useUndoToast()
  const { invite } = useStaffGroupActions()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<CrTeamRole>('support')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const reset = () => {
    setName('')
    setEmail('')
    setRole('support')
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) return setError({ field: 'name', message: t('Write the name.') })
    setError(null)
    try {
      const sent = await invite.mutateAsync({ name, email, role })
      say(fill(t('Invitation sent to {name} · {role}'), { name: sent.invite.name, role: words.teamRole(sent.invite.role) }), sent.undo)
      reset()
      onClose()
    } catch (cause) {
      /* The store's message is English; the field and code it names are
       * enough to say it in the reader's language. */
      const field = cause instanceof RepositoryError ? cause.field : undefined
      if (cause instanceof RepositoryError && cause.code === 'conflict') {
        return setError({ field, message: t('That address has already been invited.') })
      }
      if (field === 'email') return setError({ field, message: fill(t('Use a company address (@{domain}).'), { domain }) })
      setError({ field, message: t('The invitation was not sent. Try again.') })
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('Invite a team member')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Name')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error?.field === 'name' || undefined} maxLength={120} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Email')}</span>
          <Input
            dir="ltr"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error?.field === 'email' || undefined}
            maxLength={160}
          />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Role')}</span>
        <ChipGroup label={t('Role')}>
          {INVITE_ROLES.map((code) => (
            <Chip key={code} label={words.teamRole(code)} selected={role === code} onToggle={() => setRole(code)} />
          ))}
        </ChipGroup>
        <p className="m-0 text-xs leading-relaxed text-muted">{t('Sign-in is by company email, with two-step verification required.')}</p>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={invite.isPending} className="mt-2 w-full">
          {t('Send the invitation')}
        </Button>
      </form>
    </Drawer>
  )
}
