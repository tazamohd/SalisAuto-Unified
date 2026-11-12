import { useState, type FormEvent } from 'react'
import type { PartnerInvite, PartnerMember, PartnerRole } from '@contract'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { PartnerField } from '@/components/partner/PartnerField'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { partnerApi } from '@/data/repository/apis-partner'
import type {
  FleetDriver,
  FleetSettings as Settings,
  FleetVehicle,
  FleetWorkshop,
} from '@/data/repository/apis-partner-fleet'
import { usePreferences } from '@/providers/PreferencesProvider'
import { errorText, FleetBoundary, sarTextToHalalas, useFleetGrants, useFleetLoad } from './shared'

/** Team, limits, drivers, workshops and the fleet's own settings (`FLTSettings`).
 *
 *  Limits are per member and in riyals as typed, stored as halalas. Blank means
 *  "may not" for the approval and request limits, which is the safe reading:
 *  only the account owner has no ceiling, and that is a role, not a blank. The
 *  team calls are the foundation's (`/partner/team`); the rest are the fleet's. */

const FLEET_ROLES: readonly PartnerRole[] = ['flt_manager', 'flt_requester', 'flt_finance', 'flt_driver']

interface Loaded {
  members: PartnerMember[]
  invites: PartnerInvite[]
  drivers: FleetDriver[]
  workshops: FleetWorkshop[]
  vehicles: FleetVehicle[]
  settings: Settings
}

const sarText = (halalas: number | null): string => (halalas === null ? '' : (halalas / 100).toFixed(2))

/** Blank -> null (no limit); an unreadable amount -> undefined (invalid). */
function limitOf(text: string): number | null | undefined {
  if (text.trim() === '') return null
  return sarTextToHalalas(text) ?? undefined
}

function LimitCell({ halalas }: { halalas: number | null }) {
  const { t } = usePreferences()
  return halalas === null ? <span className="text-muted">{t('None')}</span> : <Money halalas={halalas} />
}

