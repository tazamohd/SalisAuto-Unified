import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { orgDecisionsEditor, type OrgDecisionEditorRow } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '@/screens/registry/writes'
import { Pill, formatHalalas, halalasToSarInput, sarInputToHalalas } from '../compliance/shared'
import { Instant, LiveOnlyNotice, errorMessage } from './admin-shared'

/** One of the organization's payment terms, as the picker for D-002 names it. */
type PaymentTerm = RowOf<'paymentTerms'>

/** The organization's `[D]` decisions (BLK-013 wave 2, pack AH), mounted as a
 *  section of Advanced Settings.
 *
 *  The values an organization actually decides live in `org_decisions`,
 *  catalogued by `ORG_DECISIONS` in `@salis/contract` — fiscal year start
 *  (D-001), KPI targets (D-010…D-015), reporting and work time zones, lapsing
 *  and service intervals, the reorder lead time, calibration and waste limits.
 *  They are distinct from the workshop settings above them on that screen
 *  (`org_settings`: phone, hours, invoice wording).
 *
 *  It is a generic editor driven by that catalog, not a form per key:
 *
 *  - Each row's input comes from `input`, which the server derives from the
 *    key's own Zod schema — an integer with its bounds and unit (SAR for
 *    halalas, percent for basis points, stars for tenths, a month picker), a
 *    time-zone field, or JSON for a structured value. A key another change
 *    adds to the catalog appears here with a typed input and no edit to this
 *    file.
 *  - Module-gated per key: the list holds only the keys this role may view
 *    (`<module>:v`), and a row is editable only where `editable` says the role
 *    holds `<module>:e`. Everywhere else it is shown read-only with the
 *    module that governs it.
 *  - "Not configured" is a state, never a default: an unset key says so and
 *    names its decision id; clearing a key (DELETE) returns it to that state.
 *
 *  Saving invalidates every query, because any screen may read a key — the
 *  KPI Dashboard's targets, the finance period basis, the heatmap zone. */

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

/** Titles and descriptions for the catalog keys this build knows, as literals
 *  so both reach the Arabic dictionary. A key added later falls back to its
 *  own `description` from the server. */
/** A setting's display copy. `unset` says what an unconfigured key means when
 *  it is not "nothing is assumed" — the workshop stage gates are on until a
 *  garage switches them off. */
type SettingCopy = { title: string; description: string; unset?: string }

