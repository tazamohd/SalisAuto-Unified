import { useEffect, useState, type FormEvent } from 'react'
import type { InsurerSettings as Settings, PartnerRole } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerError } from '@/components/partner/PartnerStates'
import { PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { insurerApi } from '@/data/repository/apis-partner-insurer'
import { partnerApi, type PartnerMember } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadGate, useAct, useErrorText, useInsurerGrants, useInsurerLoad } from './shared'

/** Team and settings, `/partner/insurer/settings` (INSSettings).
 *
 *  Three panels: the decision windows the claims board counts deadlines from
 *  (managers only), the team with each member's role and approval limit (read
 *  from the foundation's team routes, and invitations when the role may send
 *  them), and the three outside connections this insurer would use - each
 *  with the reason it is not connected, in the port's own words. */

const INSURER_ROLES: readonly PartnerRole[] = ['ins_reviewer', 'ins_surveyor', 'ins_finance', 'ins_manager']

export function InsurerSettings() {
  const { t } = usePreferences()
  const loader = useInsurerLoad((api) => api.settings())
  const integrations = useInsurerLoad((api) => api.integrations())
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('Team and settings')} titleEn="Team and settings" subtitle={t('Decision windows, your team and outside connections.')} />
      <LoadGate loader={loader}>{(settings) => <Windows settings={settings} reload={loader.reload} />}</LoadGate>
      <Team />
      <Card padded className="flex flex-col gap-4">
        <CardHeader icon="Plug" title={t('Outside connections')} />
        <LoadGate loader={integrations}>
          {(list) => (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {list.map((item) => (
                <Connection key={item.key} item={item} />
              ))}
            </ul>
          )}
        </LoadGate>
      </Card>
    </div>
  )
}

function Windows({ settings, reload }: { settings: Settings; reload: () => Promise<void> }) {
  const { t } = usePreferences()
  const act = useAct()
  const grants = useInsurerGrants()
  const mayEdit = grants.has('d')
  const [form, setForm] = useState({
    estimateDecisionHours: String(settings.estimateDecisionHours),
    surveyHours: String(settings.surveyHours),
    paymentTermsDays: String(settings.paymentTermsDays),
  })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({})
  const [busy, setBusy] = useState(false)

  const fields: { key: keyof typeof form; label: string; unit: string; min: number; max: number }[] = [
    { key: 'estimateDecisionHours', label: 'Time to decide an estimate', unit: 'hours', min: 1, max: 168 },
    { key: 'surveyHours', label: 'Time to complete a survey', unit: 'hours', min: 1, max: 336 },
    { key: 'paymentTermsDays', label: 'Payment terms', unit: 'days', min: 0, max: 90 },
  ]

  async function save(event: FormEvent) {
    event.preventDefault()
    const next: Settings = { ...settings }
    const found: typeof errors = {}
    for (const f of fields) {
      const value = Number(form[f.key])
      if (!/^\d+$/.test(form[f.key].trim()) || value < f.min || value > f.max) {
        found[f.key] = `${t('Enter a whole number from')} ${f.min} ${t('to')} ${f.max}.`
      } else {
        next[f.key] = value
      }
    }
    setErrors(found)
    if (Object.keys(found).length > 0 || !insurerApi) return
    setBusy(true)
    const ok = await act(() => insurerApi!.updateSettings(next), t('Settings saved'))
    setBusy(false)
    if (ok) await reload()
  }

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="Timer" title={t('Decision windows')} />
      <form onSubmit={save} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {fields.map((f) => (
          <PartnerField key={f.key} label={`${t(f.label)} (${t(f.unit)})`} error={errors[f.key]}>
            {(props) => (
              <Input
                {...props}
                dir="ltr"
                inputMode="numeric"
                disabled={!mayEdit}
                value={form[f.key]}
                onChange={(e) => setForm((c) => ({ ...c, [f.key]: e.target.value }))}
              />
            )}
          </PartnerField>
        ))}
        {mayEdit ? (
          <div className="sm:col-span-3">
            <Button type="submit" variant="primary" loading={busy}>
              {t('Save')}
            </Button>
          </div>
        ) : (
          <p className="m-0 text-xs text-muted sm:col-span-3">{t('Only a claims manager or the account owner can change these.')}</p>
        )}
      </form>
    </Card>
  )
}