function MemberEditor({ member, onClose, onSaved }: { member: PartnerMember; onClose: () => void; onSaved: () => void }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const [approval, setApproval] = useState(sarText(member.approvalLimitHalalas))
  const [request, setRequest] = useState(sarText(member.requestLimitHalalas))
  const [suspended, setSuspended] = useState(member.status === 'suspended')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    const a = limitOf(approval)
    const r = limitOf(request)
    if (a === undefined || r === undefined) {
      setError(t('Enter amounts in riyals, such as 5000 or 5000.50, or leave a limit blank.'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      await partnerApi.updateMember(member.id, { approvalLimitHalalas: a, requestLimitHalalas: r, status: suspended ? 'suspended' : 'active' })
      toast.show({ title: t('Member updated') })
      onSaved()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={member.name}
      description={member.email}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t('Cancel')}</Button>
          <Button type="submit" form="fleet-member-form" loading={busy}>{t('Save')}</Button>
        </>
      }
    >
      <form id="fleet-member-form" onSubmit={(e) => void save(e)} className="flex flex-col gap-4" noValidate>
        <PartnerField label={t('Approval limit (SAR)')} hint={t('The largest estimate this member may approve. Blank means none.')} error={error}>
          {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={approval} onChange={(e) => setApproval(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Request limit (SAR)')} hint={t('The most this member may pre-authorise on a request. Blank means none.')}>
          {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={request} onChange={(e) => setRequest(e.target.value)} />}
        </PartnerField>
        {member.role === 'partner_owner' ? null : (
          <label className="flex min-h-11 items-center gap-3 text-sm text-body">
            <input type="checkbox" checked={suspended} onChange={(e) => setSuspended(e.target.checked)} className="h-5 w-5 accent-salis-blue" />
            {t('Suspend this member')}
          </label>
        )}
      </form>
    </Modal>
  )
}

function InviteForm({ vehicles, onClose, onSaved }: { vehicles: FleetVehicle[]; onClose: () => void; onSaved: () => void }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<PartnerRole>('flt_requester')
  const [approval, setApproval] = useState('')
  const [request, setRequest] = useState('')
  const [scope, setScope] = useState<ReadonlySet<string>>(new Set())
  const [errors, setErrors] = useState<{ email?: string; limits?: string }>({})
  const [busy, setBusy] = useState(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    const a = limitOf(approval)
    const r = limitOf(request)
    const next: typeof errors = {}
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = t('Enter a valid email address.')
    if (a === undefined || r === undefined) next.limits = t('Enter amounts in riyals, such as 5000 or 5000.50, or leave a limit blank.')
    setErrors(next)
    if (Object.keys(next).length > 0 || a === undefined || r === undefined) return
    setBusy(true)
    try {
      await partnerApi.createInvite({
        email: email.trim(),
        name: name.trim() || undefined,
        role,
        approvalLimitHalalas: a,
        requestLimitHalalas: r,
        scope: role === 'flt_driver' ? { vehicleIds: [...scope] } : undefined,
      })
      toast.show({ title: t('Invitation sent') })
      onSaved()
    } catch (cause) {
      toast.show({ title: t('The invitation was not sent'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t('Invite a member')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t('Cancel')}</Button>
          <Button type="submit" form="fleet-invite-form" loading={busy}>{t('Send invitation')}</Button>
        </>
      }
    >
      <form id="fleet-invite-form" onSubmit={(e) => void send(e)} className="flex flex-col gap-4" noValidate>
        <PartnerField label={t('Email')} error={errors.email}>
          {(p) => <Input {...p} dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Name')}>
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Role')}>
          {(p) => (
            <Select {...p} value={role} onChange={(e) => setRole(e.target.value as PartnerRole)}>
              {FLEET_ROLES.map((r) => (
                <option key={r} value={r}>{language === 'ar' ? PARTNER_ROLE_LABEL[r].ar : PARTNER_ROLE_LABEL[r].en}</option>
              ))}
            </Select>
          )}
        </PartnerField>
        <PartnerField label={t('Approval limit (SAR)')} error={errors.limits}>
          {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={approval} onChange={(e) => setApproval(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Request limit (SAR)')}>
          {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={request} onChange={(e) => setRequest(e.target.value)} />}
        </PartnerField>
        {role === 'flt_driver' ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-heading">{t('Vehicles this driver may see')}</legend>
            {vehicles.filter((v) => v.status === 'active').map((v) => (
              <label key={v.id} className="flex min-h-11 items-center gap-3 text-sm text-body">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-salis-blue"
                  checked={scope.has(v.id)}
                  onChange={() =>
                    setScope((prev) => {
                      const next = new Set(prev)
                      if (next.has(v.id)) next.delete(v.id)
                      else next.add(v.id)
                      return next
                    })
                  }
                />
                <span dir="ltr" className="font-mono font-semibold">{v.plate}</span>
                <span dir="auto">{v.makeModel}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
      </form>
    </Modal>
  )
}

function Team({ data, reload }: { data: Loaded; reload: () => Promise<void> }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const [editing, setEditing] = useState<PartnerMember | null>(null)
  const [inviting, setInviting] = useState(false)

  async function inviteAction(run: (api: NonNullable<typeof partnerApi>) => Promise<unknown>, done: string) {
    if (!partnerApi) return
    try {
      await run(partnerApi)
      toast.show({ title: done })
      await reload()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card padded className="flex flex-col gap-3">
        <CardHeader
          icon="Users"
          title={t('Members')}
          action={<Button size="sm" onClick={() => setInviting(true)}>{t('Invite a member')}</Button>}
        />
        <ul className="flex flex-col divide-y divide-border">
          {data.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold text-heading" dir="auto">{m.name}</span>
                <span className="text-[13px] text-muted">
                  {language === 'ar' ? PARTNER_ROLE_LABEL[m.role].ar : PARTNER_ROLE_LABEL[m.role].en} · <span dir="ltr">{m.email}</span>
                </span>
                <span className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
                  <span>{t('Approves up to')} <LimitCell halalas={m.approvalLimitHalalas} /></span>
                  <span>{t('Requests up to')} <LimitCell halalas={m.requestLimitHalalas} /></span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                {m.status === 'suspended' ? <StatusChip tone="attention">{t('Suspended')}</StatusChip> : null}
                <Button size="sm" variant="outline" onClick={() => setEditing(m)}>{t('Edit')}</Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      {data.invites.filter((i) => i.status === 'pending').length > 0 ? (
        <Card padded className="flex flex-col gap-3">
          <CardHeader icon="Mail" title={t('Pending invitations')} />
          <ul className="flex flex-col divide-y divide-border">
            {data.invites.filter((i) => i.status === 'pending').map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex flex-col">
                  <span dir="ltr" className="text-sm font-semibold text-heading">{i.email}</span>
                  <span className="text-[13px] text-muted">{language === 'ar' ? PARTNER_ROLE_LABEL[i.role].ar : PARTNER_ROLE_LABEL[i.role].en}</span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void inviteAction((api) => api.resendInvite(i.id), t('Invitation sent again'))}>{t('Resend')}</Button>
                  <Button size="sm" variant="outline" onClick={() => void inviteAction((api) => api.revokeInvite(i.id), t('Invitation withdrawn'))}>{t('Withdraw')}</Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {editing ? <MemberEditor member={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload() }} /> : null}
      {inviting ? <InviteForm vehicles={data.vehicles} onClose={() => setInviting(false)} onSaved={() => { setInviting(false); void reload() }} /> : null}
    </div>
  )
}

function Drivers({ data, reload }: { data: Loaded; reload: () => Promise<void> }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const grants = useFleetGrants()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    if (!name.trim()) {
      setError(t('Enter the driver’s name.'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      await partnerApi.fleetAddDriver({ name: name.trim(), phone: phone.trim() || null })
      setName('')
      setPhone('')
      toast.show({ title: t('Driver added') })
      await reload()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function toggle(d: FleetDriver) {
    if (!partnerApi) return
    try {
      await partnerApi.fleetUpdateDriver(d.id, { status: d.status === 'active' ? 'inactive' : 'active' })
      await reload()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {grants.edit ? (
        <Card padded>
          <form onSubmit={(e) => void add(e)} className="flex flex-wrap items-end gap-3" noValidate>
            <PartnerField label={t('Driver name')} error={error}>
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
            </PartnerField>
            <PartnerField label={t('Phone')}>
              {(p) => <Input {...p} dir="ltr" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
            </PartnerField>
            <Button type="submit" loading={busy}>{t('Add a driver')}</Button>
          </form>
        </Card>
      ) : null}
      {data.drivers.length === 0 ? (
        <PartnerEmpty icon="Users" title={t('No drivers yet')} description={t('Drivers you add can be assigned to vehicles.')} />
      ) : (
        <Card padded className="flex flex-col">
          <ul className="flex flex-col divide-y divide-border">
            {data.drivers.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold text-heading" dir="auto">{d.name}</span>
                  <span className="text-[13px] text-muted">
                    <span dir="ltr">{d.phone ?? '—'}</span>
                    {d.vehicles.length > 0 ? <> · <span dir="ltr">{d.vehicles.map((v) => v.plate).join(' · ')}</span></> : null}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {d.status === 'inactive' ? <StatusChip tone="neutral">{t('Inactive')}</StatusChip> : null}
                  {grants.edit ? (
                    <Button size="sm" variant="outline" onClick={() => void toggle(d)}>
                      {d.status === 'active' ? t('Deactivate') : t('Reactivate')}
                    </Button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function Workshops({ workshops }: { workshops: FleetWorkshop[] }) {
  const { t } = usePreferences()
  if (workshops.length === 0) {
    return <PartnerEmpty icon="Wrench" title={t('No linked workshops')} description={t('Ask a workshop to link with the fleet from the home page.')} action={{ label: t('Go to home'), to: '/partner' }} />
  }
  return (
    <Card padded>
      <ul className="flex flex-col divide-y divide-border">
        {workshops.map((w) => (
          <li key={w.workshopOrgId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="flex flex-col">
              <span className="font-semibold text-heading" dir="auto">{w.name}</span>
              <span className="text-[13px] text-muted">
                {w.contracted ? `${w.contractType ?? t('Account')}${w.contractEndDate ? ` · ${t('until')} ${w.contractEndDate}` : ''}` : t('Linked, no account yet')}
              </span>
            </span>
            <StatusChip tone={w.contracted ? 'done' : 'neutral'}>{w.contracted ? t('Account tied') : t('Link only')}</StatusChip>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function FleetSettingsForm({ settings, onSaved }: { settings: Settings; onSaved: () => void }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const grants = useFleetGrants()
  const [budget, setBudget] = useState(sarText(settings.monthlyBudgetHalalas))
  const [km, setKm] = useState(String(settings.serviceWarningKm))
  const [days, setDays] = useState(String(settings.documentWarningDays))
  const [errors, setErrors] = useState<{ budget?: string; km?: string; days?: string }>({})
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    const b = limitOf(budget)
    const next: typeof errors = {}
    if (b === undefined) next.budget = t('Enter an amount in riyals, or leave it blank.')
    if (!/^\d+$/.test(km.trim()) || Number(km) > 50_000) next.km = t('Enter whole kilometres, up to 50,000.')
    if (!/^\d+$/.test(days.trim()) || Number(days) > 365) next.days = t('Enter whole days, up to 365.')
    setErrors(next)
    if (Object.keys(next).length > 0 || b === undefined) return
    setBusy(true)
    try {
      await partnerApi.fleetUpdateSettings({ monthlyBudgetHalalas: b, serviceWarningKm: Number(km), documentWarningDays: Number(days) })
      toast.show({ title: t('Settings saved') })
      onSaved()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padded>
      <form onSubmit={(e) => void save(e)} className="flex max-w-xl flex-col gap-4" noValidate>
        <PartnerField label={t('Monthly maintenance budget (SAR)')} hint={t('Blank means no budget.')} error={errors.budget}>
          {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} disabled={!grants.edit} />}
        </PartnerField>
        <PartnerField label={t('Warn when service is due within (km)')} error={errors.km}>
          {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} disabled={!grants.edit} />}
        </PartnerField>
        <PartnerField label={t('Warn when a document expires within (days)')} error={errors.days}>
          {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} disabled={!grants.edit} />}
        </PartnerField>
        {grants.edit ? (
          <div>
            <Button type="submit" loading={busy}>{t('Save')}</Button>
          </div>
        ) : null}
      </form>
    </Card>
  )
}

function Body({ data, reload }: { data: Loaded; reload: () => Promise<void> }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Team and limits" titleEn="Team and limits" subtitle="Who can request and approve, and how much." />
      <Tabs defaultTab="team">
        <TabList label="Settings sections">
          <Tab id="team">{t('Team')}</Tab>
          <Tab id="drivers">{t('Drivers')}</Tab>
          <Tab id="workshops">{t('Workshops')}</Tab>
          <Tab id="fleet">{t('Fleet settings')}</Tab>
        </TabList>
        <TabPanel id="team" className="pt-4"><Team data={data} reload={reload} /></TabPanel>
        <TabPanel id="drivers" className="pt-4"><Drivers data={data} reload={reload} /></TabPanel>
        <TabPanel id="workshops" className="pt-4"><Workshops workshops={data.workshops} /></TabPanel>
        <TabPanel id="fleet" className="pt-4"><FleetSettingsForm settings={data.settings} onSaved={() => void reload()} /></TabPanel>
      </Tabs>
    </div>
  )
}

export function FleetSettings() {
  const load = useFleetLoad(async (api) => {
    const [{ members, invites }, drivers, workshops, { vehicles }, settings] = await Promise.all([
      api.team(),
      api.fleetDrivers(),
      api.fleetWorkshops(),
      api.fleetVehicles(),
      api.fleetSettings(),
    ])
    return { members, invites, drivers, workshops, vehicles, settings }
  })
  return <FleetBoundary load={load}>{(data) => <Body data={data} reload={load.reload} />}</FleetBoundary>
}