function useSettingCopy(): Record<string, SettingCopy> {
  const { t } = usePreferences()
  const gateOn = t('Not set: this check is on.')
  return {
    'finance.fiscalYearStartMonth': { title: t('Financial year start month'), description: t('The calendar month the financial year starts in. Fiscal periods on the finance and BI screens are computed from it.') },
    'finance.defaultPaymentTermId': { title: t('Default payment terms'), description: t('The payment term that sets the due date of the invoices raised. Unset, each invoice carries the due date it was raised with.') },
    'kpi.monthlyRevenueTargetHalalas': { title: t('Monthly revenue target'), description: t('Revenue the ledger should recognise in a month.') },
    'kpi.monthlyJobsOpenedTarget': { title: t('Monthly job cards target'), description: t('Job cards the workshop aims to open in a month.') },
    'kpi.averageInvoiceTargetHalalas': { title: t('Average invoice target'), description: t('Target average value of an invoice raised in a month.') },
    'kpi.collectionRateTargetBps': { title: t('Collection rate target'), description: t('Target share of a month’s invoiced value that is collected.') },
    'kpi.customerRatingTargetTenths': { title: t('Customer rating target'), description: t('Target average customer rating in a month, in stars.') },
    'kpi.netMarginTargetBps': { title: t('Net margin target'), description: t('Target net income as a share of revenue in a month.') },
    'bi.reportingTimeZone': { title: t('Reporting time zone'), description: t('The time zone weekday and hour reports are read in.') },
    'crm.lapsedCustomerDays': { title: t('Lapsing customer threshold'), description: t('Days since a customer’s last invoice after which they count as lapsing.') },
    'procurement.reorderLeadTimeDays': { title: t('Reorder lead time'), description: t('Days between an automatic reorder and the date the goods are needed by.') },
    'portal.serviceIntervalDays': { title: t('Service interval'), description: t('Days after a vehicle’s last recorded service at which the next service is due.') },
    'hr.timeZone': { title: t('Workshop time zone'), description: t('The time zone work dates and clock times are recorded in.') },
    'quality.calibrationDueSoonDays': { title: t('Calibration due-soon window'), description: t('Days before a tool’s next calibration date that it counts as due soon.') },
    'environment.monthlyWasteLimits': { title: t('Monthly waste limits'), description: t('The most of each waste type the permit allows to be disposed of per calendar month.') },
    /* Workshop flow stage gates (D-214..D-218): on until switched off. */
    'workshop.gateCheckInComplete': { title: t('Inspection waits for a complete check-in'), description: t('A job card cannot leave check-in until the odometer, the fuel level and the complaint are recorded. An owner or manager may make a written exception. On unless switched off.'), unset: gateOn },
    'workshop.gateInspectionComplete': { title: t('Estimate waits for a complete inspection'), description: t('A job card cannot leave inspection until every inspection point has a result. An owner or manager may make a written exception. On unless switched off.'), unset: gateOn },
    'workshop.gateFindingsReviewed': { title: t('Hold inspection for supervisor checks'), description: t('A job card cannot leave inspection while a finding is still waiting on a supervisor check. On unless switched off.'), unset: gateOn },
    'workshop.gateCustomerApproval': { title: t('Repair waits for customer approval'), description: t('Repair starts once the shop has approved the estimate and the customer has signed it; the card then moves to repair by itself. On unless switched off.'), unset: gateOn },
    'workshop.gateWorkDone': { title: t('Quality check waits for the work to stop'), description: t('A job card cannot go to quality check while a job timer is running or paused on it, a hold is open, or an approved line is not marked done. On unless switched off.'), unset: gateOn },
    'workshop.gateInvoiceIssued': { title: t('Invoiced waits for an issued invoice'), description: t('A job card stays at delivery until its invoice is issued; issuing it moves the card on by itself. On unless switched off.'), unset: gateOn },
    'workshop.gatePaidAndSignedOff': { title: t('Closing waits for payment and sign-off'), description: t('A job card closes once its invoice is paid in full and the delivery is signed off, by itself when the last of the two happens. On unless switched off.'), unset: gateOn },
    'workshop.gateQcRecorded': { title: t('Leaving quality check needs a recorded result'), description: t('A job card goes to delivery only on a recorded pass with every checklist item passed, and back to repair only on a recorded return with its reason. Passing still needs approval and a second person. On unless switched off.'), unset: gateOn },
    'workshop.gatePassRequiresPayment': { title: t('Gate pass waits for payment'), description: t('The gate pass that lets the vehicle out is issued only once every issued invoice on the job card is paid in full. Switch off to release vehicles on account, for fleet or insurance customers. On unless switched off.'), unset: gateOn },
    'workshop.qcChecklist': { title: t('Quality check items'), description: t('The items quality control checks on every car, each with a key, an English label and an Arabic label.'), unset: t('Not set: the six standard items are used.') },
  }
}

/** Basis points ↔ a percent the user types, by string so no float creeps in. */
function percentToBps(input: string): number | null {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim())
  if (!match) return null
  const bps = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'))
  return match[1] === '-' ? -bps : bps
}

function bpsToPercent(bps: number): string {
  const sign = bps < 0 ? '-' : ''
  const abs = Math.abs(bps)
  const fraction = abs % 100
  return `${sign}${Math.floor(abs / 100)}${fraction ? `.${String(fraction).padStart(2, '0')}` : ''}`
}

function tenthsFromInput(input: string): number | null {
  const match = /^(\d+)(?:\.(\d))?$/.exec(input.trim())
  return match ? Number(match[1]) * 10 + Number(match[2] ?? '0') : null
}

/** The stored value as the field shows it for editing. */
function toField(row: OrgDecisionEditorRow): string {
  const value = row.value
  if (value === null || value === undefined) return ''
  const input = row.input
  if (input.kind === 'json') return JSON.stringify(value, null, 2)
  if (input.kind === 'text' || input.kind === 'paymentTerm' || input.kind === 'boolean') return String(value)
  const n = Number(value)
  if (input.unit === 'halalas') return halalasToSarInput(n)
  if (input.unit === 'bps') return bpsToPercent(n)
  if (input.unit === 'tenths') return (n / 10).toFixed(1)
  return String(n)
}

