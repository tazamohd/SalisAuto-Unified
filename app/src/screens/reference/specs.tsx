/** Reference gallery — The three documentation pages: FlowSpec, the screen
 *  index and the RBAC spec.
 *
 *  Re-exported from `./index.tsx`; see there for what these galleries are. */
import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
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

/** Screen-index group titles, keyed by route prefix (and the five name-branches
 *  below that cut across prefixes).
 *
 *  Written out rather than derived from the slug: a derived label is a string
 *  no source file carries, so neither the literal-presence guards
 *  (tests/i18n-supplement, ar-coverage) nor check-i18n can see it — and a slug
 *  like `aianalytics` title-cases into a non-word. A new route prefix with no
 *  entry here falls back to the title-cased slug so the index still groups it;
 *  that fallback label has no translation, so the Arabic audit and
 *  tests/component/reference-arabic.test.tsx fail until an entry and its
 *  dictionary line land together.
 *
 *  Thirteen slugs are curated into proper names (AI Analytics, SSO Login, …);
 *  every other label is byte-identical to what the derivation produced. */
const GROUP_TITLES: Record<string, string> = {
  "account-locked": "Account locked",
  "advanced-settings": "Advanced settings",
  "agent-dashboard": "Agent dashboard",
  "agent-registry": "Agent registry",
  "ai-automation": "Ai automation",
  "aianalytics": "AI Analytics",
  "aiassistant": "AI Assistant",
  "appointment-calendar": "Appointment calendar",
  "appointments": "Appointments",
  "approval-inbox": "Approval inbox",
  "audit-log": "Audit log",
  "automation-rules": "Automation rules",
  "backup": "Backup",
  "bank-reconciliation": "Bank reconciliation",
  "bidashboard": "BI Dashboard",
  "biometric-setup": "Biometric setup",
  "branches": "Branches",
  "call-center": "Call center",
  "campaigns": "Campaigns",
  "canned-jobs": "Canned jobs",
  "chart-of-accounts": "Chart of accounts",
  "conversation-history": "Conversation history",
  "cookie-policy": "Cookie policy",
  "create-pin": "Create pin",
  "crmcalendar": "CRM Calendar",
  "crmtasks": "CRM Tasks",
  "custom-reports": "Custom reports",
  "customer-app": "Customer App",
  "customer-approval": "Customer approval",
  "customer-detail": "Customer detail",
  "customer-feedback": "Customer feedback",
  "customer-portal": "Customer portal",
  "customer-register": "Customer register",
  "customer-segments": "Customer segments",
  "customers": "Customers",
  "dashboard": "Dashboard",
  "declined-jobs": "Declined jobs",
  "departments": "Departments",
  "diagnostic-report": "Diagnostic report",
  "email-marketing": "Email marketing",
  "error404": "Error 404",
  "estimate-detail": "Estimate detail",
  "estimates": "Estimates",
  "executive-reports": "Executive reports",
  "expenses": "Expenses",
  "financial-reports": "Financial reports",
  "financial-statements": "Financial statements",
  "fleet-contract": "Fleet contract",
  "fleet-management": "Fleet management",
  "flow-spec": "Flow spec",
  "forgot-password": "Forgot password",
  "global-search": "Global search",
  "hrpayroll": "HR Payroll",
  "index": "Index",
  "insurance-reports": "Insurance reports",
  "integrations": "Integrations",
  "inventory": "Inventory",
  "inventory-reports": "Inventory reports",
  "invite-acceptance": "Invite acceptance",
  "invoice-create": "Invoice create",
  "invoice-detail": "Invoice detail",
  "invoice-preview": "Invoice preview",
  "invoices": "Invoices",
  "job-card-detail": "Job card detail",
  "job-cards": "Job cards",
  "job-detail": "Job detail",
  "journal-entries": "Journal entries",
  "kiosk-check-in": "Kiosk check in",
  "knowledge-base": "Knowledge base",
  "language-selection": "Language selection",
  "lead-detail": "Lead detail",
  "lead-pipeline": "Lead pipeline",
  "loan-reports": "Loan reports",
  "login": "Login",
  "logout-confirmation": "Logout confirmation",
  "maintenance": "Maintenance",
  "ml-fraud-detection": "Ml fraud detection",
  "model-settings": "Model settings",
  "native": "Native",
  "neural-network-prediction": "Neural network prediction",
  "notification-center": "Notification center",
  "obddiagnostics": "OBD Diagnostics",
  "oemintegrations": "OEM Integrations",
  "onboarding": "Onboarding",
  "operational-reports": "Operational reports",
  "opportunities": "Opportunities",
  "organization-selection": "Organization selection",
  "organizations": "Organizations",
  "otpverification": "OTP Verification",
  "parts-network": "Parts network",
  "parts-supply-network": "Parts supply network",
  "payments": "Payments",
  "privacy-policy": "Privacy policy",
  "procurement-portal": "Procurement portal",
  "profile": "Profile",
  "profile-completion": "Profile completion",
  "prompt-library": "Prompt library",
  "public-portal": "Public Portal",
  "purchase-order": "Purchase order",
  "rbacspec": "RBAC Spec",
  "receipts": "Receipts",
  "region-selection": "Region selection",
  "register": "Register",
  "reports": "Reports",
  "reports-analytics": "Reports analytics",
  "reset-password": "Reset password",
  "role-selection": "Role selection",
  "roles-permissions": "Roles permissions",
  "sales-reports": "Sales reports",
  "session-expired": "Session expired",
  "settings": "Settings",
  "smart-damage-assessment": "Smart damage assessment",
  "smscampaigns": "SMS Campaigns",
  "social-login": "Social login",
  "splash": "Splash",
  "ssologin": "SSO Login",
  "subscription": "Subscription",
  "super-admin": "Super admin",
  "supplier-portal": "Supplier portal",
  "system-integrations": "System integrations",
  "tax-management": "Tax management",
  "technician-kb": "Technician kb",
  "technician-portal": "Technician portal",
  "technician-schedule": "Technician schedule",
  "technicians": "Technicians",
  "templates": "Templates",
  "terms-conditions": "Terms conditions",
  "two-factor-verification": "Two factor verification",
  "ui-patterns": "UI Patterns",
  "unauthorized": "Unauthorized",
  "users-teams": "Users teams",
  "vehicle-detail": "Vehicle detail",
  "vehicles": "Vehicles",
  "voice-command-interface": "Voice command interface",
  "voice-commands": "Voice commands",
  "welcome": "Welcome",
  "whats-app-campaigns": "Whats app campaigns",
  "workflow-builder": "Workflow builder",
  "workshop-check-in": "Workshop check in",
  "workshop-delivery": "Workshop delivery",
  "workshop-estimate": "Workshop estimate",
  "workshop-inspection": "Workshop inspection",
  "workshop-qc": "Workshop qc",
  "workshop-reports": "Workshop reports",
  "workshop-signature": "Workshop signature",
  "workspace-selection": "Workspace selection",
}