function Team() {
  const { t, rtl } = usePreferences()
  const { state } = usePartnerMe()
  const toast = useToast()
  const errorText = useErrorText()
  const [members, setMembers] = useState<PartnerMember[] | null>(null)
  const [denied, setDenied] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<PartnerRole>('ins_reviewer')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const mayInvite = state.status === 'ready' && (state.me.member.grants.partnerteam ?? '').includes('c')

  async function load() {
    if (!partnerApi) return
    try {
      setMembers((await partnerApi.team()).members)
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.code === 'forbidden') setDenied(true)
      else setLoadError(errorText(cause))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function invite(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormError(t('Enter a valid email address.'))
      return
    }
    setFormError(null)
    setBusy(true)
    try {
      await partnerApi.createInvite({ email: email.trim(), role })
      setEmail('')
      toast.show({ title: t('Invitation sent') })
      await load()
    } catch (cause) {
      setFormError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const columns: Column<PartnerMember>[] = [
    { header: 'Name', cell: (m) => m.name },
    { header: 'Email', cell: (m) => m.email, code: true },
    { header: 'Role', cell: (m) => (rtl ? PARTNER_ROLE_LABEL[m.role].ar : PARTNER_ROLE_LABEL[m.role].en) },
    {
      header: 'Approval limit',
      cell: (m) => (m.approvalLimitHalalas === null ? <span className="text-muted">-</span> : <Money halalas={m.approvalLimitHalalas} />),
    },
    {
      header: 'Status',
      cell: (m) => <StatusChip tone={m.status === 'active' ? 'done' : 'attention'}>{m.status === 'active' ? t('Active') : t('Suspended')}</StatusChip>,
    },
  ]

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="Users" title={t('Team')} />
      {denied ? (
        <p className="m-0 text-sm text-muted">{t('Your role cannot see the team list.')}</p>
      ) : loadError ? (
        <PartnerError description={loadError} onRetry={() => void load()} />
      ) : (
        <DataTable
          caption="Team"
          columns={columns}
          rows={members ?? []}
          rowKey={(m) => m.id}
          loading={members === null}
          mobileCard={(m) => (
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-heading">{m.name}</span>
              <span className="text-xs text-muted">{rtl ? PARTNER_ROLE_LABEL[m.role].ar : PARTNER_ROLE_LABEL[m.role].en}</span>
            </div>
          )}
          emptyState={{ title: 'No team members' }}
        />
      )}
      {mayInvite ? (
        <form onSubmit={invite} noValidate className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <PartnerField label={t('Invite a colleague')} error={formError}>
              {(props) => <Input {...props} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />}
            </PartnerField>
          </div>
          <PartnerField label={t('Role')}>
            {({ invalid: _invalid, ...props }) => (
              <Select {...props} value={role} onChange={(e) => setRole(e.target.value as PartnerRole)}>
                {INSURER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {rtl ? PARTNER_ROLE_LABEL[r].ar : PARTNER_ROLE_LABEL[r].en}
                  </option>
                ))}
              </Select>
            )}
          </PartnerField>
          <Button type="submit" variant="primary" loading={busy}>
            {t('Send invitation')}
          </Button>
        </form>
      ) : null}
    </Card>
  )
}

const CONNECTION_LABEL = {
  najm: { title: 'Najm accident reports', icon: 'FileSearch' },
  insurer_licence: { title: 'Insurer licence check', icon: 'ShieldCheck' },
  payout_rail: { title: 'Bank payment file', icon: 'Landmark' },
} as const

function Connection({ item }: { item: { key: keyof typeof CONNECTION_LABEL; available: boolean; reason: { en: string; ar: string } | null } }) {
  const { t, rtl } = usePreferences()
  const meta = CONNECTION_LABEL[item.key]
  return (
    <li className="flex flex-col gap-1 border-b border-border pb-3 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-heading">{t(meta.title)}</span>
        <StatusChip tone={item.available ? 'done' : 'attention'}>{item.available ? t('Connected') : t('Not connected')}</StatusChip>
      </div>
      {item.reason ? <p className="m-0 text-sm text-muted">{rtl ? item.reason.ar : item.reason.en}</p> : null}
    </li>
  )
}
