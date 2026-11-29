import { useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Drawer } from '@/components/ui/Drawer'
import { Input } from '@/components/ui/Input'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type { CrTenantDetail, CrTenantEventRow, CrTenantItem } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useCrTenant, useCrTenantsActions } from './data'
import { crHref } from './nav'
import {
  CrLinkRow,
  CrMobileActionBar,
  CrPanel,
  CrRecordRow,
  CrStatRow,
  CrSwitchRow,
  useUndoToast,
  type CrActionRowProps,
} from './parts'
import { fill, useCrText, useCrTenantsText } from './text'

type TenantTab = 'overview' | 'subscription' | 'users' | 'requests' | 'customizations' | 'history'

const numbers = (n: number) => n.toLocaleString('en-US')

/** «المنشأة» — one tenant, everything the platform holds on it
 *  (CRTenant.Web / .iOS): six tabs of lines beside the tenant's identity, the
 *  controls the platform has over the account, and links out.
 *
 *  Each waiting line (an extra branch, a customization, a ticket) carries its
 *  one action, which becomes its outcome in place with Undo on the toast.
 *  Pausing the account asks for a reason first — the server records it on the
 *  platform audit row — and Undo resumes it.
 *
 *  Live, this is `GET /platform/organizations/:id` and the pause switch is
 *  `POST …/suspend|activate`; every section that route does not serve says so
 *  in place, and the demo-only actions are not offered. */
