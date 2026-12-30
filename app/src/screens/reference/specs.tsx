/** Reference gallery — The three documentation pages: FlowSpec, the screen
 *  index and the RBAC spec.
 *
 *  Re-exported from `./index.tsx`; see there for what these galleries are. */
import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SCREENS } from '@/data/generated/screens'
import { ROLES, PERMS } from '@/data/generated/rbac'
import { PageHeader, Section } from './shared'

// ---------------------------------------------------------------------------
// 26. FlowSpec (Documentation)
// ---------------------------------------------------------------------------
export function FlowSpec() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const flows = [
    {
      name: 'Job Card Lifecycle',
      icon: 'Wrench',
      steps: ['Check-In', 'Inspection', 'Estimate', 'Approval', 'Repair', 'QC', 'Invoice', 'Delivery'],
      triggers: ['Walk-in', 'Appointment', 'Towing'],
      notifications: ['Customer SMS on status change', 'Manager email on approval needed', 'Technician push on assignment'],
    },
    {
      name: 'Procurement Flow',
      icon: 'ShoppingCart',
      steps: ['Requisition', 'Quote Request', 'Quote Compare', 'PO Create', 'Supplier Confirm', 'Receive', 'Invoice Match'],
      triggers: ['Low stock alert', 'Manual request', 'Auto-reorder'],
      notifications: ['Supplier email on PO', 'Storekeeper push on delivery', 'Accountant on invoice match'],
    },
    {
      name: 'Customer Onboarding',
      icon: 'UserPlus',
      steps: ['Registration', 'Verification', 'Vehicle Add', 'First Appointment'],
      triggers: ['Portal signup', 'Walk-in registration', 'Referral'],
      notifications: ['Welcome SMS', 'Email verification', 'First visit reminder'],
    },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Flow Specification')}>
      <PageHeader icon="GitBranch" title="Flow Specification" subtitle="Cross-screen workflow specifications" />
      {flows.map(flow => (
        <Card key={flow.name} className="p-5">
          <CardHeader icon={flow.icon} title={t(flow.name)} />
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-heading">{t('Workflow Steps')}</h2>
              <div className={`flex items-center gap-1 overflow-x-auto ${isMobile ? 'flex-wrap' : ''}`}>
                {flow.steps.map((step, i) => (
                  <div key={step} className="flex items-center gap-1">
                    <span className="whitespace-nowrap rounded-full bg-salis-blue/[.08] px-3 py-1 text-xs font-medium text-salis-blue">
                      {t(step)}
                    </span>
                    {i < flow.steps.length - 1 && <Icon name="ChevronRight" size={12} className="flex-shrink-0 text-muted" />}
                  </div>
                ))}
              </div>
            </div>
            <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-muted">{t('Triggers')}</h3>
                <ul className="flex flex-col gap-1">
                  {flow.triggers.map(tr => (
                    <li key={tr} className="flex items-center gap-2 text-sm text-body">
                      <Icon name="Zap" size={12} className="text-salis-orange-ink" /> {t(tr)}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-muted">{t('Notifications')}</h3>
                <ul className="flex flex-col gap-1">
                  {flow.notifications.map(n => (
                    <li key={n} className="flex items-center gap-2 text-sm text-body">
                      <Icon name="Bell" size={12} className="text-salis-blue" /> {t(n)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 27. Index (Documentation)
// ---------------------------------------------------------------------------
const GROUP_TITLES: Record<string, string> = {
  aianalytics: 'AI Analytics',
  aiassistant: 'AI Assistant',
  bidashboard: 'BI Dashboard',
  crmcalendar: 'CRM Calendar',
  crmtasks: 'CRM Tasks',
  error404: 'Error 404',
  hrpayroll: 'HR Payroll',
  'hr-reports': 'HR Reports',
  obddiagnostics: 'OBD Diagnostics',
  oemintegrations: 'OEM Integrations',
  otpverification: 'OTP Verification',
  rbacspec: 'RBAC Spec',
  smscampaigns: 'SMS Campaigns',
  ssologin: 'SSO Login',
}

/** The group label ScreenIndex derives for a screen: its family by name, or
 *  its route prefix capitalised. Exported because the label reaches `t()` by
 *  variable — `ar-supplement.ts` holds its Arabic — and the supplement's
 *  rot-guard (tests/i18n-supplement.test.ts) recreates this derivation to
 *  vouch for those keys. */
export function deriveGroupLabel(route: string, name: string): string {
  const prefix = route.split('/').filter(Boolean)[0] ?? 'root'
  return name.startsWith('UI.') ? 'UI Patterns'
    : name.startsWith('CustomerApp.') ? 'Customer App'
    : name.startsWith('PartsNetwork.') ? 'Parts Network'
    : name.startsWith('PublicPortal.') ? 'Public Portal'
    : name.startsWith('ProcurementPortal.') ? 'Procurement'
    : prefix === 'ui' ? 'UI Patterns'
    : GROUP_TITLES[prefix] ?? prefix.charAt(0).toUpperCase() + prefix.slice(1).replace(/-/g, ' ')
}

export function ScreenIndex() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [search, setSearch] = useState('')

  // Group screens by route prefix
  const groups: Record<string, typeof SCREENS[number][]> = {}
  for (const screen of SCREENS) {
    const group = deriveGroupLabel(screen.route, screen.name)
    if (!groups[group]) groups[group] = []
    groups[group].push(screen)
  }

  const filtered = search
    ? Object.fromEntries(
        Object.entries(groups)
          .map(([g, screens]) => [g, screens.filter(s =>
            s.name.toLowerCase().includes(search.toLowerCase()) ||
            s.route.toLowerCase().includes(search.toLowerCase()) ||
            (s.purpose ?? '').toLowerCase().includes(search.toLowerCase())
          )])
          .filter(([, screens]) => (screens as typeof SCREENS[number][]).length > 0)
      )
    : groups

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Screen Index')}>
      <PageHeader
        icon="BookOpen"
        title={t('Screen Index')}
        subtitle={`${SCREENS.length} ${t('screens across')} ${Object.keys(groups).length} ${t('modules')}`}
      />
      <Card className="p-4">
        <Input
          placeholder={t('Search screens...')}
          icon={<Icon name="Search" size={16} className="text-muted" />}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </Card>
      <div className="flex flex-col gap-4">
        {Object.entries(filtered as Record<string, typeof SCREENS[number][]>).sort(([a], [b]) => a.localeCompare(b)).map(([group, screens]) => (
          <Card key={group} className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-heading">{t(group)}</h2>
              <Badge background="var(--tint-blue)" color="var(--salis-blue)">{screens.length}</Badge>
            </div>
            <div className={`grid gap-2 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'}`}>
              {screens.map(s => (
                <a
                  key={s.name}
                  href={s.route}
                  className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-body no-underline transition-colors hover:border-salis-blue hover:bg-salis-blue/[.04]"
                >
                  <Icon name={s.hasMobile ? 'Smartphone' : 'Monitor'} size={14} className="flex-shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p translate="no" className="truncate text-sm font-medium text-heading">{s.name}</p>
                    <p translate="no" className="truncate text-xs text-muted">{s.purpose ?? s.route}</p>
                  </div>
                  <Icon name="ChevronRight" size={12} className="flex-shrink-0 text-muted" />
                </a>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 28. RBACSpec (Documentation)
// ---------------------------------------------------------------------------
/** The role chip: the role's own colour as a tint, with the ink that
 *  clears AA on it, so the glyph reads in both themes. */
const ROLE_TONES: Record<string, { bg: string; fg: string }> = {
  'var(--salis-blue)': { bg: 'var(--tint-blue)', fg: 'var(--blue-ink)' },
  'var(--salis-navy)': { bg: 'var(--tint-navy)', fg: 'var(--text-heading)' },
  'var(--salis-blue-bright)': { bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
  'var(--salis-orange)': { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}
const ROLE_TONE_FALLBACK = { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }

export function RBACSpec() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const modules = Object.keys(PERMS)

  const ACTION_LABELS: Record<string, string> = {
    v: 'View', c: 'Create', e: 'Edit', d: 'Delete', a: 'Approve', x: 'Export',
  }
  /* A tint and the ink that clears AA on it — in both themes. The old
     alphas were mixed by hand and the export cell's cyan sat under a light
     fill, so the letter was the only thing left to read it. */
  const ACTION_COLORS: Record<string, [string, string]> = {
    v: ['var(--tint-blue)', 'var(--blue-ink)'],
    c: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
    e: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
    d: ['var(--tint-neutral)', 'var(--text-muted)'],
    a: ['var(--tint-navy)', 'var(--blue-ink)'],
    x: ['var(--row-hover)', 'var(--text-primary)'],
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('RBAC Specification')}>
      <PageHeader
        icon="Shield"
        title={t('RBAC Specification')}
        subtitle={`${ROLES.length} ${t('roles')}, ${modules.length} ${t('modules')}, 6 ${t('actions')}`}
      />

      {/* Role overview */}
      <Section title={t('Roles')}>
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'}`}>
          {ROLES.map(role => {
            const tone = ROLE_TONES[role.color] ?? ROLE_TONE_FALLBACK
            return (
              <div key={role.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <span
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
                  style={{ background: tone.bg }}
                >
                  <Icon name={role.icon} size={18} style={{ color: tone.fg }} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-heading">{language === 'ar' ? role.ar : role.label}</p>
                  <p className="text-xs text-muted">
                    {t('Scope')}: {t(role.scope)} &middot; {t('Limit')}:{' '}
                    {role.limit === null ? t('Unlimited') : <Money sar={role.limit ?? 0} />}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      {/* Permission matrix */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg font-bold text-heading">{t('Permission Matrix')}</h2>
          <p className="mt-0.5 text-xs text-muted">{t('Module access by role (v=View c=Create e=Edit d=Delete a=Approve x=Export)')}</p>
        </div>
        <ScrollRegion label={t('Permission Matrix')}>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-inset">
                <th className="sticky start-0 z-[1] bg-inset px-3 py-2 text-start font-semibold text-heading">{t('Module')}</th>
                {ROLES.map(r => (
                  <th key={r.id} className="whitespace-nowrap px-2 py-2 text-center font-semibold text-heading">
                    <div className="flex flex-col items-center gap-0.5">
                      <Icon
                        name={r.icon}
                        size={14}
                        style={{ color: (ROLE_TONES[r.color] ?? ROLE_TONE_FALLBACK).fg }}
                      />
                              <span translate="no" className="text-[10px]">{r.id}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modules.map(mod => (
                <tr key={mod} className="border-b border-border last:border-0">
                  <td translate="no" className="sticky start-0 z-[1] bg-card px-3 py-2 font-medium capitalize text-heading">{mod}</td>
                  {ROLES.map(r => {
                    const perms = PERMS[mod]?.[r.id] ?? ''
                    return (
                      <td key={r.id} className="px-2 py-2 text-center">
                        {perms ? (
                          <div className="flex flex-wrap justify-center gap-0.5">
                            {perms.split('').map(p => {
                              const [bg, fg] = ACTION_COLORS[p] ?? ['var(--tint-neutral)', 'var(--text-muted)']
                              return (
                                <span key={p} className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold" style={{ background: bg, color: fg }} title={t(ACTION_LABELS[p])}>
                                  {p}
                                </span>
                              )
                            })}
                          </div>
                        ) : (
                          <span className="text-muted">&mdash;</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>

      {/* Action legend */}
      <Section title={t('Action Legend')}>
        <div className="flex flex-wrap gap-3">
          {Object.entries(ACTION_LABELS).map(([key, label]) => {
            const [bg, fg] = ACTION_COLORS[key] ?? ['var(--tint-neutral)', 'var(--text-muted)']
            return (
              <div key={key} className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold" style={{ background: bg, color: fg }}>
                  {key}
                </span>
                <span className="text-sm text-body">{t(label)}</span>
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}