/** A field back to the value `PUT /org-decisions/:key` stores, or an error. */
function fromField(row: OrgDecisionEditorRow, raw: string, t: (s: string) => string): { value: unknown } | { error: string } {
  const input = row.input
  if (input.kind === 'json') {
    try {
      return { value: JSON.parse(raw) as unknown }
    } catch {
      return { error: t('Not valid JSON.') }
    }
  }
  if (input.kind === 'boolean') {
    return raw === 'true' || raw === 'false' ? { value: raw === 'true' } : { error: t('Choose On or Off.') }
  }
  if (input.kind === 'text') return raw.trim() ? { value: raw.trim() } : { error: t('Enter a value.') }
  if (input.kind === 'paymentTerm') return raw.trim() ? { value: raw.trim() } : { error: t('Choose a payment term.') }
  let n: number | null
  if (input.unit === 'halalas') n = sarInputToHalalas(raw)
  else if (input.unit === 'bps') n = percentToBps(raw)
  else if (input.unit === 'tenths') n = tenthsFromInput(raw)
  else n = /^-?\d+$/.test(raw.trim()) ? Number(raw.trim()) : null
  if (n === null) return { error: t('Enter a number in the unit shown.') }
  if ((input.min !== null && n < input.min) || (input.max !== null && n > input.max)) return { error: t('Outside the allowed range.') }
  return { value: n }
}

function UnitHint({ row }: { row: OrgDecisionEditorRow }) {
  const { t } = usePreferences()
  const input = row.input
  if (input.kind === 'json') return <>{t('JSON, checked against the setting’s schema when saved')}</>
  if (input.kind === 'boolean') return null
  if (input.kind === 'paymentTerm') return <>{t('One of the organization’s payment terms')}</>
  if (input.kind === 'text') return <>{input.format === 'timeZone' ? t('An IANA time zone, e.g. Asia/Riyadh') : t('Text')}</>
  const unit =
    input.unit === 'halalas' ? t('SAR (riyals)')
      : input.unit === 'bps' ? t('Percent')
        : input.unit === 'tenths' ? t('Stars (one decimal)')
          : input.unit === 'days' ? t('Days')
            : input.unit === 'minutes' ? t('Minutes')
              : input.unit === 'month' ? t('Month')
                : t('Whole number')
  return <>{unit}</>
}

function DisplayValue({ row, terms }: { row: OrgDecisionEditorRow; terms: readonly PaymentTerm[] }) {
  const { t, language } = usePreferences()
  if (!row.configured) return <span className="text-muted">—</span>
  const input = row.input
  const value = row.value
  if (input.kind === 'paymentTerm') {
    const term = terms.find((pt) => rowId(pt) === String(value))
    const name = term ? (language === 'ar' && term.nameAr ? term.nameAr : term.name) : String(value)
    return <span className="font-medium text-heading">{name}</span>
  }
  if (input.kind === 'json') {
    return (
      <code dir="ltr" className="block max-h-32 overflow-auto whitespace-pre-wrap rounded bg-inset px-2 py-1 font-mono text-[11.5px] text-body">
        {JSON.stringify(value)}
      </code>
    )
  }
  if (input.kind === 'boolean') {
    return (
      <span className="font-semibold text-heading" data-testid="setting-value">
        {t(value === true ? 'On' : 'Off')}
      </span>
    )
  }
  if (input.kind === 'text') return <span dir="ltr" className="font-mono text-body">{String(value)}</span>
  const n = Number(value)
  const text =
    input.unit === 'halalas' ? formatHalalas(n)
      : input.unit === 'bps' ? `${bpsToPercent(n)}%`
        : input.unit === 'tenths' ? `${(n / 10).toFixed(1)} ★`
          : input.unit === 'month' ? t(MONTHS[n - 1] ?? 'January')
            : String(n)
  return <span className="font-semibold text-heading">{text}</span>
}