export function CRTenant() {
  const { t } = usePreferences()
  const { id = '' } = useParams()
  const tenant = useCrTenant(id)

  if (tenant.isPending) {
    return (
      <>
        <TenantHeader />
        <Card className="p-6">
          <Loading label={t('Reading the tenant…')} />
        </Card>
      </>
    )
  }

  if (tenant.isError) {
    const missing = tenant.error instanceof RepositoryError && tenant.error.code === 'not_found'
    return (
      <>
        <TenantHeader />
        <Card className="p-4">
          {missing ? (
            <EmptyState
              icon="Building2"
              title={t('This tenant was not found')}
              description={t('It may have been removed, or the link is mistyped. The tenant list has every tenant on the platform.')}
            />
          ) : isNotServed(tenant.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve tenant profiles yet')}
              description={t('A tenant is read from the platform API. Nothing is shown here rather than an invented profile.')}
            />
          ) : (
            <ErrorState title={t('Could not read the tenant')} onRetry={() => void tenant.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <TenantBody data={tenant.data} />
}

function TenantHeader({ title, subtitle, action }: { title?: string; subtitle?: string; action?: ReactNode }) {
  const { t } = usePreferences()
  const back = crHref('tenants')
  return (
    <div className="flex flex-col gap-2">
      {back ? (
        <span className="hidden desktop:inline-flex">
          <BackLink to={back} label={t('Tenants')} />
        </span>
      ) : null}
      <PageHeader title={title ?? t('Tenant')} subtitle={subtitle} primaryAction={action} />
    </div>
  )
}

function TenantBody({ data }: { data: CrTenantDetail }) {
  const { t, language, rtl } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const words = useCrTenantsText()
  const say = useUndoToast()
  const actions = useCrTenantsActions()
  const [tab, setTab] = useState<TenantTab>('overview')
  const [busy, setBusy] = useState<string | null>(null)
  const [statusDrawer, setStatusDrawer] = useState(false)

  const { tenant, health, controls } = data
  const demo = controlRoomApi.mode === 'demo'
  const arrow = rtl ? '←' : '→'
  const day = (iso: string) => formatDate(iso, language, { day: 'numeric', month: 'long' })
  const month = (period: string) => formatDate(`${period}-01T12:00:00`, language, { month: 'long', year: 'numeric' })
  const branches =
    tenant.branches === null ? null : tenant.branches === 1 ? t('One branch') : fill(t('{count} branches'), { count: tenant.branches })

  const subtitle = [
    text.plan(tenant.plan),
    branches,
    text.name({ name: tenant.city ?? '', nameAr: tenant.cityAr }) || null,
    fill(t('since {date}'), { date: formatDate(tenant.createdAt, language, { month: 'long', year: 'numeric' }) }),
    health?.healthScore !== null && health?.healthScore !== undefined ? fill(t('Health {score}'), { score: health.healthScore }) : null,
    controls.suspended ? t('Paused') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const act = async (key: string, run: () => Promise<{ undo: () => Promise<void> }>, title: string) => {
    setBusy(key)
    try {
      const done = await run()
      say(title, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const canRequestAccess = demo && controls.supportAccess === true && data.owner !== null
  const requestAccess = async () => {
    try {
      const done = await actions.requestSupportAccess.mutateAsync({ tenantId: tenant.id, actor: { name: userName } })
      say(
        fill(t('Permission request sent to {name} on WhatsApp · valid for {minutes} min'), {
          name: text.name(done.owner),
          minutes: done.minutes,
        }),
        done.undo,
      )
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }
  const accessButton = canRequestAccess ? (
    <Button variant="primary" loading={actions.requestSupportAccess.isPending} onClick={() => void requestAccess()}>
      {t('Request support access')}
    </Button>
  ) : undefined

  /* ------------------------------------------------------------ the lines */

  const notServed = (what: string): CrActionRowProps => ({ title: what, subtitle: t('This server does not serve this yet.') })

  const itemRow = (item: CrTenantItem): CrActionRowProps & { key: string; to?: string | null } => {
    const decide = (label: string, result: string, done: boolean) => ({
      outcome: done ? result : undefined,
      action: demo
        ? {
            label,
            busy: busy === item.id,
            onClick: () => void act(item.id, () => actions.decideItem.mutateAsync({ tenantId: tenant.id, itemId: item.id }), `${text.name(tenant)} · ${result}`),
          }
        : undefined,
    })
    switch (item.kind) {
      case 'branch': {
        const b = item.branch
        const amount = formatHalalas(b.monthlyHalalas, { bare: true })
        return {
          key: item.id,
          title: fill(t('Extra branch · {name}'), { name: text.name({ name: b.branchName, nameAr: b.branchNameAr }) }),
          subtitle: fill(t('Add-on request · {amount} a month'), { amount }),
          value: amount,
          chip: { label: t('Request'), tone: 'attention' },
          /* «اعتُمد» — not the app-wide 'Approved' («موافق عليه»). */
          ...decide(t('Approve'), t('Signed off'), b.status === 'approved'),
        }
      }
      case 'request': {
        const r = item.request
        const done = r.status === 'approved'
        if (r.kind === 'customization') {
          /* The board titles the line with what is being customized — the
           * request's own words — rather than a generic «طلب تخصيص». */
          return {
            key: item.id,
            title: r.detail ?? t('Customization request'),
            subtitle: r.detail ? t('Customization request') : '',
            chip: { label: t('Waiting'), tone: 'attention' },
            ...decide(t('Approve'), t('Approved · applies to new invoices'), done),
          }
        }
        if (r.kind === 'upgrade') {
          return {
            key: item.id,
            title: fill(t('Upgrade to {plan}'), { plan: r.plan ? text.plan(r.plan) : '' }),
            subtitle: [r.code, r.discountPct ? fill(t('{pct}% discount needs your approval'), { pct: r.discountPct }) : null].filter(Boolean).join(' · '),
            value: r.amountHalalas !== null ? formatHalalas(r.amountHalalas, { bare: true }) : undefined,
            chip: { label: t('Upgrade'), tone: 'progress' },
            ...decide(r.discountPct ? t('Approve discount') : t('Approve'), r.discountPct ? t('Discount approved') : t('Approved'), done),
          }
        }
        const amount = r.amountHalalas !== null ? formatHalalas(r.amountHalalas, { bare: true }) : ''
        return {
          key: item.id,
          title: fill(t('Refund {amount}'), { amount }),
          subtitle: [r.code, r.needsSecondApproval ? t('Needs a second approval') : null].filter(Boolean).join(' · '),
          value: amount || undefined,
          chip: { label: t('Approval'), tone: 'attention' },
          ...decide(t('Approve'), t('Refund approved'), done),
        }
      }
      case 'ticket': {
        const k = item.ticket
        return {
          key: item.id,
          to: crHref('ticket', k.id),
          title: k.code,
          subtitle: [`«${k.subject}»`, text.channel(k.channel)].join(' · '),
          chip: { label: k.priority, tone: k.priority === 'P3' ? 'neutral' : 'attention' },
          ...decide(t('Ready reply'), t('Reply sent'), item.replied),
        }
      }
      case 'plan_change':
        return {
          key: item.id,
          title: `${text.plan(item.fromPlan)} ${arrow} ${text.plan(item.toPlan)}`,
          subtitle: [t('Plan change request'), words.requestStatus(item.status), day(item.createdAt)].join(' · '),
          chip: { label: t('Request'), tone: item.status === 'pending' ? 'attention' : 'neutral' },
        }
    }
  }

  const eventRow = (e: CrTenantEventRow): CrActionRowProps & { key: string } => {
    /* The actor in the reader's language — «ريم الشهري», not 'Reem Al-Shahri'. */
    const actor = e.actorName ? text.name({ name: e.actorName, nameAr: e.actorNameAr }) : null
    const by = actor ? fill(t('by {name}'), { name: actor }) : null
    switch (e.kind) {
      case 'support_access':
        return {
          key: e.id,
          title: actor ? fill(t('Support session · {name}'), { name: actor }) : t('Support session'),
          subtitle: [day(e.at), e.minutes ? fill(t('{minutes} min'), { minutes: e.minutes }) : null, t("With the owner's permission")].filter(Boolean).join(' · '),
        }
      case 'support_access_requested':
        return { key: e.id, title: t('Support access requested'), subtitle: [day(e.at), by].filter(Boolean).join(' · ') }
      case 'plan_change':
        return {
          key: e.id,
          title: t('Plan change'),
          subtitle: [
            e.fromValue && e.toValue ? `${text.plan(e.fromValue)} ${arrow} ${text.plan(e.toValue)}` : null,
            day(e.at),
            by,
          ]
            .filter(Boolean)
            .join(' · '),
        }
      case 'zatca_onboarding':
        return { key: e.id, title: t('E-invoicing link switched on'), subtitle: [day(e.at), by].filter(Boolean).join(' · ') }
      case 'status_change':
        return {
          key: e.id,
          title: e.toValue === 'suspended' ? t('Account paused') : t('Account resumed'),
          subtitle: [day(e.at), by, e.reason].filter(Boolean).join(' · '),
        }
    }
  }

  const lines: (CrActionRowProps & { key: string; to?: string | null })[] = (() => {
    switch (tab) {
      case 'overview': {
        const rows: (CrActionRowProps & { key: string; to?: string | null })[] = []
        if (health) {
          const today = tenant.lastActiveAt !== null && Date.now() - Date.parse(tenant.lastActiveAt) < 24 * 60 * 60_000
          rows.push({
            key: 'usage',
            title: t('Usage'),
            subtitle: [
              today ? t('Active today') : null,
              fill(t('{count} users'), { count: tenant.users.total }),
              fill(t('{count} invoices this month'), { count: numbers(health.invoicesThisMonth) }),
            ]
              .filter(Boolean)
              .join(' · '),
            value: health.healthScore !== null ? String(health.healthScore) : undefined,
            chip: health.healthScore !== null && health.healthScore >= 85 ? { label: t('Excellent'), tone: 'done' } : undefined,
          })
        } else {
          rows.push({ key: 'usage', ...notServed(t('Usage')) })
        }
        if (data.links === null) rows.push({ key: 'links', ...notServed(t('Connections')) })
        else
          rows.push({
            key: 'links',
            title: t('Connections'),
            subtitle: data.links.length ? data.links.map(words.link).join(' · ') : t('No connection switched on'),
            /* Not the app-wide 'Connected' («متصل»): the board's chip is «مربوط». */
            chip: data.links.length ? { label: t('Linked up'), tone: 'progress' } : undefined,
          })
        if (data.incident) {
          rows.push({
            key: 'incident',
            to: crHref('incident', data.incident.id),
            title: fill(t('Open incident · {code}'), { code: data.incident.code }),
            subtitle: fill(t('{count} invoices held · sent automatically once it clears'), { count: data.incident.heldInvoices }),
            value: String(data.incident.heldInvoices),
            chip: { label: t('Affected'), tone: 'attention' },
          })
        }
        return rows
      }
      case 'subscription': {
        const s = data.subscription
        const rows: (CrActionRowProps & { key: string; to?: string | null })[] = [
          {
            key: 'plan',
            title: [fill(t('{plan} plan'), { plan: text.plan(s.plan) }), branches].filter(Boolean).join(' · '),
            subtitle:
              [
                s.renewsAt ? fill(t('Renews {date}'), { date: day(s.renewsAt) }) : null,
                s.method ? fill(t('{method} · automatic'), { method: words.method(s.method) }) : null,
              ]
                .filter(Boolean)
                .join(' · ') || t('Renewal and payment method are not served by this server yet.'),
            value: s.monthlyHalalas !== null ? formatHalalas(s.monthlyHalalas, { bare: true }) : undefined,
          },
          ...data.items.filter((i) => i.kind === 'branch' || i.kind === 'plan_change').map(itemRow),
        ]
        if (data.invoices === null) rows.push({ key: 'invoices', ...notServed(t('Invoices')) })
        else
          for (const inv of data.invoices) {
            rows.push({
              key: inv.id,
              title: inv.number,
              /* Not the app-wide 'Paid' («مدفوع»): the invoice is «مدفوعة». */
              subtitle: `${month(inv.period)} · ${inv.status === 'paid' ? t('Paid up') : t('Overdue')}`,
              value: formatHalalas(inv.totalHalalas, { bare: true }),
              chip: inv.status === 'paid' ? { label: t('Paid up'), tone: 'progress' } : { label: t('Overdue'), tone: 'attention' },
            })
          }
        return rows
      }
      case 'users': {
        if (data.people === null) {
          return [
            {
              key: 'count',
              title: fill(t('{count} users'), { count: tenant.users.total }),
              subtitle: fill(t('{count} active'), { count: tenant.users.active }),
              value: String(tenant.users.total),
            },
          ]
        }
        const rows: (CrActionRowProps & { key: string })[] = data.people.map((p) => ({
          key: p.id,
          title: text.name(p),
          subtitle: [
            words.personRole(p.role),
            p.branch ? text.name({ name: p.branch, nameAr: p.branchAr }) : null,
            p.lastSignInAt ? fill(t('last sign-in {time}'), { time: `${day(p.lastSignInAt)} ${text.clock(p.lastSignInAt)}` }) : null,
          ]
            .filter(Boolean)
            .join(' · '),
          chip: p.role === 'owner' ? { label: t('Owner'), tone: 'done' } : undefined,
        }))
        const others = tenant.users.total - data.people.length
        if (others > 0) {
          rows.push({
            key: 'others',
            title: fill(t('{count} other users'), { count: others }),
            subtitle: data.seats !== null ? fill(t('of {seats} on the plan'), { seats: data.seats }) : '',
            value: String(others),
          })
        }
        return rows
      }
      case 'requests':
        return data.items.filter((i) => i.kind === 'request' || i.kind === 'ticket').map(itemRow)
      case 'customizations':
        if (data.settings === null) return [{ key: 'settings', ...notServed(t('Customizations')) }]
        return data.settings.map((s) => ({
          key: s.key,
          title: words.setting(s.key),
          subtitle: s.value,
          chip: s.key === 'beta_features' && s.enabled ? { label: t('On'), tone: 'progress' } : undefined,
        }))
      case 'history':
        return data.history.map(eventRow)
    }
  })()

  /* --------------------------------------------------------- the controls */

  const control = (key: 'support_access' | 'beta_features', on: boolean, label: string) =>
    void act(key, () => actions.setControl.mutateAsync({ tenantId: tenant.id, control: key, on }), `${label} · ${on ? t('On') : t('Off')}`)

  const tabs: { id: TenantTab; label: string }[] = [
    { id: 'overview', label: t('Overview') },
    { id: 'subscription', label: t('Subscription') },
    { id: 'users', label: t('Users') },
    { id: 'requests', label: t('Requests and tickets') },
    { id: 'customizations', label: t('Customizations') },
    { id: 'history', label: t('History') },
  ]

  const also = [
    crHref('billing') ? { to: crHref('billing') as string, title: t('Billing'), caption: t('Every platform invoice') } : null,
    crHref('tickets') ? { to: crHref('tickets') as string, title: t('Tickets'), caption: t('Every ticket on the platform') } : null,
    crHref('support')
      ? { to: `${crHref('support') as string}?tenant=${encodeURIComponent(tenant.id)}`, title: t('Start a support session'), caption: t('With a ticket, a reason and a time limit') }
      : null,
    crHref('audit') ? { to: crHref('audit') as string, title: t('Audit log'), caption: t('Every platform action, with its reason') } : null,
  ].filter((x): x is { to: string; title: string; caption: string } => x !== null)

  return (
    <>
      <TenantHeader
        title={text.name(tenant)}
        subtitle={subtitle}
        action={accessButton ? <span className="hidden desktop:inline-flex">{accessButton}</span> : undefined}
      />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as TenantTab)}>
        <TabList label={t('View')}>
          {tabs.map((x) => (
            <Tab key={x.id} id={x.id}>
              {x.label}
            </Tab>
          ))}
        </TabList>
      </Tabs>

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Details')}>
            {lines.length ? (
              lines.map(({ key, ...row }) => <CrRecordRow key={key} {...row} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('The tenant')}>
            <CrStatRow label={t('CR number')} value={data.crNumber ?? '—'} mono />
            <CrStatRow label={t('VAT number')} value={data.vatNumber ?? '—'} mono />
            <CrStatRow label={t('Owner')} value={data.owner ? text.name(data.owner) : '—'} />
            <CrStatRow label={t('Mobile')} value={data.ownerMobile ?? '—'} mono />
          </CrPanel>

          <CrPanel title={t('Control')}>
            {controls.supportAccess !== null ? (
              <CrSwitchRow
                label={t("Support access with the owner's permission")}
                note={
                  data.supportSessionMinutes !== null
                    ? fill(t('Each time · {minutes} minutes'), { minutes: data.supportSessionMinutes })
                    : undefined
                }
                on={controls.supportAccess}
                disabled={!demo || busy === 'support_access'}
                onToggle={() => control('support_access', !controls.supportAccess, t("Support access with the owner's permission"))}
              />
            ) : null}
            {controls.betaFeatures !== null ? (
              <CrSwitchRow
                label={t('Beta features')}
                on={controls.betaFeatures}
                disabled={!demo || busy === 'beta_features'}
                onToggle={() => control('beta_features', !controls.betaFeatures, t('Beta features'))}
              />
            ) : null}
            <CrSwitchRow
              label={t('Pause the account')}
              note={t('For non-payment or a breach of the terms')}
              on={controls.suspended}
              onToggle={() => setStatusDrawer(true)}
            />
          </CrPanel>

          {also.length ? (
            <CrPanel title={t('Also')}>
              {also.map((x) => (
                <CrLinkRow key={x.to} to={x.to} title={x.title} caption={x.caption} />
              ))}
            </CrPanel>
          ) : null}
        </div>
      </div>

      {accessButton ? <CrMobileActionBar>{accessButton}</CrMobileActionBar> : null}

      <StatusDrawer open={statusDrawer} onClose={() => setStatusDrawer(false)} data={data} />
    </>
  )
}

/** Pause or resume the account, with the reason the platform audit records.
 *  A reason is required to pause; resuming takes one optionally. */
function StatusDrawer({ open, onClose, data }: { open: boolean; onClose: () => void; data: CrTenantDetail }) {
  const { t } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const say = useUndoToast()
  const { setStatus } = useCrTenantsActions()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const pausing = !data.controls.suspended

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pausing && !reason.trim()) return setError(t('Write why the account is paused.'))
    setError(null)
    try {
      const done = await setStatus.mutateAsync({
        tenantId: data.tenant.id,
        input: {
          status: pausing ? 'suspended' : 'active',
          reason,
          version: data.version,
          previousReason: data.statusReason,
        },
        actor: { name: userName },
      })
      say(`${text.name(data.tenant)} · ${pausing ? t('Account paused') : t('Account resumed')}`, done.undo)
      setReason('')
      onClose()
    } catch {
      setError(t('The account was not changed. Try again.'))
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={pausing ? t('Pause the account') : t('Resume the account')}
      width="w-full desktop:w-[440px]"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <p className="m-0 text-sm text-muted">
          {pausing
            ? t('Nobody at the tenant can sign in while the account is paused. Their records are kept.')
            : t('The tenant can sign in again as soon as the account is resumed.')}
        </p>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{pausing ? t('Reason') : t('Reason (optional)')}</span>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(error) || undefined} maxLength={500} />
        </label>
        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" size="lg" loading={setStatus.isPending} className="mt-2 w-full">
          {pausing ? t('Pause the account') : t('Resume the account')}
        </Button>
      </form>
    </Drawer>
  )
}