// ---------------------------------------------------------------------------
// 27. Index (Documentation)
// ---------------------------------------------------------------------------
export function ScreenIndex() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [search, setSearch] = useState('')

  // Group screens by route prefix, titled from GROUP_TITLES above
  const groups: Record<string, typeof SCREENS[number][]> = {}
  for (const screen of SCREENS) {
    const prefix = screen.route.split('/').filter(Boolean)[0] ?? 'root'
    // Group UI pattern screens together
    const key = screen.name.startsWith('UI.') ? 'ui-patterns'
      : screen.name.startsWith('CustomerApp.') ? 'customer-app'
      : screen.name.startsWith('PartsNetwork.') ? 'parts-network'
      : screen.name.startsWith('PublicPortal.') ? 'public-portal'
      : screen.name.startsWith('ProcurementPortal.') ? 'procurement-portal'
      : prefix === 'ui' ? 'ui-patterns'
      : prefix
    const group = GROUP_TITLES[key] ?? (key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '))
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
      <PageHeader icon="BookOpen" title="Screen Index" subtitle={<>{SCREENS.length} {t('screens across')} {Object.keys(groups).length} {t('modules')}</>} />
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
                    {/* Quoted from the registry, not translated: the screen names
                      * and routes this index navigates by are identifiers the
                      * router matches (EndpointRef marks gap-notice collections
                      * the same way), and the purpose lines are the design
                      * bundle's own one-line descriptions, quoted verbatim the
                      * way a spec quotes its source. Translating either would
                      * hide the string a reader must match elsewhere. */}
                    <p className="truncate text-sm font-medium text-heading" translate="no">{s.name}</p>
                    <p className="truncate text-xs text-muted" translate="no">{s.purpose ?? s.route}</p>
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
export function RBACSpec() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const modules = Object.keys(PERMS)

  const ACTION_LABELS: Record<string, string> = {
    v: 'View', c: 'Create', e: 'Edit', d: 'Delete', a: 'Approve', x: 'Export',
  }
  const ACTION_COLORS: Record<string, [string, string]> = {
    v: ['var(--tint-blue)', 'var(--salis-blue)'],
    c: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
    e: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
    d: ['var(--tint-neutral)', 'var(--text-muted)'],
    a: ['rgba(10,94,215,.15)', 'var(--salis-blue)'],
    x: ['rgba(56,189,248,.1)', 'var(--chart-3)'],
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('RBAC Specification')}>
      <PageHeader icon="Shield" title="RBAC Specification" subtitle={<>{ROLES.length} {t('roles')}, {modules.length} {t('modules')}, 6 {t('actions')}</>} />

      {/* Role overview */}
      <Section title="Roles">
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'}`}>
          {ROLES.map(role => (
            <div key={role.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full" style={{ background: `${role.color}20` }}>
                <Icon name={role.icon} size={18} style={{ color: role.color }} />
              </span>
              <div className="min-w-0 flex-1">
                {/* The role name in the session's language (data-level Arabic,
                  * the way SessionProvider resolves roleLabel), beside the
                  * role id, which is the identifier the matrix and the JWT
                  * claim match — untranslated, like the module ids below. */}
                <p className="text-sm font-semibold text-heading">{rtl ? role.ar : role.label}</p>
                <p className="text-xs text-muted">{t('Scope')}: <span translate="no">{role.scope}</span> &middot; {t('Limit')}: {role.limit === null ? t('Unlimited') : `SAR ${(role.limit ?? 0).toLocaleString()}`}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Permission matrix */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg font-bold text-heading">{t('Permission Matrix')}</h2>
          <p className="mt-0.5 text-xs text-muted">{t('Module access by role (v=View c=Create e=Edit d=Delete a=Approve x=Export)')}</p>
        </div>
        <ScrollRegion label="Permission Matrix">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-inset">
                <th className="sticky start-0 z-[1] bg-inset px-3 py-2 text-start font-semibold text-heading">{t('Module')}</th>
                {ROLES.map(r => (
                  <th key={r.id} className="whitespace-nowrap px-2 py-2 text-center font-semibold text-heading">
                    <div className="flex flex-col items-center gap-0.5">
                      <Icon name={r.icon} size={14} style={{ color: r.color }} />
                      <span className="text-[10px]" translate="no">{r.id}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modules.map(mod => (
                <tr key={mod} className="border-b border-border last:border-0">
                  <td className="sticky start-0 z-[1] bg-card px-3 py-2 font-medium capitalize text-heading" translate="no">{mod}</td>
                  {ROLES.map(r => {
                    const perms = PERMS[mod]?.[r.id] ?? ''
                    return (
                      <td key={r.id} className="px-2 py-2 text-center">
                        {perms ? (
                          <div className="flex flex-wrap justify-center gap-0.5">
                            {perms.split('').map(p => {
                              const [bg, fg] = ACTION_COLORS[p] ?? ['var(--tint-neutral)', 'var(--text-muted)']
                              return (
                                <span key={p} className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold" style={{ background: bg, color: fg }} title={t(ACTION_LABELS[p] ?? p)}>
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
      <Section title="Action Legend">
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