function SettingEditor({ row, title, terms }: { row: OrgDecisionEditorRow; title: string; terms: readonly PaymentTerm[] }) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [draft, setDraft] = useState(() => toField(row))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true)
    setProblem(null)
    try {
      await action()
      await client.invalidateQueries()
      toast.show({ title: done, description: title })
    } catch (cause) {
      setProblem(errorMessage(cause))
      toast.show({ title: t('Could not save the setting'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    const parsed = fromField(row, draft, t)
    if ('error' in parsed) {
      setProblem(parsed.error)
      return
    }
    void run(() => orgDecisionsEditor!.set(row.key, parsed.value), t('Setting saved'))
  }

  const clear = () => {
    void run(async () => {
      await orgDecisionsEditor!.clear(row.key)
      setDraft('')
    }, t('Setting cleared'))
  }

  const input = row.input
  const field =
    input.kind === 'paymentTerm' ? (
      <Select value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={title}>
        <option value="">{t('Choose a payment term')}</option>
        {terms
          .filter((term) => term.active !== false)
          .map((term) => {
            const id = rowId(term)
            return (
              <option key={id} value={id}>
                {language === 'ar' && term.nameAr ? term.nameAr : term.name}
              </option>
            )
          })}
      </Select>
    ) : input.kind === 'boolean' ? (
      <Select value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={title}>
        <option value="">{t('Choose On or Off')}</option>
        <option value="true">{t('On')}</option>
        <option value="false">{t('Off')}</option>
      </Select>
    ) : input.kind === 'json' ? (
      <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} dir="ltr" aria-label={title} className="font-mono text-[12px]" />
    ) : input.kind === 'integer' && input.unit === 'month' ? (
      <Select value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={title}>
        <option value="">{t('Choose a month')}</option>
        {MONTHS.map((month, i) => (
          <option key={month} value={String(i + 1)}>
            {t(month)}
          </option>
        ))}
      </Select>
    ) : (
      <Input value={draft} onChange={(e) => setDraft(e.target.value)} inputSize="sm" dir="ltr" aria-label={title} className="max-w-[260px]" />
    )

  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {field}
        <Button size="sm" onClick={save} disabled={busy || draft.trim() === ''}>
          {busy ? <Loading inline label={t('Saving…')} /> : t('Save')}
        </Button>
        {row.configured ? (
          <Button size="sm" variant="ghost" onClick={clear} disabled={busy}>
            <Icon name="RotateCcw" size={14} /> {t('Clear to not configured')}
          </Button>
        ) : null}
      </div>
      <p className="m-0 text-[11.5px] text-muted">
        <UnitHint row={row} />
        {input.kind === 'integer' && (input.min !== null || input.max !== null) ? (
          <span dir="ltr" className="ms-1 font-mono">
            [{input.min ?? '…'} – {input.max ?? '…'}]
          </span>
        ) : null}
      </p>
      {problem ? (
        <p role="alert" className="m-0 text-[12px] font-medium text-salis-orange">
          {problem}
        </p>
      ) : null}
    </div>
  )
}

function SettingCard({ row, copy }: { row: OrgDecisionEditorRow; copy?: SettingCopy }) {
  const { t } = usePreferences()
  const title = copy?.title ?? row.key
  /* Only the payment-term setting reads the terms; every other card stays
   * without this query. */
  const terms = useCollection('paymentTerms', { pageSize: 200 }, { enabled: row.input.kind === 'paymentTerm' })
  const paymentTerms = terms.data ?? []
  return (
    <Card className="flex flex-col gap-3 p-4" data-setting={row.key}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-[14px] font-semibold text-heading">{title}</h3>
          <p className="m-0 mt-0.5 font-mono text-[11px] text-muted" dir="ltr" translate="no">
            {row.key}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone="navy">
            <span dir="ltr" translate="no">{row.decision}</span>
          </Pill>
          {row.configured ? <Pill tone="blue">{t('Configured')}</Pill> : <Pill tone="orange">{t('Not configured')}</Pill>}
        </div>
      </div>
      <p className="m-0 text-[12.5px] leading-relaxed text-body">{copy?.description ?? row.description}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
        <span className="text-muted">{t('Current value')}:</span>
        <DisplayValue row={row} terms={paymentTerms} />
        {row.updatedAt ? (
          <span className="text-muted">
            {t('Last changed')} <Instant value={row.updatedAt} />
          </span>
        ) : null}
      </div>
      {!row.configured ? (
        <p className="m-0 flex items-center gap-1.5 text-[12px] text-muted">
          <Icon name="Info" size={13} className="flex-shrink-0 text-salis-blue" />
          {copy?.unset ?? t('Not configured: screens that depend on this say so instead of assuming a value.')}
        </p>
      ) : null}
      {row.editable ? (
        <SettingEditor key={`${row.key}:${row.version ?? 'unset'}`} row={row} title={title} terms={paymentTerms} />
      ) : (
        <p className="m-0 flex items-center gap-1.5 border-t border-border/60 pt-3 text-[12px] text-muted">
          <Icon name="Lock" size={13} className="flex-shrink-0" />
          {t('View only: changing this needs edit permission on')}{' '}
          <span dir="ltr" translate="no" className="font-mono">
            {(row.modules ?? [row.module]).join(' or ')}
          </span>
        </p>
      )}
    </Card>
  )
}

/** The organization settings one module governs, rendered where that module's
 *  own people work — Financial Settings mounts it for `accounting`, because the
 *  accountant holds `accounting:e` (the grant the fiscal-year key D-001 needs)
 *  but not `settings`, so Advanced Settings is a screen they cannot open.
 *  Same query, cards and editor as Advanced Settings; the server already
 *  lists only keys the caller may view and refuses edits without the module's
 *  `e`. Renders nothing without the live API or when no key is visible, so a
 *  role with no view on the module sees the rest of the host screen unchanged. */
export function ModuleSettingsSection({ modules, title }: { modules: readonly string[]; title: string }) {
  const { t } = usePreferences()
  const copy = useSettingCopy()
  const query = useQuery({
    queryKey: ['org-decisions', 'editor'],
    queryFn: () => orgDecisionsEditor!.list(),
    enabled: orgDecisionsEditor !== null,
  })
  if (orgDecisionsEditor === null || query.isLoading || query.error) return null
  const rows = (query.data?.rows ?? []).filter((row) => modules.includes(row.module))
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-3" aria-label={t(title)}>
      <h2 className="m-0 text-sm font-semibold text-heading">{t(title)}</h2>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => (
          <SettingCard key={row.key} row={row} copy={copy[row.key]} />
        ))}
      </div>
    </section>
  )
}

export function OrgDecisionsSection() {
  const { t } = usePreferences()
  const copy = useSettingCopy()
  const query = useQuery({
    queryKey: ['org-decisions', 'editor'],
    queryFn: () => orgDecisionsEditor!.list(),
    enabled: orgDecisionsEditor !== null,
  })

  const groups = useMemo(() => {
    const byModule = new Map<string, OrgDecisionEditorRow[]>()
    for (const row of query.data?.rows ?? []) {
      const list = byModule.get(row.module) ?? []
      list.push(row)
      byModule.set(row.module, list)
    }
    return [...byModule]
  }, [query.data])

  const rows = query.data?.rows ?? []
  const unset = rows.filter((r) => !r.configured).length

  let body
  if (orgDecisionsEditor === null) {
    body = <LiveOnlyNotice icon="Settings" title={t('Organization settings need the live API')} source="GET /org-decisions" />
  } else if (query.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading the organization’s settings…')} /></Card>
  } else if (query.error) {
    body = <Card className="p-6"><ErrorState title={t('Could not read the settings')} description={errorMessage(query.error)} onRetry={() => void query.refetch()} /></Card>
  } else if (rows.length === 0) {
    body = <Card className="p-6"><EmptyState icon="Settings" title={t('No settings you can view')} description={t('None of the organization’s settings is governed by a module your role can view.')} /></Card>
  } else {
    body = (
      <>
        <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-[13px]">
          <span className="flex items-center gap-2">
            <Icon name="Settings" size={16} className="text-salis-blue" />
            <span className="text-muted">{t('Settings you can view')}:</span>
            <strong className="text-heading">{rows.length}</strong>
          </span>
          <span className="flex items-center gap-2">
            <span className="text-muted">{t('Not configured')}:</span>
            <strong className="text-salis-orange">{unset}</strong>
          </span>
          <span className="text-[12px] text-muted">{t('Each is an open decision in the register; nothing here has a default.')}</span>
        </Card>
        {groups.map(([module, list]) => (
          <section key={module} className="flex flex-col gap-3" aria-label={t(module)}>
            <h2 className="m-0 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">
              <span dir="ltr" translate="no" className="font-mono normal-case">{module}</span>
            </h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {list.map((row) => (
                <SettingCard key={row.key} row={row} copy={copy[row.key]} />
              ))}
            </div>
          </section>
        ))}
      </>
    )
  }

  return (
    <section className="flex flex-col gap-4" aria-label={t('The organization’s own decisions')}>
      <h2 className="m-0 font-display text-lg font-bold text-heading">{t('The organization’s own decisions')}</h2>
      {body}
    </section>
  )
}
